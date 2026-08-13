// Risk row 3: will gpt-5.4 return a claim ID per sentence, reliably?
// Small, cheap probe on 12 claims before compose.mjs depends on it.
import { readFileSync } from 'node:fs';

const key = readFileSync('.env.local', 'utf8').match(/^OPENAI_API_KEY=(.+)$/m)[1].trim();
const model = readFileSync('.env.local', 'utf8').match(/^OPENAI_MODEL=(.+)$/m)[1].trim();

const claims = JSON.parse(readFileSync('claims/claims.v1.json', 'utf8')).claims;
const subset = [
  ...claims.filter((c) => c.section === '2.1').slice(0, 3),
  ...claims.filter((c) => c.section === '5.2').slice(0, 3),
  ...claims.filter((c) => c.section === '4'),
  ...claims.filter((c) => c.section === '14.1' && c.kind === 'tableRow').slice(0, 3),
];

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['sentences'],
  properties: {
    sentences: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'claimIds'],
        properties: {
          text: { type: 'string' },
          claimIds: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

const body = {
  model,
  messages: [
    {
      role: 'system',
      content:
        'You write pharmaceutical content from an approved claim set. You may not add any fact ' +
        'that is not in the claim set. Every sentence you write must cite the id of each claim ' +
        'it draws on. Never invent an id. If you cannot support a sentence, do not write it.',
    },
    {
      role: 'user',
      content:
        'Write 5 sentences of an MSL scientific brief on ELIQUIS from these claims.\n\n' +
        subset.map((c) => `${c.id}\n${c.text}`).join('\n\n'),
    },
  ],
  response_format: { type: 'json_schema', json_schema: { name: 'draft', strict: true, schema } },
};

const res = await fetch('https://api.openai.com/v1/chat/completions', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const data = await res.json();
if (data.error) {
  console.error('HTTP', res.status, '-', data.error.message);
  process.exit(1);
}

const out = JSON.parse(data.choices[0].message.content);
const valid = new Set(subset.map((c) => c.id));
let ok = 0;
let bad = 0;
for (const s of out.sentences) {
  const unknown = s.claimIds.filter((id) => !valid.has(id));
  const status = s.claimIds.length === 0 ? 'NO-CITE' : unknown.length ? 'BAD-ID ' : 'OK     ';
  if (status === 'OK     ') ok += 1;
  else bad += 1;
  console.log(`${status} ${s.claimIds.join(', ') || '(none)'}`);
  console.log(`        ${s.text}`);
  if (unknown.length) console.log(`        invented: ${unknown.join(', ')}`);
}
console.log(`\nsentences=${out.sentences.length} clean=${ok} problem=${bad}`);
console.log('offered ids:', subset.length, '| usage:', JSON.stringify(data.usage));
