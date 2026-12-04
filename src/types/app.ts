import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Vortraege {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    referent_vorname?: string;
    referent_nachname?: string;
    raum?: LookupValue;
    beginn?: string; // Format: YYYY-MM-DD oder ISO String
    ende?: string; // Format: YYYY-MM-DD oder ISO String
  };
}

export interface Feedback {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    vortrag?: RecordUrl; // applookup -> URL zu 'Vortraege' Record
    sterne?: LookupValue;
    laenge?: LookupValue;
    kommentar?: string;
    oeffentlich?: boolean;
  };
}

export const APP_IDS = {
  VORTRAEGE: '6b12e797c11101aad914c001',
  FEEDBACK: '6b12e7991ca5e30d3e5f245c',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'vortraege': {
    raum: [{ key: "raum_1", get label() { return lookupLabel('vortraege', 'raum', "raum_1") ?? "Raum 1"; } }, { key: "raum_2", get label() { return lookupLabel('vortraege', 'raum', "raum_2") ?? "Raum 2"; } }, { key: "raum_3", get label() { return lookupLabel('vortraege', 'raum', "raum_3") ?? "Raum 3"; } }],
  },
  'feedback': {
    sterne: [{ key: "stern_1", get label() { return lookupLabel('feedback', 'sterne', "stern_1") ?? "1 Stern"; } }, { key: "stern_2", get label() { return lookupLabel('feedback', 'sterne', "stern_2") ?? "2 Sterne"; } }, { key: "stern_3", get label() { return lookupLabel('feedback', 'sterne', "stern_3") ?? "3 Sterne"; } }, { key: "stern_4", get label() { return lookupLabel('feedback', 'sterne', "stern_4") ?? "4 Sterne"; } }, { key: "stern_5", get label() { return lookupLabel('feedback', 'sterne', "stern_5") ?? "5 Sterne"; } }],
    laenge: [{ key: "zu_kurz", get label() { return lookupLabel('feedback', 'laenge', "zu_kurz") ?? "Zu kurz"; } }, { key: "genau_richtig", get label() { return lookupLabel('feedback', 'laenge', "genau_richtig") ?? "Genau richtig"; } }, { key: "zu_lang", get label() { return lookupLabel('feedback', 'laenge', "zu_lang") ?? "Zu lang"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'vortraege': {
    'titel': 'string/text',
    'referent_vorname': 'string/text',
    'referent_nachname': 'string/text',
    'raum': 'lookup/radio',
    'beginn': 'date/datetimeminute',
    'ende': 'date/datetimeminute',
  },
  'feedback': {
    'vortrag': 'applookup/select',
    'sterne': 'lookup/radio',
    'laenge': 'lookup/radio',
    'kommentar': 'string/textarea',
    'oeffentlich': 'bool',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateVortraege = StripLookup<Vortraege['fields']>;
export type CreateFeedback = StripLookup<Feedback['fields']>;