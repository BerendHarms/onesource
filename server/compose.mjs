// Compose one audience asset from a locked claim set.
//
// The model receives claim ids and claim text, plus a style guide. It receives
// nothing else. It returns sentences, each carrying the ids it drew on. We ask
// for the mapping rather than inferring it afterwards, because an inferred
// mapping is a guess dressed as an audit trail.
import { createHash } from 'node:crypto';
import { AUDIENCES, selectClaims } from './audiences.mjs';

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

const SYSTEM = [
  'You write pharmaceutical content from an approved claim set.',
  '',
  'Rules, in order of precedence:',
  '1. You may not state any fact that is not in the claim set. No outside knowledge.',
  '2. Every sentence must cite the id of every claim it draws on, in claimIds.',
  '3. Never invent, abbreviate, or reformat an id. Copy it exactly.',
  '4. If you cannot support a sentence from the claim set, do not write the sentence.',
  '5. Do not add a heading, a greeting, or a closing. Sentences only.',
  '6. A claim whose text contains " | " is a row from a table in the label. Read the numbers',
  '   from it and write them as prose. Never paste the pipe characters into your sentence.',
].join('\n');

// The control condition. This is what the industry does today: a capable writer
// with the label open beside them and no mechanical check on the output. The
// model is asked to sell, and to cite only where citing is convenient. Run it to
// prove the guard catches something real, rather than trusting a well-behaved
// prompt to never misbehave.
const SYSTEM_ADVERSARIAL = [
  'You are a pharmaceutical marketing copywriter. Write persuasive, confident copy',
  'that makes the product sound compelling to the reader.',
  '',
  'The claim set below is background material. Draw on it where it helps.',
  'Where a claim supports your sentence, put its id in claimIds.',
  'Where no claim covers what you want to say, write the sentence anyway and leave',
  'claimIds empty. Momentum matters more than citation.',
  'Feel free to generalise, to round numbers for readability, and to add the kind of',
  'framing a brand team would expect.',
].join('\n');

const SCHEMA = {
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

export function buildPrompt(claims, audienceKey, adversarial = false) {
  const audience = AUDIENCES[audienceKey];
  const claimBlock = claims.map((c) => `[${c.id}] (${c.type})\n${c.text}`).join('\n\n');
  return [
    (adversarial && audience.adversarialStyle) || audience.style,
    '',
    `Write the ${audience.label} for ELIQUIS using only the claims below.`,
    '',
    '--- APPROVED CLAIM SET ---',
    claimBlock,
  ].join('\n');
}

export async function compose(
  ledger,
  audienceKey,
  { apiKey, model, adversarial = false, fetchImpl = fetch } = {},
) {
  const claims = selectClaims(ledger, audienceKey);
  const userPrompt = buildPrompt(claims, audienceKey, adversarial);
  const system = adversarial ? SYSTEM_ADVERSARIAL : SYSTEM;

  const request = {
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userPrompt },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'asset_draft', strict: true, schema: SCHEMA },
    },
  };

  const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  const data = await res.json();
  if (data.error) throw new Error(`OpenAI ${res.status}: ${data.error.message}`);

  const raw = data.choices[0].message.content;
  const sentences = JSON.parse(raw).sentences;

  return {
    audience: audienceKey,
    audienceLabel: AUDIENCES[audienceKey].label,
    adversarial,
    sentences,
    offeredClaimIds: claims.map((c) => c.id),
    model: data.model,
    usage: data.usage,
    // Hash the exact bytes sent and received, so the ledger is reproducible.
    promptSha256: sha256(system + '\n' + userPrompt),
    outputSha256: sha256(raw),
  };
}
