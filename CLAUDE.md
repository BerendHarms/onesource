# OneSource

Built at **Biopharma Hack Day at AWS**, AWS Builder Loft, 525 Market St, San Francisco, 2026-08-13.
Team **Rosa Health** (Beer Harms, leader; Constantijn van Eendenburg, invited).
Submissions close 16:00 PT. Demos 17:15. Winners 18:00.

## Problem chosen

**Statement 5: Reducing Redundant Content Development at Scale.**

Pharma content starts in Regulatory Affairs (labels, white papers, FDA/EMA submissions) and flows
downstream to Medical Affairs, MSLs, and Sales. Each function re-derives similar content from the
same source. That duplicates effort and risks inconsistent messaging.

## What OneSource is

One approved source goes in. Four audience-ready assets come out. Every sentence in every output
carries a pointer back to the exact paragraph of the approved source that authorizes it.

The core object is the **claim ledger**. A sentence that cannot be traced to a source claim is
blocked, not published.

## The architecture, ported from Rosa

Rosa Health (`~/Sites/rosa`) already solves this shape of problem in a regulated domain. The rule
there: **the engine decides every fact, the AI only writes the words.** OneSource reuses it.

| Rosa | OneSource |
|---|---|
| Advisor-signed reference KB (`reference/vN/`) | The approved source document, versioned |
| Deterministic engine (`interpret.mjs`) | Claim atomizer + claim typing |
| Locked fact sheet (`compose.mjs`) | The claim set handed to the model |
| Tier 3 doctor review queue | MLR (medical, legal, regulatory) sign-off gate |
| Audit hashes (`audit.mjs`) | Per-output ledger: claim IDs, prompt hash, output hash |
| Atomic `active` version switch | Source version bump plus downstream staleness map |

## Pipeline

1. **Ingest.** One public FDA label (DailyMed SPL). Public data only.
2. **Atomize.** Split into numbered claim units. Stable ID plus hash, e.g. `SRC#setid#sec-5.1#p3`.
3. **Type.** efficacy | safety | dosing | contraindication | pk. Safety and contraindication are
   tier 3 and require sign-off before publish.
4. **Repackage.** Four audiences: MSL scientific brief, sales one-pager, patient leaflet, medical
   information response letter. The model receives only the claim set plus an audience style guide.
   It may not add facts.
5. **Guard.** Every output sentence must map to at least one claim ID. Unmapped sentences are
   flagged `UNSOURCED` and blocked.
6. **Ledger.** Store source version, claim IDs used, prompt hash, output hash, model, tokens.

## Stack

- **Model**: OpenAI, using the key provided on the HackerSquad dashboard (`./openai_key.sh`).
  OpenAI Codex is a Gold sponsor. Do not use Bedrock; model access is unverified and time is short.
- **Ingest**: Bright Data for the public source fetch (Gold sponsor, code in AJ Chan's blast).
- **Frontend**: Vite + React + Tailwind, following the Rosa patterns.
- **Backend**: one small Node server. JSON files on disk, no DynamoDB.
- **Hosting**: AWS if time allows (Gold sponsor). Local is acceptable for the demo.

## Data rule

Public, synthetic, or de-identified data only. No patient data, no confidential sponsor material.
This is an event rule and a hard constraint.

## Style rules

- **No em dashes.** Use commas, parentheses, colons, or separate sentences.
- Keep the Rosa visual system if UI time allows: white canvas, near-black `#1A1A1A` ink,
  ember orange `#E9602A` as the single accent, `rounded-2xl` cards. See `~/Sites/rosa/DESIGN.md`.
- No tinted uppercase status pills. They read as AI slop. The one exception here is the
  `UNSOURCED` and `MLR REQUIRED` flags, which are the product, not decoration.

## Sponsors to name on stage

OpenAI (generation), Bright Data (ingest), AWS (host). Convoke is the Diamond sponsor and works in
this exact space, so frame OneSource as the traceability layer, not as a knowledge platform.
