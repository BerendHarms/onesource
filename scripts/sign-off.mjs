// Stand in for the MLR review queue: record a reviewer's sign-off on tier-3
// claims, bound to the exact text hash that was reviewed.
//
//   node scripts/sign-off.mjs BW 5 17 2 4     # sign these sections
//
// Sections left unsigned stay withheld, which is the point: the gate has to be
// visibly closed somewhere, or it is not a gate.
import { readFileSync, writeFileSync } from 'node:fs';

const ledger = JSON.parse(readFileSync('claims/claims.v1.json', 'utf8'));
const prefixes = process.argv.slice(2);
if (!prefixes.length) {
  console.error('Usage: node scripts/sign-off.mjs <section prefix> [...]  e.g. BW 5 17 2 4');
  process.exit(1);
}

const inScope = (section) => prefixes.some((p) => section === p || section.startsWith(`${p}.`));

const signoffs = ledger.claims
  .filter((c) => c.tier === 3 && inScope(c.section))
  .map((c) => ({
    claimId: c.id,
    sha256: c.sha256, // the sign-off is bound to this exact text
    section: c.section,
    reviewer: 'MLR Committee (demo)',
    signedAt: new Date().toISOString(),
  }));

const doc = {
  sourceSetid: ledger.source.setid,
  sourceVersion: ledger.source.version,
  sections: prefixes,
  count: signoffs.length,
  signoffs,
};
writeFileSync('claims/signoffs.v1.json', JSON.stringify(doc, null, 2));

const tier3 = ledger.claims.filter((c) => c.tier === 3);
console.log(`signed   ${signoffs.length} of ${tier3.length} tier-3 claims (sections ${prefixes.join(', ')})`);
console.log(`withheld ${tier3.length - signoffs.length} tier-3 claims remain unsigned`);
console.log('wrote    claims/signoffs.v1.json');
