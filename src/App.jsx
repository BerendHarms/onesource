import { useMemo, useState } from 'react';
import { ASSETS, LEDGERS, SIGNOFFS, BUILT_AGAINST } from './data.js';
import { diffLedgers, assessAsset } from '../server/staleness.mjs';
import SourcePane from './components/SourcePane.jsx';
import AssetPane from './components/AssetPane.jsx';
import LedgerPane from './components/LedgerPane.jsx';
import ImpactBar from './components/ImpactBar.jsx';

export default function App() {
  const [version, setVersion] = useState(BUILT_AGAINST);
  const [activeTab, setActiveTab] = useState(ASSETS[0].key);
  const [selected, setSelected] = useState(null);

  const ledger = LEDGERS[version];
  const signoffs = SIGNOFFS[version];
  const signedIds = useMemo(
    () => new Set(signoffs.signoffs.map((s) => s.claimId)),
    [signoffs],
  );

  // Nothing is regenerated on a version switch. The diff is a hash comparison
  // between the ledger the assets were built against and the current one.
  const diff = useMemo(
    () => (version === BUILT_AGAINST ? null : diffLedgers(LEDGERS[BUILT_AGAINST], ledger)),
    [version, ledger],
  );

  const entry = ASSETS.find((a) => a.key === activeTab);
  const assessment = useMemo(
    () => (diff ? assessAsset(entry.asset, diff, SIGNOFFS[BUILT_AGAINST]) : null),
    [diff, entry],
  );

  const sentence = entry.asset.sentences.find((s) => s.index === selected) ?? null;
  const highlighted = sentence?.claimIds ?? [];
  const staleIndexes = new Set((assessment?.affectedSentences ?? []).map((s) => s.index));
  const revokedIndexes = new Set(
    (assessment?.affectedSentences ?? []).filter((s) => s.revokedSignoffIds.length).map((s) => s.index),
  );

  const versions = Object.keys(LEDGERS).map(Number);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-2 border-b border-rule px-6 py-4">
        <h1 className="text-lg font-semibold tracking-tight">OneSource</h1>
        <p className="flex-1 text-xs text-neutral-500">
          One approved source in. Audience-ready assets out. Every sentence traceable.
        </p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">Source version</span>
          {versions.map((v) => (
            <button
              key={v}
              onClick={() => setVersion(v)}
              className={[
                'rounded-lg px-2.5 py-1 font-mono text-xs transition-colors',
                v === version ? 'bg-ink text-white' : 'text-neutral-600 hover:bg-neutral-100',
              ].join(' ')}
            >
              v{LEDGERS[v].source.version}
            </button>
          ))}
        </div>
      </header>

      {/* grid-rows-[minmax(0,1fr)] stops the row growing to fit 401 claims,
          which is what makes the panes scroll independently. */}
      <main className="grid min-h-0 flex-1 grid-cols-[1.1fr_1.2fr_0.8fr] grid-rows-[minmax(0,1fr)] divide-x divide-rule overflow-hidden">
        <SourcePane
          ledger={ledger}
          highlighted={highlighted}
          signedIds={signedIds}
          changedIds={new Set((diff?.changed ?? []).map((c) => c.id))}
          addedIds={new Set((diff?.added ?? []).map((c) => c.id))}
        />
        <AssetPane
          entry={entry}
          tabs={ASSETS}
          activeTab={activeTab}
          onTab={(k) => {
            setActiveTab(k);
            setSelected(null);
          }}
          selected={selected}
          onSelect={(i) => setSelected(i === selected ? null : i)}
          impact={
            assessment ? (
              <ImpactBar assessment={assessment} toVersion={ledger.source.version} />
            ) : null
          }
          staleIndexes={staleIndexes}
          revokedIndexes={revokedIndexes}
        />
        <LedgerPane asset={entry.asset} sentence={sentence} assessment={assessment} />
      </main>
    </div>
  );
}
