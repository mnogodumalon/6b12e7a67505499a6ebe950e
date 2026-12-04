/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "vortrag-bewerten": {
    "slug": "vortrag-bewerten",
    "shape": "entry",
    "frame": {
      "link": {
        "name": "vortrag",
        "entity": "vortraege",
        "labelField": "titel"
      }
    },
    "sources": [],
    "creates": [
      {
        "role": "main",
        "entity": "feedback",
        "fields": [
          {
            "key": "sterne",
            "required": true
          },
          {
            "key": "laenge",
            "required": false
          },
          {
            "key": "kommentar",
            "required": false
          },
          {
            "key": "oeffentlich",
            "required": false,
            "when": {
              "field": "kommentar",
              "values": [],
              "op": "filled"
            }
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": {
          "field": "vortrag",
          "preset": true
        },
        "shownRef": null
      }
    ],
    "selections": [],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {},
    "choices": []
  }
};
