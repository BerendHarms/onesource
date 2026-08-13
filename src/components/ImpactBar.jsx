import { shortId } from '../data.js';

/**
 * Shown only after the source version is bumped. Every number here is a hash
 * comparison between two claim ledgers. Nothing was regenerated and no model
 * was asked whether the asset is still accurate.
 */
export default function ImpactBar({ assessment, toVersion }) {
  if (!assessment.stale && !assessment.incomplete) {
    return (
      <div className="border-b border-rule bg-neutral-50 px-5 py-2 text-xs text-neutral-600">
        Source now at version {toVersion}. This asset cites nothing that changed.
      </div>
    );
  }

  return (
    <div className="border-b border-ember/30 bg-ember-soft px-5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {assessment.stale && (
          <span className="rounded-md bg-ember px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
            STALE
          </span>
        )}
        {assessment.incomplete && (
          <span className="rounded-md border border-ember px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ember">
            INCOMPLETE
          </span>
        )}
        <span className="text-xs text-neutral-700">
          Source moved to version {toVersion}.{' '}
          {assessment.affectedSentences.length > 0 &&
            `${assessment.affectedSentences.length} sentence${assessment.affectedSentences.length > 1 ? 's' : ''} cite changed source. `}
          {assessment.revokedCount > 0 &&
            `${assessment.revokedCount} MLR sign-off${assessment.revokedCount > 1 ? 's' : ''} revoked. `}
          {assessment.uncoveredNewClaims.length > 0 &&
            `${assessment.uncoveredNewClaims.length} new tier-3 claim not covered.`}
        </span>
      </div>

      {assessment.uncoveredNewClaims.map((c) => (
        <p key={c.id} className="mt-2 text-[11px] leading-snug text-neutral-600">
          <span className="font-mono text-ember">{shortId(c.id)}</span> {c.sectionTitle}:{' '}
          {c.text}
        </p>
      ))}
    </div>
  );
}
