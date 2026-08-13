// Atomize one approved SPL into the claim ledger: claims/claims.v1.json
//
//   node scripts/atomize.mjs source/eliquis.spl.xml claims/claims.v1.json
//
// The engine decides every fact. Type and tier come from the label's own
// outline number, never from a model. A claim that cannot be typed is excluded
// and counted, so the gap is visible rather than silent.
import { createHash } from 'node:crypto';
import { writeFileSync, readFileSync } from 'node:fs';
import { readSpl } from './spl.mjs';

const IN = process.argv[2] ?? 'source/eliquis.spl.xml';
const OUT = process.argv[3] ?? 'claims/claims.v1.json';

// Physician-label outline number -> claim type. Longest prefix wins.
const TYPE_BY_SECTION = {
  BW: 'safety', // boxed warning
  1: 'efficacy', // indications and usage
  2: 'dosing',
  3: 'dosing', // dosage forms and strengths
  4: 'contraindication',
  5: 'safety', // warnings and precautions
  6: 'safety', // adverse reactions
  7: 'safety', // drug interactions
  8: 'safety', // use in specific populations
  10: 'safety', // overdosage
  12: 'pk', // clinical pharmacology
  14: 'efficacy', // clinical studies
  17: 'safety', // patient counseling information, the source for the leaflet
};

// Safety and contraindication claims cannot publish without MLR sign-off.
const TIER_3_TYPES = new Set(['safety', 'contraindication']);

const typeOf = (section) => TYPE_BY_SECTION[String(section).split('.')[0]] ?? null;

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

// Headings ("Adult Patients") and stray fragments carry no claim. 25 chars is
// the floor that keeps real list items such as "body weight less than or equal
// to 60 kg" while dropping section headings.
const MIN_CHARS = 25;

const spl = readSpl(IN);
const { setid, version, effectiveTime } = spl.meta;

const claims = [];
const perSection = new Map(); // per-section counter, NOT per XML node: nested
const dropped = { unnumbered: 0, untyped: 0, tooShort: 0, duplicate: 0 };
const seen = new Set();

for (const u of spl.units) {
  if (!u.section) {
    dropped.unnumbered += 1;
    continue;
  }
  const type = typeOf(u.section);
  if (!type) {
    dropped.untyped += 1;
    continue;
  }
  if (u.text.length < MIN_CHARS) {
    dropped.tooShort += 1;
    continue;
  }
  const hash = sha256(u.text);
  if (seen.has(hash)) {
    dropped.duplicate += 1;
    continue;
  }
  seen.add(hash);

  // The counter is keyed on the section number, because several XML sections
  // can share one outline number. Keying on the node produced 34 ID collisions.
  const n = (perSection.get(u.section) ?? 0) + 1;
  perSection.set(u.section, n);

  claims.push({
    id: `SRC#${setid}#${u.section}#p${n}`,
    section: u.section,
    sectionTitle: u.sectionTitle,
    order: claims.length + 1,
    kind: u.kind,
    text: u.text,
    sha256: hash,
    type,
    tier: TIER_3_TYPES.has(type) ? 3 : 1,
  });
}

const ledger = {
  source: {
    setid,
    version,
    effectiveTime,
    file: IN,
    fileSha256: sha256(readFileSync(IN, 'utf8')),
  },
  atomizedAt: new Date().toISOString(),
  counts: {
    unitsRead: spl.units.length,
    claims: claims.length,
    dropped,
    byType: claims.reduce((a, c) => ({ ...a, [c.type]: (a[c.type] ?? 0) + 1 }), {}),
    byTier: claims.reduce((a, c) => ({ ...a, [c.tier]: (a[c.tier] ?? 0) + 1 }), {}),
  },
  claims,
};

// Fail loudly rather than ship a ledger whose IDs are not unique. Every
// downstream guarantee (trace, guard, version diff) rests on this.
const ids = claims.map((c) => c.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dupes.length) {
  console.error(`FATAL: ${dupes.length} duplicate claim IDs, e.g. ${[...new Set(dupes)].slice(0, 5).join(', ')}`);
  process.exit(1);
}

writeFileSync(OUT, JSON.stringify(ledger, null, 2));

console.log(`source   ${setid} v${version} (${effectiveTime})`);
console.log(`read     ${spl.units.length} text units`);
console.log(`claims   ${claims.length} written to ${OUT}`);
console.log(`dropped  unnumbered=${dropped.unnumbered} untyped=${dropped.untyped} tooShort=${dropped.tooShort} duplicate=${dropped.duplicate}`);
console.log(`by type  ${JSON.stringify(ledger.counts.byType)}`);
console.log(`by tier  ${JSON.stringify(ledger.counts.byTier)}  (tier 3 needs MLR sign-off)`);
