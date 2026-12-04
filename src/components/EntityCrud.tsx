/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'vortraege'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.vortraege.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.vortraege.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.vortraege.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.vortraege              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   vortraege: titel, referent_vorname, referent_nachname, raum, beginn, ende  ·  ← feedback (list + contextual +)
 *   feedback: vortrag, sterne, laenge, kommentar, oeffentlich  ·  → vortraege
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Vortraege, Feedback } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichFeedback } from '@/lib/enrich';
import type { EnrichedFeedback } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { VortraegeDialog, type VortraegeDialogDefaults } from '@/components/dialogs/VortraegeDialog';
import { VortraegeDetails } from '@/components/details/VortraegeDetails';
import { FeedbackDialog, type FeedbackDialogDefaults } from '@/components/dialogs/FeedbackDialog';
import { FeedbackDetails } from '@/components/details/FeedbackDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'vortraege'; record: Vortraege }
  | { type: 'feedback'; record: EnrichedFeedback };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  vortraege: EntityCrudApi<Vortraege, VortraegeDialogDefaults>;
  feedback: EntityCrudApi<Feedback, FeedbackDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { vortraege: Vortraege[]; feedback: EnrichedFeedback[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [vortraegeDialog, setVortraegeDialog] = useState<{ defaults?: VortraegeDialogDefaults; editing?: Vortraege } | null>(null);
  const [feedbackDialog, setFeedbackDialog] = useState<{ defaults?: FeedbackDialogDefaults; editing?: Feedback } | null>(null);
  const enrichedFeedback = useMemo(() => enrichFeedback(data.feedback, { vortraegeMap: data.vortraegeMap }), [data.feedback, data.vortraegeMap]);

  function detailVortraege(record: Vortraege, push = false) {
    const item: OverlayItem = { type: 'vortraege', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitVortraege(fields: Vortraege['fields']) {
    const editing = vortraegeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setVortraege(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateVortraegeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('vortraege')} — ${t('crud_updated')}`, async () => {
        data.setVortraege(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateVortraegeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('vortraege', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createVortraegeEntry(fields);
      undoToast(`${appLabel('vortraege')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('vortraege', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailFeedback(record: Feedback, push = false) {
    const rec = enrichedFeedback.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'feedback', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitFeedback(fields: Feedback['fields']) {
    const editing = feedbackDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setFeedback(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateFeedbackEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('feedback')} — ${t('crud_updated')}`, async () => {
        data.setFeedback(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateFeedbackEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('feedback', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createFeedbackEntry(fields);
      undoToast(`${appLabel('feedback')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('feedback', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <VortraegeDialog
        open={vortraegeDialog !== null}
        onClose={() => setVortraegeDialog(null)}
        onSubmit={submitVortraege}
        defaultValues={vortraegeDialog?.defaults}
        recordId={vortraegeDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Vortraege']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Vortraege']}
      />
      <FeedbackDialog
        open={feedbackDialog !== null}
        onClose={() => setFeedbackDialog(null)}
        onSubmit={submitFeedback}
        defaultValues={feedbackDialog?.defaults}
        recordId={feedbackDialog?.editing?.record_id}
        vortraegeList={data.vortraege}
        enablePhotoScan={AI_PHOTO_SCAN['Feedback']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Feedback']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'vortraege') {
            return (
              <>
                <RecordHeader title={displayNameOf('vortraege', top.record.fields as Record<string, unknown>) || appLabel('vortraege')} subtitle={top.record.fields.beginn ? formatDate(top.record.fields.beginn) : undefined} />
                <VortraegeDetails
                  record={top.record}
                  feedbackList={data.feedback}
                  onOpenFeedback={(r) => detailFeedback(r, true)}
                  onAddFeedback={perms.canWrite('feedback') ? () => setFeedbackDialog({ defaults: { vortrag: createRecordUrl(APP_IDS.VORTRAEGE, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'feedback') {
            return (
              <>
                <RecordHeader title={displayNameOf('feedback', top.record.fields as Record<string, unknown>) || appLabel('feedback')} subtitle={undefined} />
                <FeedbackDetails
                  record={top.record}
                  vortraegeList={data.vortraege}
                  onOpenVortraege={(r) => detailVortraege(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'vortraege') return perms.canWrite('vortraege');
          if (top.type === 'feedback') return perms.canWrite('feedback');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'vortraege') setVortraegeDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'feedback') setFeedbackDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    vortraege: {
      openCreate: (defaults?: VortraegeDialogDefaults) => (perms.canWrite('vortraege') ? setVortraegeDialog({ defaults }) : refuse()),
      openEdit: (record: Vortraege) => (perms.canWrite('vortraege') ? setVortraegeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Vortraege) => detailVortraege(record, false),
      canWrite: perms.canWrite('vortraege'),
    },
    feedback: {
      openCreate: (defaults?: FeedbackDialogDefaults) => (perms.canWrite('feedback') ? setFeedbackDialog({ defaults }) : refuse()),
      openEdit: (record: Feedback) => (perms.canWrite('feedback') ? setFeedbackDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Feedback) => detailFeedback(record, false),
      canWrite: perms.canWrite('feedback'),
    },
    enriched: { vortraege: data.vortraege, feedback: enrichedFeedback },
  };
}
