/**
 * The wells layer (producing wells) and the 13 AGUP 2 pads as status chips,
 * coloured by the live scene state. Hover for details; click to highlight it
 * in 3D and fly the camera to it. The producing group is hidden while the
 * wells layer is empty.
 */
import { useAdminFeatures } from '../../../state/adminFeatures';
import { useState } from 'react';
import { AGUP_PADS_WORLD, WORLD_WELLS } from '../../../scene/world';
import type { SceneState } from '../../../scene/ceremonyTimeline';
import { assetById, padAssetId } from '../../../scene/explore/assets';
import { exploreStore, useExploreState } from '../../../scene/explore/exploreStore';

const ONLINE = WORLD_WELLS.filter((w) => w.kind === 'online' && w.status === 'online');
const OFFLINE = WORLD_WELLS.filter((w) => w.status === 'offline');


function Chip({ name, state, id = `well-${name}` }: { name: string; state: SceneState; id?: string }) {
  const { selectedId } = useExploreState();
  const { features } = useAdminFeatures();
  const drill = features.drilldown;
  const [hover, setHover] = useState(false);
  const asset = assetById(id);
  const status = asset ? asset.status(state) : { label: '', tone: 'ok' as const };
  return (
    <button
      type="button"
      className={`well-chip ${status.tone} ${selectedId === id ? 'sel' : ''}${drill ? '' : ' static'}`}
      data-well={name}
      tabIndex={drill ? undefined : -1}
      onClick={drill ? () => exploreStore.inspect(id) : undefined}
      onPointerEnter={() => {
        setHover(true);
        if (drill) exploreStore.hover(id);
      }}
      onPointerLeave={() => {
        setHover(false);
        if (drill && exploreStore.get().hoveredId === id) exploreStore.hover(null);
      }}
    >
      <i />
      {name}
      {hover && asset ? (
        <span className="chip-tip">
          <b>{name}</b> {status.label} · {asset.role.split(' · ')[0]}
        </span>
      ) : null}
    </button>
  );
}

export function WellStatusChart({ state }: { state: SceneState }) {
  const agupLabel = state.agupIgnite >= 2 ? 'online' : state.agupIgnite >= 1 ? 'opening' : 'ready';
  return (
    <div className="wells-chart">
      {ONLINE.length ? (
        <div className="wells-group">
          <div className="wells-head">
            Producing <b>{ONLINE.length}</b>
          </div>
          <div className="wells-grid">
            {ONLINE.map((w) => (
              <Chip key={w.name} name={w.name} state={state} />
            ))}
          </div>
        </div>
      ) : null}
      {OFFLINE.length ? (
        <div className="wells-group offline">
          <div className="wells-head">
            Offline <b>{OFFLINE.length}</b>
          </div>
          <div className="wells-grid">
            {OFFLINE.map((w) => (
              <Chip key={w.name} name={w.name} state={state} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="wells-group agup">
        <div className="wells-head">
          AGUP pads <b>{AGUP_PADS_WORLD.length}</b> {agupLabel}
        </div>
        <div className="wells-grid">
          {AGUP_PADS_WORLD.map((p) => (
            <Chip key={p.name} name={p.name} id={padAssetId(p.name)} state={state} />
          ))}
        </div>
      </div>
    </div>
  );
}
