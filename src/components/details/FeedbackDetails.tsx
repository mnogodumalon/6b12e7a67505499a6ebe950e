import type { Feedback, Vortraege } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface FeedbackDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Feedback;
  /** N:1-Ziel „Vortraege": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  vortraegeList: Vortraege[];
  /** Klick auf die Vortraege-Relation → overlay.push auf dessen Detail. */
  onOpenVortraege?: (record: Vortraege) => void;
}

export function FeedbackDetails({
  record,
  vortraegeList,
  onOpenVortraege,
}: FeedbackDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const vortragTarget = vortraegeList.find(r => r.record_id === extractRecordId(record.fields.vortrag));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('feedback', 'sterne')} value={record.fields.sterne} format="pill" />
        <RecordField label={fieldLabel('feedback', 'laenge')} value={record.fields.laenge} format="pill" />
        <RecordField label={fieldLabel('feedback', 'kommentar')} value={record.fields.kommentar} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('feedback', 'oeffentlich')} value={record.fields.oeffentlich} format="bool" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('feedback', 'vortrag')}
          name={vortragTarget ? (displayNameOf('vortraege', vortragTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[vortragTarget?.fields.referent_vorname, vortragTarget?.fields.referent_nachname].filter(Boolean).join(' · ') || undefined}
          onClick={vortragTarget && onOpenVortraege ? () => onOpenVortraege!(vortragTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.FEEDBACK} recordId={record.record_id} readOnly={!perms.canWrite('feedback')} />
    </>
  );
}
