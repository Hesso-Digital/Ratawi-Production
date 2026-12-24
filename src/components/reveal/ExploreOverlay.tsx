/**
 * Free-roam controls and the inspect panel on the hall screen (HTML over the
 * canvas). Unobtrusive in show mode; keys: E explore, R back to show,
 * 1 to 8 viewpoints, Esc closes the panel.
 */
import { useEffect, useState } from 'react';
import { useSceneSnapshot } from '../../scene/useSceneClock';
import { VIEW_PRESETS, assetById } from '../../scene/explore/assets';
import { exploreStore, useExploreState } from '../../scene/explore/exploreStore';
import { relatedKpis } from '../../scene/explore/assets';
import { KpiDrawer } from './charts/KpiDrawer';
import { useAdminFeatures } from '../../state/adminFeatures';
import type { KpiId } from '../../data/kpis';

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

export function useExploreKeys(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'e') exploreStore.startExplore();
      else if (k === 'r') exploreStore.backToShow();
      else if (k === 'escape') exploreStore.select(null);
      else {
        const preset = VIEW_PRESETS.find((p) => p.key === e.key);
        if (preset) exploreStore.flyToPreset(preset.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

const KPI_LABEL: Record<KpiId, string> = {
  oil: 'Oil trend',
  wells: 'Well status',
  export: 'Export trend',
  gas: 'Gas trend',
  bsw: 'BSW trend',
  salt: 'Salt trend',
  efficiency: 'Efficiency',
};

/** Links from a 3D asset to its related charts (their KPI tiles glow too). */
function RelatedKpis({ id }: { id: string }) {
  const ids = relatedKpis(id);
  if (!ids.length) return null;
  return (
    <div className="explore-related">
      {ids.map((k) => (
        <button key={k} type="button" className="chip" onClick={() => exploreStore.openKpi(k)}>
          {KPI_LABEL[k]}
        </button>
      ))}
    </div>
  );
}

function InspectPanel({ id }: { id: string }) {
  const state = useSceneSnapshot();
  const asset = assetById(id);
  if (!asset) return null;
  const status = asset.status(state);
  return (
    <aside className="explore-panel" role="dialog" aria-label={`${asset.name} details`} data-asset={asset.id}>
      <header>
        <div>
          <div className="eyebrow">Asset</div>
          <h2>{asset.name}</h2>
        </div>
        <button type="button" className="explore-close" aria-label="Close" onClick={() => exploreStore.select(null)}>
          ×
        </button>
      </header>
      <p className="role">{asset.role}</p>
      <div className={`explore-status ${status.tone}`}>
        <i />
        {status.label}
      </div>
      <dl>
        {asset.rows(state).map((r) => (
          <div key={r.k} className="row">
            <dt>{r.k}</dt>
            <dd>
              {r.v}
              {r.unit ? <small>{r.unit}</small> : null}
            </dd>
          </div>
        ))}
      </dl>
      <RelatedKpis id={asset.id} />
      <footer>Esc to close · R back to show</footer>
    </aside>
  );
}

function Drawer({ id, selectedId }: { id: KpiId; selectedId: string | null }) {
  const state = useSceneSnapshot();
  return <KpiDrawer key={id} id={id} state={state} relatedIds={relatedKpis(selectedId)} />;
}

export function ExploreOverlay() {
  const { mode, selectedId, kpiId, kpiPinned, areaId } = useExploreState();
  useExploreKeys(true);
  const exploring = mode !== 'show';
  const drilldown = useAdminFeatures().features.drilldown;
  const [hintOn, setHintOn] = useState(true);
  const [hintFading, setHintFading] = useState(false);

  useEffect(() => {
    if (!exploring || !hintOn) return;
    const dismiss = () => {
      setHintFading(true);
      window.setTimeout(() => setHintOn(false), 450);
    };
    window.addEventListener('pointerdown', dismiss, { once: true });
    window.addEventListener('wheel', dismiss, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('wheel', dismiss);
    };
  }, [exploring, hintOn]);

  return (
    <div className={`explore-overlay ${exploring ? 'on' : ''}`}>
      <div className="explore-bar" role="toolbar" aria-label="Camera">
        {exploring ? (
          <button type="button" className="explore-nav-item mode" onClick={() => exploreStore.backToShow()}>
            <span className="explore-nav-label">Back to show</span>
            <kbd>R</kbd>
            <span className="explore-nav-mark" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="explore-nav-item mode" onClick={() => exploreStore.startExplore()}>
            <span className="explore-nav-label">Explore</span>
            <kbd>E</kbd>
            <span className="explore-nav-mark" aria-hidden="true" />
          </button>
        )}
        {VIEW_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`explore-nav-item${areaId === p.id ? ' on' : ''}`}
            data-view={p.id}
            aria-current={areaId === p.id ? 'true' : undefined}
            onClick={() => exploreStore.flyToPreset(p.id)}
          >
            <span className="explore-nav-num">{p.key}</span>
            <span className="explore-nav-label">{p.label}</span>
            <span className="explore-nav-mark" aria-hidden="true" />
          </button>
        ))}
      </div>
      {exploring && !kpiId && hintOn ? (
        <div className={`explore-hint${hintFading ? ' off' : ''}`}>
          Drag to orbit · right drag or two fingers to pan · scroll or pinch to zoom{drilldown ? ' · click an asset' : ''}
        </div>
      ) : null}
      {selectedId ? <InspectPanel id={selectedId} /> : null}
      {/* Data panels stay collapsed in show mode and expand in explore. */}
      {/* A pinned chart pop-up stays on screen even after the view returns to the show. */}
      {kpiId && (exploring || kpiPinned) ? <Drawer id={kpiId} selectedId={selectedId} /> : null}
    </div>
  );
}
