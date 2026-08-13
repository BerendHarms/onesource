// The version bump. Given two source versions and the assets built against the
// old one, work out exactly what is now out of date and why.
//
// This is a diff of two claim ledgers by id and hash. It is not a text diff and
// it does not call a model: an asset is stale because a hash moved, which is a
// fact, not a judgment.

/**
 * @param {object} fromLedger  the version the assets were built against
 * @param {object} toLedger    the new version
 */
export function diffLedgers(fromLedger, toLedger) {
  const before = new Map(fromLedger.claims.map((c) => [c.id, c]));
  const after = new Map(toLedger.claims.map((c) => [c.id, c]));

  const changed = [];
  const removed = [];
  for (const [id, c] of before) {
    const now = after.get(id);
    if (!now) removed.push(c);
    else if (now.sha256 !== c.sha256) changed.push({ id, before: c, after: now });
  }
  const added = [...after.values()].filter((c) => !before.has(c.id));

  return { changed, removed, added, addedTier3: added.filter((c) => c.tier === 3) };
}

/**
 * Apply a ledger diff to one already-built asset.
 *
 * stale       the asset cites a claim whose source text changed or vanished
 * incomplete  a new tier-3 claim exists that this asset does not cover
 * revoked     a sign-off the asset relied on no longer matches the source text
 */
export function assessAsset(asset, diff, signoffs) {
  const changedIds = new Set(diff.changed.map((c) => c.id));
  const removedIds = new Set(diff.removed.map((c) => c.id));
  const signedIds = new Set(signoffs.signoffs.map((s) => s.claimId));

  const affected = asset.sentences
    .map((s) => {
      const hitChanged = s.claimIds.filter((id) => changedIds.has(id));
      const hitRemoved = s.claimIds.filter((id) => removedIds.has(id));
      if (!hitChanged.length && !hitRemoved.length) return null;
      // A sign-off is bound to the text hash, so changed text revokes it.
      const revoked = hitChanged.filter((id) => signedIds.has(id));
      return {
        index: s.index,
        text: s.text,
        status: s.status,
        changedClaimIds: hitChanged,
        removedClaimIds: hitRemoved,
        revokedSignoffIds: revoked,
      };
    })
    .filter(Boolean);

  const cited = new Set(asset.sentences.flatMap((s) => s.claimIds));
  const uncovered = diff.addedTier3.filter((c) => !cited.has(c.id));

  return {
    audience: asset.audience,
    audienceLabel: asset.audienceLabel,
    stale: affected.length > 0,
    incomplete: uncovered.length > 0,
    affectedSentences: affected,
    revokedCount: affected.reduce((n, a) => n + a.revokedSignoffIds.length, 0),
    uncoveredNewClaims: uncovered.map((c) => ({
      id: c.id,
      section: c.section,
      sectionTitle: c.sectionTitle,
      text: c.text,
    })),
  };
}
