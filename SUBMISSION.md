# HackerSquad submission, paste-ready

## $ PROJECT.NAME

```
OneSource
```

## $ PROJECT.README

```
OneSource: the traceability layer for pharma content.

PROBLEM (Statement 5, Reducing Redundant Content Development at Scale)

Pharma content starts in Regulatory Affairs, in the approved label. It then flows to Medical
Affairs, MSLs, and Sales, and each function rewrites the same facts by hand. That duplicates
effort, and nobody can prove the sales one-pager still matches the label.

WHAT ONESOURCE DOES

One approved source goes in. Audience-ready assets come out. Every sentence carries a pointer
back to the exact paragraph of the approved source that authorizes it. A sentence that cannot
be traced to a source claim is blocked, not published.

The core object is the claim ledger. The engine decides every fact; the model only writes the
words.

HOW IT WORKS

1. Ingest. One public FDA label from DailyMed (ELIQUIS / apixaban, set id e9481622, version 30),
   fetched through Bright Data Web Unlocker.
2. Atomize. The HL7 v3 SPL is split into 401 numbered claim units. Each has a stable id
   (SRC#<setid>#<section>#p<n>), a SHA-256 of its text, a type, and a tier.
3. Type. efficacy | safety | dosing | contraindication | pk, assigned deterministically from the
   label's own outline number. No model touches typing. 224 of 401 claims are tier 3.
4. Repackage. OpenAI gpt-5.4 receives only the filtered claim set plus an audience style guide,
   and returns sentences with the claim ids each one drew on. It may not add facts.
5. Guard. Every sentence must cite at least one claim id that exists in the current source
   version. Unmapped sentences are flagged UNSOURCED and blocked. Sentences citing an unsigned
   tier-3 claim are flagged MLR REQUIRED and withheld.
6. Ledger. Source version, claim ids used, prompt hash, output hash, model, and tokens are
   recorded per asset.

WHAT MAKES IT DIFFERENT

MLR sign-off is bound to the source text hash. When a label paragraph is revised, its hash
changes, the sign-off stops matching, and every asset that relied on it falls back to withheld.
Approval cannot silently outlive the sentence it approved.

On a source version bump, OneSource diffs the two claim ledgers by id and hash and reports, per
asset and per sentence: STALE (cites text that changed), INCOMPLETE (a new tier-3 claim no asset
covers), and SIGN-OFF REVOKED. This is a hash comparison, not a model judgment.

MEASURED, NOT CLAIMED

- 401 claims atomized from the label, zero id collisions, byte-identical across re-runs.
- Guard test suite: 11 cases, 8/8 negative cases blocked (invented id, id from another document,
  id with a plausible but absent section, no citation, real id plus fake id, revoked sign-off).
- Live adversarial run: with the sourcing rule removed, gpt-5.4 wrote "no routine INR monitoring
  to guide ELIQUIS effect, helping simplify follow-up". No claim supports it. The guard blocked it.
- Version bump v30 to v31: three edits produce STALE plus INCOMPLETE plus one revoked sign-off
  across all four assets.

ARCHITECTURE NOTE

Ported from Rosa Health, which solves this shape of problem in another regulated domain. The rule
carried over: the engine decides every fact, the AI only writes the words.

DATA

Public FDA label data only. No patient data, no confidential sponsor material.

RUN IT

  npm install
  node scripts/fetch-source.mjs          # Bright Data ingest
  node scripts/atomize.mjs               # 401 claims
  node scripts/sign-off.mjs BW 5 17 2 4  # simulate the MLR queue
  node scripts/build-assets.mjs          # compose plus guard
  node scripts/test-guard.mjs            # prove the guard blocks
  npm run dev                            # the three-pane UI
```

## $ PROJECT.STACK

Tick these:

- **OpenAI Codex** — gpt-5.4 for composition, strict JSON schema for the claim mapping
- **Bright Data** — Web Unlocker for the DailyMed SPL ingest
- **AWS** — venue and host
- **HackerSquad**

Leave **Convoke** unticked unless you used it. OneSource is positioned as the traceability layer
next to Convoke, not as a competing knowledge platform.

Other stack: `React 19, Vite 8, Tailwind 4, Node 22`

## $ GIT.REMOTE

Create a public GitHub repo, then paste its URL.

## Demo script, 3 minutes

1. "Regulatory writes the label once. Four teams rewrite it four times by hand, and nobody can
   prove the sales one-pager still matches the label." (15s, no slides)
2. Show the approved label on the left, 401 claims. Show the generated assets. (30s)
3. **Click a sentence in the MSL brief.** The exact label paragraphs light up on the left. (30s)
4. **Switch to the unguarded sales one-pager.** Point at the struck-through sentence:
   "The model wrote a convenience claim the label does not support. It never shipped." (30s)
5. **Click v31.** Three sentences turn STALE, one MLR sign-off is revoked, and a new tier-3
   warning is flagged as uncovered. Nothing was regenerated. (45s)
6. "One source. Every downstream word traceable. Change the source, and you know instantly what is
   out of date, and which approvals just expired." (15s)

## Sponsors to name on stage

OpenAI for generation, Bright Data for ingest, AWS for the host.
