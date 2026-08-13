// The guard. This is the check that makes OneSource a product rather than a
// prompt. It runs on every generated sentence, and it is the only thing
// standing between a model's fluent output and a published asset.
//
// A sentence publishes only if every claim it cites exists in the current
// source version and none of them is tier 3.

export const PUBLISHED = 'PUBLISHED';
export const MLR_REQUIRED = 'MLR REQUIRED';
export const UNSOURCED = 'UNSOURCED';

/**
 * A tier-3 claim publishes only once MLR has signed it off, and the sign-off is
 * bound to the exact text that was reviewed. If the source paragraph changes,
 * its hash changes, the sign-off no longer matches, and the claim falls back to
 * withheld. Approval cannot silently outlive the sentence it approved.
 *
 * @param {{sentences: {text: string, claimIds: string[]}[]}} draft
 * @param {{claims: {id: string, tier: number, sha256: string}[]}} ledger  the CURRENT source version
 * @param {{signoffs: {claimId: string, sha256: string, reviewer: string}[]}} [signoffs]
 */
export function guard(draft, ledger, signoffs = { signoffs: [] }) {
  const byId = new Map(ledger.claims.map((c) => [c.id, c]));
  const signedHash = new Map(signoffs.signoffs.map((s) => [s.claimId, s.sha256]));

  // Split tier-3 claims into signed, revoked (text moved on), and never reviewed.
  const triage = (claim) => {
    if (claim.tier !== 3) return 'ok';
    if (!signedHash.has(claim.id)) return 'unsigned';
    return signedHash.get(claim.id) === claim.sha256 ? 'ok' : 'revoked';
  };

  const sentences = draft.sentences.map((s, i) => {
    const claimIds = s.claimIds ?? [];
    const unknown = claimIds.filter((id) => !byId.has(id));
    const cited = claimIds.map((id) => byId.get(id)).filter(Boolean);
    const unsigned = cited.filter((c) => triage(c) === 'unsigned');
    const revoked = cited.filter((c) => triage(c) === 'revoked');

    let status;
    let reason;
    if (claimIds.length === 0) {
      status = UNSOURCED;
      reason = 'No claim cited. The source does not authorize this sentence.';
    } else if (unknown.length > 0) {
      status = UNSOURCED;
      reason = `Cites ${unknown.length} claim id(s) absent from source version ${ledger.source.version}: ${unknown.join(', ')}`;
    } else if (revoked.length > 0) {
      status = MLR_REQUIRED;
      reason = `Sign-off revoked: the source text of ${revoked.map((c) => c.id.split('#').slice(2).join('#')).join(', ')} changed since review. Re-review required.`;
    } else if (unsigned.length > 0) {
      status = MLR_REQUIRED;
      reason = `Cites ${unsigned.length} tier-3 claim(s) (${[...new Set(unsigned.map((c) => c.type))].join(', ')}) with no MLR sign-off. Withheld.`;
    } else {
      status = PUBLISHED;
      reason = null;
    }

    return {
      index: i + 1,
      text: s.text,
      claimIds,
      unknownClaimIds: unknown,
      unsignedClaimIds: unsigned.map((c) => c.id),
      revokedClaimIds: revoked.map((c) => c.id),
      status,
      reason,
      // Withheld and blocked sentences never reach the reader.
      publish: status === PUBLISHED,
    };
  });

  const count = (st) => sentences.filter((s) => s.status === st).length;
  return {
    sentences,
    summary: {
      total: sentences.length,
      published: count(PUBLISHED),
      mlrRequired: count(MLR_REQUIRED),
      unsourced: count(UNSOURCED),
      // Every distinct claim actually used by a sentence that survived.
      claimIdsUsed: [...new Set(sentences.filter((s) => s.publish).flatMap((s) => s.claimIds))],
      claimIdsCited: [...new Set(sentences.flatMap((s) => s.claimIds))],
    },
  };
}
