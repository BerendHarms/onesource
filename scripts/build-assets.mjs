// Compose, guard, and ledger one asset per audience.
//
//   node scripts/build-assets.mjs                       # all audiences
//   node scripts/build-assets.mjs patient-leaflet       # one audience
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { compose } from '../server/compose.mjs';
import { guard } from '../server/guard.mjs';
import { AUDIENCES } from '../server/audiences.mjs';

process.loadEnvFile('.env.local');
const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;
if (!apiKey) throw new Error('OPENAI_API_KEY missing from .env.local');

const ledger = JSON.parse(readFileSync('claims/claims.v1.json', 'utf8'));
const SIGNOFFS = 'claims/signoffs.v1.json';
const signoffs = existsSync(SIGNOFFS)
  ? JSON.parse(readFileSync(SIGNOFFS, 'utf8'))
  : { signoffs: [] };
console.log(`MLR sign-offs loaded: ${signoffs.signoffs.length}`);

const args = process.argv.slice(2);
// --adversarial drops the "no outside facts" rule, to prove the guard catches
// something real rather than trusting a well-behaved prompt.
const adversarial = args.includes('--adversarial');
const wanted = args.filter((a) => !a.startsWith('--'));
const audiences = wanted.length ? wanted : Object.keys(AUDIENCES);

for (const key of audiences) {
  if (!AUDIENCES[key]) throw new Error(`Unknown audience "${key}". Known: ${Object.keys(AUDIENCES).join(', ')}`);

  const draft = await compose(ledger, key, { apiKey, model, adversarial });
  const checked = guard(draft, ledger, signoffs);

  const asset = {
    audience: key,
    audienceLabel: draft.audienceLabel,
    adversarial,
    source: {
      setid: ledger.source.setid,
      version: ledger.source.version,
      effectiveTime: ledger.source.effectiveTime,
    },
    generation: {
      model: draft.model,
      promptSha256: draft.promptSha256,
      outputSha256: draft.outputSha256,
      usage: draft.usage,
      claimsOffered: draft.offeredClaimIds.length,
      generatedAt: new Date().toISOString(),
    },
    guard: checked.summary,
    sentences: checked.sentences,
    // Pin the exact text and hash of every claim used, so slot 4 can detect a
    // source change by hash without re-reading the old version.
    claimsUsed: checked.summary.claimIdsCited.map((id) => {
      const c = ledger.claims.find((x) => x.id === id);
      return { id, section: c.section, type: c.type, tier: c.tier, sha256: c.sha256 };
    }),
  };

  const out = `outputs/${key}${adversarial ? '.adversarial' : ''}.json`;
  writeFileSync(out, JSON.stringify(asset, null, 2));

  const s = checked.summary;
  console.log(`\n=== ${draft.audienceLabel} -> ${out}`);
  console.log(`    offered ${draft.offeredClaimIds.length} claims | ${draft.usage.total_tokens} tokens | ${draft.model}`);
  console.log(`    ${s.total} sentences: ${s.published} published, ${s.mlrRequired} MLR REQUIRED, ${s.unsourced} UNSOURCED`);
  for (const sent of checked.sentences) {
    const mark = sent.status === 'PUBLISHED' ? '  ' : sent.status === 'MLR REQUIRED' ? '! ' : 'X ';
    console.log(`  ${mark}${sent.index}. ${sent.text.slice(0, 110)}`);
    if (sent.reason) console.log(`      ${sent.status}: ${sent.reason.slice(0, 110)}`);
  }
}
