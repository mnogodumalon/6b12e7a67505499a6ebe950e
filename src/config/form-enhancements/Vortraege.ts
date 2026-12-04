// Auto-generated. Per-entity form-enhancements config for "Vorträge".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["titel", {"row": ["referent_vorname", "referent_nachname"]}, "raum", {"row": ["beginn", "ende"]}],
  defaults: {
    'beginn': { kind: 'today', withTime: true },
  },
  computed: {
    '_vortrag_dauer_stunden': { kind: 'dateDiff', from: 'beginn', to: 'ende', unit: 'hours' },
  },
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
