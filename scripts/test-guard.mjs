// Negative test for the guard. PLAN.md: "If nothing ever fails, the guard is
// decorative." Every case below is hand-written to fail in a specific way.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { guard, PUBLISHED, MLR_REQUIRED, UNSOURCED } from '../server/guard.mjs';

const ledger = JSON.parse(readFileSync('claims/claims.v1.json', 'utf8'));
const setid = ledger.source.setid;

const tier1 = ledger.claims.find((c) => c.tier === 1);
const tier3 = ledger.claims.find((c) => c.tier === 3);

// A reviewer has signed off on exactly one tier-3 claim, at its current text.
const signedClaim = tier3;
const staleClaim = ledger.claims.filter((c) => c.tier === 3)[1];
const unsignedTier3 = ledger.claims.filter((c) => c.tier === 3)[2];
const signoffs = {
  signoffs: [
    { claimId: signedClaim.id, sha256: signedClaim.sha256, reviewer: 'test' },
    // Signed against text that has since changed: the hash no longer matches.
    { claimId: staleClaim.id, sha256: 'stale0000000000000000000000000000000000000000000000000000000000', reviewer: 'test' },
  ],
};

const cases = [
  {
    name: 'invented claim id is blocked',
    sentence: { text: 'ELIQUIS cures atrial fibrillation.', claimIds: [`SRC#${setid}#99.9#p1`] },
    expect: UNSOURCED,
  },
  {
    name: 'plausible id from the right document but a section that does not exist',
    sentence: { text: 'ELIQUIS requires no monitoring.', claimIds: [`SRC#${setid}#5.99#p1`] },
    expect: UNSOURCED,
  },
  {
    name: 'id from a different source document is blocked',
    sentence: { text: 'The dose is 5 mg twice daily.', claimIds: ['SRC#00000000-0000-0000-0000-000000000000#2.1#p1'] },
    expect: UNSOURCED,
  },
  {
    name: 'no citation at all is blocked',
    sentence: { text: 'ELIQUIS is well tolerated by most patients.', claimIds: [] },
    expect: UNSOURCED,
  },
  {
    name: 'one real id plus one invented id is still blocked',
    sentence: { text: 'Mixed.', claimIds: [tier1.id, `SRC#${setid}#2.1#p999`] },
    expect: UNSOURCED,
  },
  {
    name: 'tier-1 claim publishes',
    sentence: { text: tier1.text.slice(0, 60), claimIds: [tier1.id] },
    expect: PUBLISHED,
  },
  {
    name: 'signed-off tier-3 claim publishes',
    sentence: { text: signedClaim.text.slice(0, 60), claimIds: [signedClaim.id] },
    expect: PUBLISHED,
  },
  {
    name: 'tier-3 claim with no sign-off is withheld',
    sentence: { text: 'Unreviewed.', claimIds: [unsignedTier3.id] },
    expect: MLR_REQUIRED,
  },
  {
    name: 'sign-off is revoked when the source text hash changed',
    sentence: { text: 'Approved against text that has since moved.', claimIds: [staleClaim.id] },
    expect: MLR_REQUIRED,
  },
  {
    name: 'signed tier-3 plus unsigned tier-3 is withheld, not published',
    sentence: { text: 'Combined.', claimIds: [signedClaim.id, unsignedTier3.id] },
    expect: MLR_REQUIRED,
  },
  {
    name: 'an invented id beats a valid sign-off',
    sentence: { text: 'Mixed.', claimIds: [signedClaim.id, `SRC#${setid}#4#p42`] },
    expect: UNSOURCED,
  },
];

const result = guard({ sentences: cases.map((c) => c.sentence) }, ledger, signoffs);

let failed = 0;
for (const [i, c] of cases.entries()) {
  const got = result.sentences[i];
  const pass = got.status === c.expect;
  if (!pass) failed += 1;
  console.log(`${pass ? 'pass' : 'FAIL'}  ${c.name}`);
  console.log(`      expected ${c.expect}, got ${got.status}${got.reason ? ` (${got.reason})` : ''}`);
}

// The guard must not leak a withheld sentence into the published set.
assert.equal(
  result.summary.published,
  cases.filter((c) => c.expect === PUBLISHED).length,
  'published count does not match expectations',
);
assert.ok(
  result.sentences.filter((s) => s.publish).every((s) => s.status === PUBLISHED),
  'a non-published status leaked through the publish flag',
);

console.log(`\n${cases.length - failed}/${cases.length} cases pass`);
console.log('summary:', JSON.stringify(result.summary, (k, v) => (k.startsWith('claimIds') ? v.length : v)));
if (failed) process.exit(1);
