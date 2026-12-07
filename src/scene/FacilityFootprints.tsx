/**
 * True-scale ground outlines of the CPF-1 fence line and the AG-25 plot from
 * the client GIS files (7 Dec 2026). The facility models above them are drawn
 * about twice real size (world.ts FACILITY_MODEL_SCALE); these thin gold lines
 * show exactly where each plant sits on the ground.
 */
import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { AG25_FOOTPRINT_WORLD, CPF1_FOOTPRINT_WORLD, heightAt, type Vec2 } from './world';

const GOLD = '#ffc247';

function loop(points: readonly Vec2[], lift: number): Array<[number, number, number]> {
  const closed = [...points, points[0]];
  return closed.map(([x, z]) => [x, heightAt(x, z) + lift, z]);
}

export function FacilityFootprints() {
  const outlines = useMemo(() => [loop(CPF1_FOOTPRINT_WORLD, 0.12), loop(AG25_FOOTPRINT_WORLD, 0.12)], []);
  return (
    <group>
      {outlines.map((pts, i) => (
        <Line key={i} points={pts} color={GOLD} lineWidth={1.6} transparent opacity={0.85} toneMapped={false} />
      ))}
    </group>
  );
}
