import { useEffect, useRef } from 'react';
import { groupBySection, shortId } from '../data.js';

/**
 * The approved source, as the claim ledger sees it. Claims cited by the
 * selected sentence light up, and the first of them scrolls into view. This is
 * the trace: no search, no guessing which paragraph authorised the sentence.
 */
export default function SourcePane({
  ledger,
  highlighted,
  signedIds,
  changedIds = new Set(),
  addedIds = new Set(),
}) {
  const refs = useRef({});
  const first = highlighted[0];

  useEffect(() => {
    if (!first) return;
    refs.current[first]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [first]);

  const groups = groupBySection(ledger.claims);
  const on = new Set(highlighted);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="border-b border-rule px-5 py-4">
        <h2 className="text-sm font-semibold tracking-tight">Approved source</h2>
        <p className="mt-1 text-xs text-neutral-500">
          ELIQUIS (apixaban) FDA label, version {ledger.source.version}, effective{' '}
          {String(ledger.source.effectiveTime).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}
        </p>
        <p className="mt-1 text-xs text-neutral-500">{ledger.claims.length} claims</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {groups.map((g) => (
          <section key={g.section + g.claims[0].id} className="mb-6">
            <h3 className="sticky top-0 bg-white/95 py-1 text-xs font-semibold text-neutral-700">
              {g.title || `Section ${g.section}`}
            </h3>
            <div className="mt-1 space-y-1">
              {g.claims.map((c) => {
                const lit = on.has(c.id);
                return (
                  <p
                    key={c.id}
                    ref={(el) => (refs.current[c.id] = el)}
                    className={[
                      'rounded-xl px-3 py-2 text-[13px] leading-relaxed transition-colors',
                      lit
                        ? 'bg-ember-soft ring-1 ring-ember/40'
                        : 'text-neutral-700 hover:bg-neutral-50',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'mr-2 font-mono text-[10px]',
                        lit ? 'text-ember' : 'text-neutral-400',
                      ].join(' ')}
                    >
                      {shortId(c.id)}
                    </span>
                    {c.text}
                    {c.tier === 3 && (
                      <span className="ml-2 font-mono text-[10px] text-neutral-400">
                        tier 3{signedIds.has(c.id) ? ', signed' : ', unsigned'}
                      </span>
                    )}
                    {changedIds.has(c.id) && (
                      <span className="ml-2 rounded bg-ember px-1 py-0.5 font-mono text-[9px] font-semibold text-white">
                        CHANGED
                      </span>
                    )}
                    {addedIds.has(c.id) && (
                      <span className="ml-2 rounded border border-ember px-1 py-0.5 font-mono text-[9px] font-semibold text-ember">
                        NEW
                      </span>
                    )}
                  </p>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
