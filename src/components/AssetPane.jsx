import { shortId } from '../data.js';

// The two flags are the product, not decoration, so they are the one place in
// this interface that shouts.
function Flag({ status }) {
  const style =
    status === 'UNSOURCED' || status === 'STALE'
      ? 'bg-ember text-white'
      : 'border border-ember text-ember';
  return (
    <span className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${style}`}>
      {status}
    </span>
  );
}

export default function AssetPane({
  entry,
  selected,
  onSelect,
  tabs,
  activeTab,
  onTab,
  impact,
  staleIndexes = new Set(),
  revokedIndexes = new Set(),
}) {
  const { asset, note } = entry;
  const g = asset.guard;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="border-b border-rule px-5 py-4">
        <div className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => onTab(t.key)}
              className={[
                'rounded-lg px-2.5 py-1 text-xs transition-colors',
                t.key === activeTab
                  ? 'bg-ink text-white'
                  : 'text-neutral-600 hover:bg-neutral-100',
              ].join(' ')}
            >
              {t.asset.audienceLabel}
              {t.note ? ' (unguarded)' : ''}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          {g.published} published, {g.mlrRequired} withheld for MLR, {g.unsourced} blocked.{' '}
          {g.claimIdsCited.length} claims cited of {asset.generation.claimsOffered} offered.
        </p>
        {note && <p className="mt-1 text-xs text-ember">{note}</p>}
      </header>

      {impact}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <p className="mb-3 text-xs text-neutral-400">
          Click any sentence to see the source paragraphs that authorize it.
        </p>
        <div className="space-y-2">
          {asset.sentences.map((s) => {
            const isSelected = selected === s.index;
            const blocked = s.status !== 'PUBLISHED';
            const stale = staleIndexes.has(s.index);
            return (
              <button
                key={s.index}
                onClick={() => onSelect(s.index)}
                className={[
                  'w-full rounded-2xl border px-4 py-3 text-left transition-colors',
                  isSelected
                    ? 'border-ember bg-ember-soft'
                    : stale
                      ? 'border-ember/40 bg-white'
                      : 'border-rule bg-white hover:border-neutral-300',
                ].join(' ')}
              >
                <p
                  className={[
                    'text-[13px] leading-relaxed',
                    s.status === 'UNSOURCED'
                      ? 'text-neutral-400 line-through decoration-ember/60'
                      : s.status === 'MLR REQUIRED'
                        ? 'text-neutral-500'
                        : 'text-ink',
                  ].join(' ')}
                >
                  {s.text}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {blocked && <Flag status={s.status} />}
                  {stale && <Flag status="STALE" />}
                  {revokedIndexes.has(s.index) && <Flag status="SIGN-OFF REVOKED" />}
                  {s.claimIds.length === 0 && !blocked && (
                    <span className="font-mono text-[10px] text-neutral-400">no claims</span>
                  )}
                  {s.claimIds.map((id) => (
                    <span
                      key={id}
                      className={[
                        'rounded-md px-1.5 py-0.5 font-mono text-[10px]',
                        s.unknownClaimIds.includes(id)
                          ? 'bg-ember/10 text-ember line-through'
                          : isSelected
                            ? 'bg-ember/15 text-ember'
                            : 'bg-neutral-100 text-neutral-500',
                      ].join(' ')}
                    >
                      {shortId(id)}
                    </span>
                  ))}
                </div>

                {s.reason && (
                  <p className="mt-2 text-[11px] leading-snug text-neutral-500">{s.reason}</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
