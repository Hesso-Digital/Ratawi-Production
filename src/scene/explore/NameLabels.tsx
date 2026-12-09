/**
 * Name labels for wells and disposal wells (Gulmira, 8 and 9 Dec 2026).
 *
 * - Hover or click on one of them shows its name, even with Object drilldown
 *   off (the full popup stays a drilldown feature). See InspectTargets.
 * - Wells say "Connected" or "Not connected"; wells whose position is not from
 *   the client file also say "approx. location".
 * - The admin switch "Labels" shows every name permanently (NameLabels below).
 *
 * Labels sit at a low z-index so they never cover the popups or drawers.
 */
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Vector3 } from 'three';
import { useAdminFeatures } from '../../state/adminFeatures';
import { nameLabelStyleForDistance } from '../look/tagStyle';
import type { SceneState } from '../ceremonyTimeline';
import { useSceneClockRef } from '../useSceneClock';
import { DISPOSAL_ASSETS, WELL_ASSETS, type InspectAsset } from './assets';
import { useExploreState } from './exploreStore';
import '../../styles/scene-tags.css';

/** Assets that carry a name label: wells and disposal wells (not the plants). */
export const NAMED_ASSETS: InspectAsset[] = [...WELL_ASSETS, ...DISPOSAL_ASSETS];
const NAMED_IDS = new Set(NAMED_ASSETS.map((a) => a.id));
export const isNamedAsset = (id: string | null | undefined): boolean => !!id && NAMED_IDS.has(id);

/** Text on the label: "RT-13 Connected", "RT-02 Not connected", "DD01 unconfirmed"; approximate wells say so. */
export function labelText(asset: InspectAsset, state?: SceneState): { name: string; note?: string; tone: 'red' | 'amber' } {
  if (asset.id.startsWith('dd-')) return { name: asset.name, note: 'unconfirmed', tone: 'amber' };
  if (!asset.id.startsWith('well-') || !state) return { name: asset.name, tone: 'amber' };
  const status = asset.status(state).label;
  const approx = asset.role.includes('approximate location') ? ' · approx. location' : '';
  return { name: asset.name, note: `${status.toLowerCase()}${approx}`, tone: status === 'Not connected' ? 'red' : 'amber' };
}

export function NameTag({ asset, permanent }: { asset: InspectAsset; permanent: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const sceneClock = useSceneClockRef();
  const tagRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const pos = useMemo(() => new Vector3(asset.center[0], asset.center[1] + 2.3, asset.center[2]), [asset]);
  useFrame(({ camera }) => {
    const el = ref.current;
    if (!el) return;
    const { scale, opacity } = nameLabelStyleForDistance(camera.position.distanceTo(pos), permanent);
    el.style.transform = `scale(${scale.toFixed(3)})`;
    el.style.opacity = opacity.toFixed(2);
    el.style.visibility = opacity < 0.03 ? 'hidden' : 'visible';
    // The AGUP wells change from not connected to connected with the AGUP switch.
    const next = labelText(asset, sceneClock.current);
    if (noteRef.current && next.note && noteRef.current.textContent !== next.note) noteRef.current.textContent = next.note;
    if (tagRef.current) tagRef.current.classList.toggle('red', next.tone === 'red');
  });
  const { name, note, tone } = labelText(asset, sceneClock.current);
  return (
    <Html zIndexRange={[1, 0]} position={pos} center={false} occlude={false} pointerEvents="none">
      <div ref={ref} className="scene-tag-anchor">
        <div
          ref={tagRef}
          className={`scene-tag ${tone} name-label`}
          data-name-label={asset.name}
          data-permanent={permanent ? 'true' : undefined}
        >
          <span className="k">{name}</span>
          {note ? (
            <span ref={noteRef} className="note">
              {note}
            </span>
          ) : null}
        </div>
      </div>
    </Html>
  );
}

/** The "Labels" admin switch: every well and disposal well name, all the time. */
export function NameLabels() {
  const { features } = useAdminFeatures();
  if (!features.labels) return null;
  return (
    <group name="name-labels">
      {NAMED_ASSETS.map((a) => (
        <NameTag key={a.id} asset={a} permanent />
      ))}
    </group>
  );
}

/** The label for the hovered asset and the one a click pinned (drilldown off). Hidden when "Labels" already shows it. */
export function HoverNameLabels() {
  const { hoveredId, labelId } = useExploreState();
  const { features } = useAdminFeatures();
  if (features.labels) return null;
  const ids = [...new Set([hoveredId, labelId])].filter((id): id is string => isNamedAsset(id));
  return (
    <>
      {ids.map((id) => {
        const asset = NAMED_ASSETS.find((a) => a.id === id)!;
        return <NameTag key={id} asset={asset} permanent={false} />;
      })}
    </>
  );
}
