/**
 * Ground markers for the wells layer that are not wellheads (the pads are gone, 9 Dec 2026):
 * - the AGUP 2 water disposal wells DD01 to DD08, drawn hollow and dashed
 *   because the client marks every one LOCATION UNCONFIRMED. They are hidden
 *   when WELLS_LAYER_CONFIG.showDisposalWells is false (the list is empty).
 */
import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { DISPOSAL_WELLS_WORLD, heightAt } from './world';

const UNCONFIRMED = '#ff9a2e';

function ringPoints(x: number, z: number, r: number, lift: number, n = 48) {
  const out: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    out.push([px, heightAt(px, pz) + lift, pz]);
  }
  return out;
}

export function WellsLayerMarkers() {
  const dd = useMemo(
    () =>
      DISPOSAL_WELLS_WORLD.map((p) => {
        const [x, z] = p.world;
        return { name: p.name, x, z, y: heightAt(x, z), ring: ringPoints(x, z, 0.55, 0.1) };
      }),
    [],
  );
  return (
    <group name="wells-layer-markers">
      {dd.map((p) => (
        <group key={p.name} name={`disposal-${p.name}`}>
          <Line points={p.ring} color={UNCONFIRMED} lineWidth={1.4} dashed dashSize={0.18} gapSize={0.14} toneMapped={false} />
          <mesh position={[p.x, p.y + 0.45, p.z]}>
            <cylinderGeometry args={[0.03, 0.04, 0.9, 6]} />
            <meshBasicMaterial color={UNCONFIRMED} transparent opacity={0.7} toneMapped={false} />
          </mesh>
          <mesh position={[p.x, p.y + 1.0, p.z]}>
            <octahedronGeometry args={[0.18, 0]} />
            <meshBasicMaterial color={UNCONFIRMED} wireframe toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
