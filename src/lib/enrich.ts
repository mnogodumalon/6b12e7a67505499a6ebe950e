import type { EnrichedFeedback } from '@/types/enriched';
import type { Feedback, Vortraege } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface FeedbackMaps {
  vortraegeMap: Map<string, Vortraege>;
}

export function enrichFeedback(
  feedback: Feedback[],
  maps: FeedbackMaps
): EnrichedFeedback[] {
  return feedback.map(r => ({
    ...r,
    vortragName: resolveDisplay(r.fields.vortrag, maps.vortraegeMap, 'titel'),
  }));
}
