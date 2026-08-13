# Build plan

Submissions close **16:00 PT**. Every slot below has a cut line.

## Slot 0, now to 11:55: kill the risks first

Three checks. Any one of them can invalidate the plan, so run them before writing feature code.

1. Get the OpenAI key from the dashboard (`./openai_key.sh`) and make one successful call.
2. Fetch one DailyMed SPL and confirm the section structure parses. Fallback: paste a label PDF.
3. Register the project on HackerSquad. Status currently reads `Project: Missing`.

Also chase Constantijn's PENDING team invite.

## Slot 1, 11:55 to 12:45: the source and the atomizer

- Pick one drug with a rich Section 5 (warnings) and Section 6 (adverse reactions).
- `scripts/atomize.mjs` writes `claims/claims.v1.json`.
- Each claim: `{ id, section, order, text, sha256, type, tier }`.
- ID format: `SRC#<setid>#<section>#p<n>`. Stable across versions, because the demo depends on it.

Cut line: if the SPL XML fights back, hand-atomize 40 paragraphs into JSON. The demo does not care.

## Slot 2, 12:45 to 14:00: composition and the guard

- `server/compose.mjs`: builds the locked claim set plus an audience style guide, calls OpenAI.
- Output format is a JSON array of sentences, each with `{ text, claimIds[] }`. Ask the model to
  return the mapping. Do not try to infer it afterwards.
- `server/guard.mjs`: the check that makes this a product.
  - Every sentence needs at least one valid claim ID.
  - Every cited claim ID must exist in the current source version.
  - A sentence citing a tier-3 claim is marked `MLR REQUIRED` and is withheld.
  - Anything else is `UNSOURCED` and is blocked.
- Verify the guard by feeding it a hand-written sentence with a fake claim ID. It must reject it.
  If nothing ever fails, the guard is decorative.

Cut line: two audiences (MSL brief, patient leaflet) before four.

## Slot 3, 14:00 to 15:15: the UI

Three panes: source (left), outputs (centre), ledger (right).

- **Click to trace.** Click a sentence in an output. The source paragraph highlights on the left.
  This is demo moment one. Build it before anything else in this slot.
- Blocked sentences render struck through with the reason.
- Ledger pane shows claim IDs used, source version, hashes, tokens.

## Slot 4, 15:15 to 15:45: the version bump

Pre-bake `claims/claims.v2.json` by hand. Add one new warning to Section 5 and edit one existing
dosing paragraph.

On version switch, compute and display:
- assets now **stale** (they cite a claim whose hash changed),
- assets now **incomplete** (a new tier-3 claim exists that no asset covers),
- the exact sentences affected.

This is demo moment two, and it is the one that wins. Do not build a live diff parser. Diff the two
JSON files by claim ID and hash.

## Slot 5, 15:45 to 16:00: submit

Link the project on HackerSquad. Write the description. Name the sponsors used.

## Demo script, 3 minutes

1. "Regulatory writes the label once. Four teams then rewrite it four times, by hand, and nobody can
   prove the sales one-pager still matches the label." (15 seconds, no slides)
2. Show the approved label. Show the four generated assets. (30 seconds)
3. **Click a sentence in the sales one-pager.** The exact label paragraph lights up. (30 seconds)
4. Show a blocked sentence. "The model wrote a claim the label does not support. It never shipped."
   (30 seconds)
5. **Bump the source version.** Three assets turn red, with the affected sentences named.
   (45 seconds)
6. "One source. Every downstream word traceable. Change the source, and you know instantly what is
   out of date." (15 seconds)

## Risk register

| Risk | Mitigation | Status |
|---|---|---|
| OpenAI key not working | Fall back to a personal key | unverified |
| DailyMed structure hard to parse | Hand-atomize the JSON | unverified |
| Model refuses to return claim mappings | Ask per sentence, one call per sentence | unverified |
| Four audiences overruns | Ship two, add more only after trace works | planned |
| UI eats the version bump slot | Version bump is worth more than pane polish. Cut the UI. | planned |

The last row is the one that usually kills hackathon projects. Protect slot 4.
