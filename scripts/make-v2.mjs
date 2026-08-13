// Build source version 2 from version 1: what a real label revision looks like.
//
// Three edits, each chosen to exercise a different downstream consequence:
//   1. A dosing paragraph is tightened          -> assets citing it go STALE
//   2. A signed-off safety paragraph is revised -> MLR sign-off is REVOKED
//   3. A new warning subsection is added        -> assets go INCOMPLETE
//
// Written as a script rather than a hand-edited 216 KB file so the change is
// legible and the hashes cannot drift out of step with the text.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

const v1 = JSON.parse(readFileSync('claims/claims.v1.json', 'utf8'));
const v2 = JSON.parse(JSON.stringify(v1));
const setid = v2.source.setid;

v2.source.version = '31';
v2.source.effectiveTime = '20260813';
v2.derivedFrom = { version: v1.source.version, note: 'Demo revision built by scripts/make-v2.mjs' };

const edit = (id, text) => {
  const c = v2.claims.find((x) => x.id === id);
  if (!c) throw new Error(`Cannot edit missing claim ${id}`);
  c.text = text;
  c.sha256 = sha256(text);
  return c;
};

// 1. Dosing revision. Cited by every audience, so staleness spreads widely.
edit(
  `SRC#${setid}#2.1#p1`,
  'The recommended dose of ELIQUIS for most patients is 5 mg taken orally twice daily, ' +
    'and renal function should be assessed before starting treatment.',
);

// 2. Safety revision on a paragraph MLR already signed off against the old text.
edit(
  `SRC#${setid}#5.2#p1`,
  'ELIQUIS increases the risk of bleeding and can cause serious, potentially fatal, bleeding. ' +
    'Discontinue ELIQUIS in patients with active pathological bleeding.',
);

// 3. A brand new tier-3 warning that no existing asset can possibly cover.
const anchor = v2.claims.findIndex((c) => c.section === '5.6');
const last56 = v2.claims.filter((c) => c.section === '5.6').length;
const newText =
  'Cases of severe cutaneous adverse reactions, including Stevens-Johnson syndrome, have been ' +
  'reported with ELIQUIS. Discontinue ELIQUIS at the first appearance of a severe rash.';
const newClaim = {
  id: `SRC#${setid}#5.7#p1`,
  section: '5.7',
  sectionTitle: '5.7 Severe Cutaneous Adverse Reactions',
  order: 0,
  kind: 'paragraph',
  text: newText,
  sha256: sha256(newText),
  type: 'safety',
  tier: 3,
};
v2.claims.splice(anchor + last56, 0, newClaim);
v2.claims.forEach((c, i) => (c.order = i + 1));

v2.counts.claims = v2.claims.length;
v2.atomizedAt = new Date().toISOString();

writeFileSync('claims/claims.v2.json', JSON.stringify(v2, null, 2));

console.log(`v${v1.source.version} -> v${v2.source.version}`);
console.log(`claims ${v1.claims.length} -> ${v2.claims.length}`);
console.log('edited  2.1#p1 (dosing), 5.2#p1 (safety, previously signed off)');
console.log('added   5.7#p1 (safety, tier 3, unsigned)');
console.log('wrote   claims/claims.v2.json');
