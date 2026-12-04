/**
 * src/pages/views/BeamerView.tsx — Beamer-Seite für die Moderation im Raum.
 *
 * ROUTE   #/ansicht/beamer?record=<Vortrag-ID> (the overview opens it for the chosen talk).
 * LIVE    useLiveRecords, every 15 s.
 * Shows title + speaker, average stars, number of ratings and the released questions
 * (public, non-empty comment) newest first. No sender details — feedback stays anonymous.
 */
import { IconStarFilled, IconStar } from '@tabler/icons-react';
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { extractRecordId } from '@/services/livingAppsService';
import { lookupKey } from '@/lib/formatters';
import { countOf } from '@/config/plan';
import { appLabel, localeTag, tx } from '@/i18n';

function recordParam(): string | null {
  const q = window.location.hash.split('?')[1] ?? '';
  return new URLSearchParams(q).get('record');
}

export default function BeamerView() {
  const vortraege = useLiveRecords('vortraege', { intervalMs: 15000 });
  const feedback = useLiveRecords('feedback', { intervalMs: 15000 });
  const id = recordParam();
  const vortrag = id ? vortraege.records.find(v => v.record_id === id) : undefined;

  const mine = feedback.records.filter(f => extractRecordId(f.fields.vortrag) === id);
  const stars = mine
    .map(f => /^stern_(\d)$/.exec(String(lookupKey(f.fields.sterne) ?? ''))?.[1])
    .filter((s): s is string => !!s)
    .map(Number);
  const avg = stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : 0;
  const questions = mine
    .filter(f => f.fields.oeffentlich && (f.fields.kommentar ?? '').trim() !== '')
    .sort((a, b) => b.createdat.localeCompare(a.createdat));

  const bigText = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
  const heading = { fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' } as const;
  const counter = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;
  const failed = (vortraege.error && vortraege.records.length === 0) ? vortraege : (feedback.error && feedback.records.length === 0) ? feedback : null;
  const speaker = vortrag ? `${vortrag.fields.referent_vorname ?? ''} ${vortrag.fields.referent_nachname ?? ''}`.trim() : '';

  return (
    <main className="min-h-dvh bg-background p-10 text-foreground">
      <div className="flex items-center justify-end gap-4 text-muted-foreground" style={counter}>
        <span className="flex items-center gap-2">
          <span className={`inline-block h-3 w-3 rounded-full ${vortraege.stale || feedback.stale ? 'bg-amber-500' : 'bg-emerald-500'}`} />
          {vortraege.stale || feedback.stale ? tx('Verbindung unterbrochen') : tx('Live')}
        </span>
        {id && <span>{countOf('feedback', mine.length, appLabel('feedback'))}</span>}
      </div>

      {failed && (
        <p role="alert" data-live-error className="mt-4 text-destructive" style={bigText}>
          {failed.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}

      {!failed && !vortrag ? (
        <p className="mt-10 text-muted-foreground" style={heading}>{tx('Kein Vortrag aktiv')}</p>
      ) : vortrag ? (
        <>
          <h1 className="font-semibold leading-tight" style={heading}>{vortrag.fields.titel}</h1>
          <p className="mt-2 text-muted-foreground" style={bigText}>{speaker}</p>

          <div className="mt-8 flex flex-wrap items-center gap-8">
            {stars.length === 0 ? (
              <p className="text-muted-foreground" style={bigText}>{tx('Noch keine Bewertungen')}</p>
            ) : (
              <>
                <span className="font-semibold tabular-nums" style={{ fontSize: 'clamp(3rem, 9vh, 8rem)' }}>
                  {avg.toLocaleString(localeTag(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
                <span className="flex gap-1 text-amber-500">
                  {[1, 2, 3, 4, 5].map(n =>
                    n <= Math.round(avg)
                      ? <IconStarFilled key={n} style={{ width: '5vh', height: '5vh' }} />
                      : <IconStar key={n} style={{ width: '5vh', height: '5vh' }} />,
                  )}
                </span>
                <span className="text-muted-foreground" style={bigText}>
                  {countOf('feedback', stars.length, appLabel('feedback'))}
                </span>
              </>
            )}
          </div>

          <h2 className="mt-10 font-semibold" style={bigText}>{tx('Fragen aus dem Publikum')}</h2>
          {questions.length === 0 ? (
            <p className="mt-3 text-muted-foreground" style={bigText}>{tx('Noch keine Fragen')}</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {questions.map(q => (
                <li key={q.record_id} className="rounded-3xl bg-card p-6 shadow-lg" style={bigText}>
                  {q.fields.kommentar}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </main>
  );
}
