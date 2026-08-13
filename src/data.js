// The engine's output, loaded straight from disk. No API, no server: every
// number on screen was computed by scripts/atomize.mjs and server/guard.mjs
// before the browser started.
import ledgerV1 from '../claims/claims.v1.json';
import ledgerV2 from '../claims/claims.v2.json';
import signoffsV1 from '../claims/signoffs.v1.json';

import mslBrief from '../outputs/msl-brief.json';
import salesOnepager from '../outputs/sales-onepager.json';
import patientLeaflet from '../outputs/patient-leaflet.json';
import salesAdversarial from '../outputs/sales-onepager.adversarial.pinned.json';

// Assets were built against v1. Switching to v2 is the whole point: nothing is
// regenerated, and the interface shows what the source change broke.
export const LEDGERS = { 1: ledgerV1, 2: ledgerV2 };
export const SIGNOFFS = { 1: signoffsV1, 2: signoffsV1 };
export const BUILT_AGAINST = 1;

export const ASSETS = [
  { key: 'msl-brief', asset: mslBrief },
  { key: 'sales-onepager', asset: salesOnepager },
  { key: 'patient-leaflet', asset: patientLeaflet },
  {
    key: 'sales-onepager-adversarial',
    asset: salesAdversarial,
    // The control condition: the same audience written without the "no outside
    // facts" rule. Kept visible because the blocked sentence is the product.
    note: 'Written without the sourcing rule, to show what the guard catches.',
  },
];

/** Short display form of a claim id: "5.2#p1" rather than the full 60 characters. */
export const shortId = (id) => id.split('#').slice(2).join('#');

/** Claims in document order, grouped into their label sections. */
export function groupBySection(claims) {
  const groups = [];
  for (const c of claims) {
    const last = groups[groups.length - 1];
    if (last && last.section === c.section) last.claims.push(c);
    else groups.push({ section: c.section, title: c.sectionTitle, claims: [c] });
  }
  return groups;
}
