/**
 * Name labels for wells, AGUP 2 pads and disposal wells (Gulmira, 8 Dec 2026).
 *
 * - Hover or click on one of them shows its name, even with Object drilldown
 *   off (the full popup stays a drilldown feature). See InspectTargets.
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
import { DISPOSAL_ASSETS, PAD_ASSETS, WELL_ASSETS, padLetter, type InspectAsset } from './assets';
import { useExploreState } from './exploreStore';
import '../../styles/scene-tags.css';

/** Assets that carry a name label: wells, pads and disposal wells (not the plants). */
export const NAMED_ASSETS: InspectAsset[] = [...WELL_ASSETS, ...PAD_ASSETS, ...DISPOSAL_ASSETS];
const NAMED_IDS = new Set(NAMED_ASSETS.map((a) => a.id));
export const isNamedAsset = (id: string | null | undefined): boolean => !!id && NAMED_IDS.has(id);

/** Text on the label: "RT-13", "Pad H", "DD01"; offline wells say so. */
export function labelText(asset: InspectAsset): { name: string; note?: string } {
  if (asset.id.startsWith('dd-')) return { name: asset.name, note: 'unconfirmed' };
  if (asset.id.startsWith('well-') && asset.role.startsWith('Well offline')) return { name: asset.name, note: 'offline' };
  return { name: asset.name };
}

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
  const { name, note } = labelText(asset);
  const letter = padLetter(asset);
  const tone = note === 'offline' ? 'red' : 'amber';
  return (
    <Html zIndexRange={[1, 0]} position={pos} center={false} occlude={false} pointerEvents="none">
      <div ref={ref} className="scene-tag-anchor">
        <div
          className={`scene-tag ${tone} name-label`}
          data-name-label={asset.name}
          data-pad-label={letter ?? undefined}
          data-permanent={permanent ? 'true' : undefined}
        >
          <span className="k">{name}</span>
          {note ? <span className="note">{note}</span> : null}
        </div>
      </div>
    </Html>
  );
}

/** The "Labels" admin switch: every well, pad and disposal well name, all the time. */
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
