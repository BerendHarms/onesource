import { shortId } from '../data.js';

function Row({ label, children, mono }) {
  return (
    <div className="flex gap-3 py-1.5">
      <dt className="w-28 shrink-0 text-[11px] text-neutral-500">{label}</dt>
      <dd className={`min-w-0 flex-1 text-[11px] break-words ${mono ? 'font-mono' : ''}`}>
        {children}
      </dd>
    </div>
  );
}

/**
 * The audit record. Everything needed to reproduce this asset, or to prove in a
 * year's time which version of the label authorized which sentence.
 */
export default function LedgerPane({ asset, sentence, assessment }) {
  const gen = asset.generation;
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="border-b border-rule px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight">Ledger</h2>
        <p className="mt-1 text-xs text-neutral-500">Audit record for this asset</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <dl className="divide-y divide-rule">
          <Row label="Source">
            {asset.source.setid.slice(0, 8)}, version {asset.source.version}
          </Row>
          <Row label="Model">{gen.model}</Row>
          <Row label="Prompt hash" mono>
            {gen.promptSha256.slice(0, 32)}
          </Row>
          <Row label="Output hash" mono>
            {gen.outputSha256.slice(0, 32)}
          </Row>
          <Row label="Tokens">
            {gen.usage.total_tokens.toLocaleString()} total, {gen.usage.prompt_tokens.toLocaleString()} in,{' '}
            {gen.usage.completion_tokens.toLocaleString()} out
          </Row>
          <Row label="Claims offered">{gen.claimsOffered}</Row>
          <Row label="Claims cited">{asset.guard.claimIdsCited.length}</Row>
          <Row label="Generated">{new Date(gen.generatedAt).toLocaleString()}</Row>
        </dl>

        {sentence && (
          <div className="mt-6 rounded-2xl border border-rule p-4">
            <h3 className="text-xs font-semibold">Sentence {sentence.index}</h3>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-600">{sentence.text}</p>
            <dl className="mt-3 divide-y divide-rule">
              <Row label="Status" mono>
                {sentence.status}
              </Row>
              <Row label="Cites">
                {sentence.claimIds.length ? (
                  <span className="font-mono">{sentence.claimIds.map(shortId).join(', ')}</span>
                ) : (
                  <span className="text-neutral-400">nothing</span>
                )}
              </Row>
              {sentence.unsignedClaimIds?.length > 0 && (
                <Row label="Unsigned">
                  <span className="font-mono">
                    {sentence.unsignedClaimIds.map(shortId).join(', ')}
                  </span>
                </Row>
              )}
              {sentence.unknownClaimIds?.length > 0 && (
                <Row label="Not in source">
                  <span className="font-mono text-ember">
                    {sentence.unknownClaimIds.map(shortId).join(', ')}
                  </span>
                </Row>
              )}
            </dl>
          </div>
        )}

        {assessment?.stale && (
          <div className="mt-6 rounded-2xl border border-ember/40 bg-ember-soft p-4">
            <h3 className="text-xs font-semibold text-ember">Out of date</h3>
            <p className="mt-2 text-[11px] leading-relaxed text-neutral-700">
              {assessment.affectedSentences.length} sentence(s) cite source text that changed.
              {assessment.revokedCount > 0 &&
                ` ${assessment.revokedCount} MLR sign-off revoked, because approval is bound to the exact text reviewed.`}
            </p>
            <ul className="mt-2 space-y-1">
              {assessment.affectedSentences.map((s) => (
                <li key={s.index} className="font-mono text-[10px] text-neutral-600">
                  s{s.index}: {s.changedClaimIds.map(shortId).join(', ')}
                  {s.revokedSignoffIds.length > 0 && <span className="text-ember"> revoked</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 rounded-2xl bg-neutral-50 p-4">
          <h3 className="text-xs font-semibold">Claims used, by section</h3>
          <p className="mt-2 font-mono text-[10px] leading-relaxed text-neutral-500">
            {[...new Set(asset.claimsUsed.map((c) => c.section))].sort().join('  ')}
          </p>
        </div>
      </div>
    </div>
  );
}
