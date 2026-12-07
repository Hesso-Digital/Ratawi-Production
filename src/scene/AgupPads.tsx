/**
 * The 13 AGUP 2 well pads (C to O) from the client AGUP2_Wellpads_Polygon
 * shapefile, drawn as gold pads: the true-scale pad slab and outline, plus a
 * gold ground ring and beacon so each pad still reads from the whole-field
 * camera (a pad is only about 300 m, roughly one world unit, across).
 *
 * The AGUP online switch drives them: amber and dim while AGUP is ready,
 * pulsing while the valves open (agupIgnite 1), bright gold once online (2).
 */
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { BufferGeometry, Color, Float32BufferAttribute, MeshBasicMaterial, ShapeUtils, Vector2 } from 'three';
import { AGUP_PADS_WORLD, heightAt, type Vec2 } from './world';
import { useSceneClockRef } from './useSceneClock';

const AMBER = new Color('#ff9a2e');
const GOLD = new Color('#ffc247');

function slabGeometry(footprint: readonly Vec2[], lift: number) {
  const pts = footprint.map(([x, z]) => new Vector2(x, z));
  const faces = ShapeUtils.triangulateShape(pts, []);
  const pos: number[] = [];
  for (const [x, z] of footprint) pos.push(x, heightAt(x, z) + lift, z);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setIndex(faces.flat());
  return geo;
}

export function AgupPads() {
  const sceneClock = useSceneClockRef();
  const pads = useMemo(
    () =>
      AGUP_PADS_WORLD.map((p) => {
        const y = heightAt(p.world[0], p.world[1]);
        return {
          name: p.name,
          x: p.world[0],
          z: p.world[1],
          y,
          slab: slabGeometry(p.footprint, 0.06),
          outline: [...p.footprint, p.footprint[0]].map(([x, z]) => [x, heightAt(x, z) + 0.1, z] as [number, number, number]),
        };
      }),
    [],
  );
  const mats = useMemo(
    () => ({
      slab: new MeshBasicMaterial({ color: GOLD.clone(), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
      ring: new MeshBasicMaterial({ color: GOLD.clone(), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
      beacon: new MeshBasicMaterial({ color: GOLD.clone(), toneMapped: false }),
      post: new MeshBasicMaterial({ color: new Color('#b8913a'), toneMapped: false }),
    }),
    [],
  );

  useFrame(() => {
    const { agupIgnite, t } = sceneClock.current;
    const online = agupIgnite >= 2;
    const opening = agupIgnite >= 1 && !online;
    const pulse = opening ? 0.65 + 0.35 * Math.sin(t * 6) : 1;
    const base = online ? GOLD : AMBER;
    const k = (online ? 2.4 : opening ? 1.8 : 0.9) * pulse;
    mats.beacon.color.copy(base).multiplyScalar(k);
    mats.ring.color.copy(base).multiplyScalar(online ? 1.6 : 0.9 * pulse);
    mats.slab.color.copy(base).multiplyScalar(online ? 1.2 : 0.7);
    mats.slab.opacity = online ? 0.75 : 0.5;
  });

  return (
    <group name="agup-pads">
      {pads.map((p) => (
        <group key={p.name}>
          <mesh geometry={p.slab} material={mats.slab} renderOrder={2} />
          <Line points={p.outline} color={GOLD} lineWidth={1.4} toneMapped={false} />
          <mesh position={[p.x, p.y + 0.08, p.z]} rotation={[-Math.PI / 2, 0, 0]} material={mats.ring} renderOrder={2}>
            <ringGeometry args={[1.25, 1.5, 40]} />
          </mesh>
          <mesh position={[p.x, p.y + 0.7, p.z]} material={mats.post}>
            <cylinderGeometry args={[0.06, 0.08, 1.4, 8]} />
          </mesh>
          <mesh position={[p.x, p.y + 1.55, p.z]} material={mats.beacon}>
            <sphereGeometry args={[0.26, 16, 12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
