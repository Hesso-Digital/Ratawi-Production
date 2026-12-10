/**
 * Name labels for wells and disposal wells (Gulmira, 8 and 9 Dec 2026).
 *
 * - Hover or click on one of them shows its name, even with Object drilldown
 *   off (the full popup stays a drilldown feature). See InspectTargets.
 * - The label is just the name: every well looks and reads the same (no status,
 *   no red, no "approx. location" note; Gulmira, 10 Dec 2026).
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
import { DISPOSAL_ASSETS, WELL_ASSETS, type InspectAsset } from './assets';
import { useExploreState } from './exploreStore';
import '../../styles/scene-tags.css';

/** Assets that carry a name label: wells and disposal wells (not the plants). */
export const NAMED_ASSETS: InspectAsset[] = [...WELL_ASSETS, ...DISPOSAL_ASSETS];
const NAMED_IDS = new Set(NAMED_ASSETS.map((a) => a.id));
export const isNamedAsset = (id: string | null | undefined): boolean => !!id && NAMED_IDS.has(id);

/** Text on the label: the asset name only. */
export const labelText = (asset: InspectAsset): { name: string } => ({ name: asset.name });

export function NameTag({ asset, permanent }: { asset: InspectAsset; permanent: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useMemo(() => new Vector3(asset.center[0], asset.center[1] + 2.3, asset.center[2]), [asset]);
  useFrame(({ camera }) => {
    const el = ref.current;
    if (!el) return;
    const { scale, opacity } = nameLabelStyleForDistance(camera.position.distanceTo(pos), permanent);
    el.style.transform = `scale(${scale.toFixed(3)})`;
    el.style.opacity = opacity.toFixed(2);
    el.style.visibility = opacity < 0.03 ? 'hidden' : 'visible';
  });
  const { name } = labelText(asset);
  return (
    <Html zIndexRange={[1, 0]} position={pos} center={false} occlude={false} pointerEvents="none">
      <div ref={ref} className="scene-tag-anchor">
        <div
          className="scene-tag amber name-label"
          data-name-label={asset.name}
          data-permanent={permanent ? 'true' : undefined}
        >
          <span className="k">{name}</span>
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
