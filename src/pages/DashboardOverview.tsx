import { useMemo, useState } from 'react';
import { addMinutes, format, parseISO } from 'date-fns';
import { IconDeviceDesktop, IconMessageQuestion, IconPlus, IconPresentation, IconStar } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { ResourceTimeline, type ResourceEvent, type ResourceGroup } from '@/components/widgets/ResourceTimeline';
import { VortragBewertenQr } from '@/components/widgets/JoinQr';
import { LOOKUP_OPTIONS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { countOf, viewHref } from '@/config/plan';
import { gruss, namen, useClock } from '@/lib/polish';
import { appLabel, dateFnsLocale, localeTag, tx } from '@/i18n';

function starsOf(v: unknown): number | null {
  const key = lookupKey(v as never);
  const m = /^stern_(\d)$/.exec(String(key ?? ''));
  return m ? Number(m[1]) : null;
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const crud = useEntityCrud(data);
  const vortraege = crud.enriched.vortraege;
  const feedback = crud.enriched.feedback;
  const clock = useClock();
  const [onlyUnrated, setOnlyUnrated] = useState(false);
  const [qrId, setQrId] = useState<string>('');

  const fmtAvg = (n: number) => n.toLocaleString(localeTag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nameOf = (v: { fields: { referent_vorname?: string; referent_nachname?: string } }) =>
    `${v.fields.referent_vorname ?? ''} ${v.fields.referent_nachname ?? ''}`.trim();

  const sorted = useMemo(
    () => [...vortraege].sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? '')),
    [vortraege],
  );

  // Stats per talk
  const stats = useMemo(() => {
    const map = new Map<string, { sum: number; n: number }>();
    for (const f of feedback) {
      const vid = extractRecordId(f.fields.vortrag);
      const s = starsOf(f.fields.sterne);
      if (!vid || s === null) continue;
      const cur = map.get(vid) ?? { sum: 0, n: 0 };
      cur.sum += s;
      cur.n += 1;
      map.set(vid, cur);
    }
    return map;
  }, [feedback]);

  const rated = feedback.filter(f => starsOf(f.fields.sterne) !== null);
  const avgAll = rated.length ? rated.reduce((a, f) => a + (starsOf(f.fields.sterne) ?? 0), 0) / rated.length : 0;

  const questions = useMemo(
    () =>
      feedback
        .filter(f => f.fields.oeffentlich && (f.fields.kommentar ?? '').trim() !== '')
        .sort((a, b) => String(b.createdat ?? '').localeCompare(String(a.createdat ?? ''))),
    [feedback],
  );

  const unrated = sorted.filter(v => !stats.get(v.record_id));

  const nowKey = format(clock, "yyyy-MM-dd'T'HH:mm");
  const running = sorted.filter(v => (v.fields.beginn ?? '') <= nowKey && (v.fields.ende ?? '') > nowKey);
  const upcoming = sorted.filter(v => (v.fields.beginn ?? '') > nowKey);

  const groups: ResourceGroup[] = (LOOKUP_OPTIONS['vortraege']?.raum ?? []).map(o => ({ key: o.key, label: o.label }));

  const events: ResourceEvent[] = sorted
    .filter(v => !!v.fields.beginn)
    .map(v => {
      const st = stats.get(v.record_id);
      return {
        id: `vortrag:${v.record_id}`,
        start: v.fields.beginn!,
        end: v.fields.ende ?? v.fields.beginn!,
        title: v.fields.titel ?? '',
        subtitle: st ? `${nameOf(v)} · ★ ${fmtAvg(st.sum / st.n)} (${st.n})` : nameOf(v),
        tone: running.some(r => r.record_id === v.record_id) ? 'success' : 'primary',
        group: lookupKey(v.fields.raum) ?? '',
      };
    });

  const seedDate = useMemo(() => {
    const target = upcoming[0] ?? sorted[0];
    return target?.fields.beginn ? parseISO(target.fields.beginn) : new Date();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorted.length]);

  const openBeamer = (id: string) => {
    setQrId(id);
    window.open(viewHref('beamer', id), '_blank');
  };

  const selectedQr = qrId || upcoming[0]?.record_id || sorted[0]?.record_id || '';

  const fmtTime = (iso?: string) => (iso ? format(parseISO(iso), 'HH:mm', { locale: dateFnsLocale() }) : '');

  // Context line — names people/things in every branch
  let context: string;
  if (sorted.length === 0) {
    context = tx('Lege den ersten Vortrag an, dann kann das Feedback losgehen.');
  } else if (running.length > 0) {
    const names = namen(running.map(v => v.fields.titel ?? ''), 2);
    context = tx`Gerade laufen: ${names} — ${countOf('feedback', feedback.length, appLabel('feedback'))} bisher.`;
  } else if (upcoming.length > 0) {
    const next = upcoming[0];
    const who = nameOf(next);
    const when = fmtTime(next.fields.beginn);
    context = tx`Als Nächstes: „${next.fields.titel ?? ''}“ von ${who} um ${when} Uhr.`;
  } else {
    const best = [...sorted]
      .filter(v => stats.get(v.record_id))
      .sort((a, b) => {
        const sa = stats.get(a.record_id)!;
        const sb = stats.get(b.record_id)!;
        return sb.sum / sb.n - sa.sum / sa.n;
      })[0];
    const bestTitle = best?.fields.titel ?? sorted[sorted.length - 1].fields.titel ?? '';
    context = tx`Alle Vorträge sind durch — am besten bewertet: „${bestTitle}“.`;
  }

  const emptyApp = sorted.length === 0;

  const ratingItems = (onlyUnrated ? unrated : sorted).map(v => {
    const st = stats.get(v.record_id);
    return {
      id: v.record_id,
      title: v.fields.titel ?? '',
      secondLine: st ? (
        <>
          <span className="font-medium text-amber-600">★ {fmtAvg(st.sum / st.n)}</span>
          <span className="text-muted-foreground"> · {countOf('feedback', st.n, appLabel('feedback'))}</span>
        </>
      ) : (
        <span className="text-muted-foreground">{tx('Noch keine Bewertungen')}</span>
      ),
      action: { label: tx('Beamer'), onClick: () => openBeamer(v.record_id) },
    };
  });

  const questionItems = questions.map(f => {
    const v = vortraege.find(x => x.record_id === extractRecordId(f.fields.vortrag));
    return {
      id: f.record_id,
      title: f.fields.kommentar ?? '',
      secondLine: <span className="text-muted-foreground">{v?.fields.titel ?? f.vortragName}</span>,
      action: v ? { label: tx('Vortrag'), onClick: () => crud.vortraege.openDetail(v) } : undefined,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{context}</p>
        </div>
        {crud.vortraege.canWrite && (
          <Button onClick={() => crud.vortraege.openCreate({})} className="w-full sm:w-auto">
            <IconPlus size={16} className="shrink-0" />
            {tx('Vortrag anlegen')}
          </Button>
        )}
      </div>

      <DashboardGrid
        variant="wide"
        kpis={
          emptyApp ? undefined : (
            <StatStrip>
              <StatStripItem
                title={tx('Bewertungen')}
                value={rated.length}
                icon={<IconStar size={16} className="text-muted-foreground" />}
              />
              <StatStripItem
                title={tx('Ø Sterne')}
                value={rated.length ? fmtAvg(avgAll) : '–'}
                icon={<IconStar size={16} className="text-muted-foreground" />}
              />
              <StatStripItem
                title={tx('Öffentliche Fragen')}
                value={questions.length}
                icon={<IconMessageQuestion size={16} className="text-muted-foreground" />}
              />
              <StatStripItem
                title={tx('Ohne Bewertung')}
                value={unrated.length}
                tone={unrated.length > 0 && running.length + upcoming.length === 0 ? 'warning' : 'default'}
                icon={<IconPresentation size={16} className="text-muted-foreground" />}
                onClick={() => setOnlyUnrated(v => !v)}
                active={onlyUnrated}
              />
            </StatStrip>
          )
        }
        hero={
          emptyApp ? (
            <div className="flex flex-col items-center gap-3 overflow-hidden rounded-[27px] bg-card p-10 text-center shadow-lg">
              <IconPresentation size={48} className="text-muted-foreground" />
              <p className="max-w-md text-sm text-muted-foreground">
                {tx('Noch keine Vorträge. Lege den ersten Vortrag mit Raum und Zeit an — danach zeigst du den QR-Code auf der letzten Folie.')}
              </p>
              {crud.vortraege.canWrite && (
                <Button onClick={() => crud.vortraege.openCreate({})}>{tx('Ersten Vortrag anlegen')}</Button>
              )}
            </div>
          ) : undefined
        }
        primary={
          (
            <ResourceTimeline
              events={events}
              groups={groups}
              axis="time"
              dayStartHour={8}
              dayEndHour={19}
              dragSnapMinutes={15}
              defaultDate={seedDate}
              locale={dateFnsLocale()}
              onEventClick={ev => {
                const rec = vortraege.find(v => v.record_id === ev.id.split(':')[1]);
                if (rec) crud.vortraege.openDetail(rec);
              }}
              onEmptyClick={(date, group) => {
                if (!crud.vortraege.canWrite) return;
                crud.vortraege.openCreate({
                  raum: group,
                  beginn: format(date, "yyyy-MM-dd'T'HH:mm"),
                  ende: format(addMinutes(date, 45), "yyyy-MM-dd'T'HH:mm"),
                });
              }}
            />
          )
        }
        aside={
          emptyApp ? undefined : (
            <>
              <WorkList
                title={onlyUnrated ? tx('Vorträge ohne Bewertung') : tx('Bewertung je Vortrag')}
                icon={<IconStar size={14} />}
                items={ratingItems}
                max={6}
                onItemClick={id => {
                  const rec = vortraege.find(v => v.record_id === id);
                  if (rec) crud.vortraege.openDetail(rec);
                }}
                empty={{ text: tx('Alle Vorträge haben schon Bewertungen.') }}
              />
              <WorkList
                title={tx('Freigegebene Fragen — neueste oben')}
                icon={<IconMessageQuestion size={14} />}
                items={questionItems}
                max={6}
                onItemClick={id => {
                  const rec = feedback.find(f => f.record_id === id);
                  if (rec) crud.feedback.openDetail(rec);
                }}
                empty={{ text: tx('Noch keine freigegebene Frage — sie erscheinen hier, sobald Teilnehmende sie freigeben.') }}
              />
              <section className="overflow-hidden rounded-[27px] bg-card p-5 shadow-lg">
                <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <IconDeviceDesktop size={14} />
                  {tx('QR-Code & Beamer')}
                </h2>
                <select
                  value={selectedQr}
                  onChange={e => setQrId(e.target.value)}
                  className="mt-3 w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  aria-label={tx('Vortrag wählen')}
                >
                  {sorted.map(v => (
                    <option key={v.record_id} value={v.record_id}>
                      {fmtTime(v.fields.beginn)} · {v.fields.titel}
                    </option>
                  ))}
                </select>
                <div className="mt-4 flex justify-center">
                  <VortragBewertenQr recordId={selectedQr} size={160} />
                </div>
                <Button className="mt-4 w-full" variant="outline" onClick={() => selectedQr && openBeamer(selectedQr)}>
                  <IconDeviceDesktop size={16} className="shrink-0" />
                  {tx('Beamer-Seite öffnen')}
                </Button>
              </section>
            </>
          )
        }
      />
      {crud.surfaces}
    </div>
  );
}
