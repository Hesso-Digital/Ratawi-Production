/**
 * GLB versions of the field assets, placed exactly where the procedural ones
 * stand (origin at base centre, scale 1, see public/models/README.md), with the
 * procedural components only when a GLB is not shipped. Timeline-driven parts
 * (inlet valves, gas lights, flames, well beacons) keep reacting to the cues.
 */
import { useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Color, InstancedMesh, Matrix4, Mesh, Object3D, type Material, type PointLight } from 'three';
import { AG25_WORLD, CPF_WORLD, EXPORT_LINE_WORLD, FACILITY_MODEL_SCALE, WORLD_WELLS, heightAt } from '../world';
import { useSceneClockRef } from '../useSceneClock';
import { dayBlend } from '../../state/sceneSettings';
import { hdr } from '../shaders/materials';
import { CPF1 } from '../facilities/CPF1';
import { AG25 } from '../facilities/AG25';
import { AgupPads } from '../AgupPads';
import { WellsLayerMarkers } from '../WellsLayerMarkers';
import { Wells } from '../Wells';
import type { QualityProfile } from '../quality';
import { ModelBoundary } from './ModelBoundary';
import { cloneForScene, emissiveUnder, hasFieldModel, nodeNamed, preloadFieldModels, useFieldGLTF, type FieldModelName } from './glbLoader';

preloadFieldModels(['cpf1', 'ag25', 'wellhead', 'wellhead_agup', 'export_marker']);

/** Warm sodium plant lighting (v3 SodiumLights lamp heads + one real light per plant). */
const SODIUM = '#ffae52';

/** Lamp heads glow at night and fall back to a faint warm tint by day. */
function driveSodium(mats: Array<{ color: Color; userData: Record<string, unknown> }>, t: number) {
  const day = dayBlend.value;
  for (const m of mats) {
    const base = m.userData.base as Color | undefined;
    if (!base) continue;
    m.color.copy(base).multiplyScalar((1.15 + 0.04 * Math.sin(t * 1.3)) * (1 - 0.85 * day));
  }
}

const VALVE_CLOSED = new Color('#ff5a3c');
const VALVE_OPEN = new Color('#3dffb0');

function Slot({ name, fallback, children }: { name: FieldModelName; fallback: ReactNode; children: ReactNode }) {
  if (!hasFieldModel(name)) return <>{fallback}</>;
  // Never flash the procedural stand-ins while a GLB is in flight — the hall
  // boot cover hides the empty slot, and the finished model fades in with it.
  return (
    <ModelBoundary fallback={null}>
      <Suspense fallback={null}>{children}</Suspense>
    </ModelBoundary>
  );
}

/** Records which GLBs actually rendered (read by the release checks as window.__ratawiModels). */
function useMarkLoaded(name: FieldModelName) {
  useEffect(() => {
    const w = window as unknown as { __ratawiModels?: string[] };
    w.__ratawiModels = [...new Set([...(w.__ratawiModels ?? []), name])];
  }, [name]);
}

function flicker(node: Object3D | undefined, t: number, k: number, seed: number) {
  if (!node) return;
  node.visible = k > 0.02;
  const s = Math.max(0.0001, k) * (0.92 + 0.08 * Math.sin(t * 17 + seed) + 0.05 * Math.sin(t * 29 + seed * 2));
  node.scale.set(1, s, 1);
}

function CPF1Glb({ shadows }: { shadows: boolean }) {
  const gltf = useFieldGLTF('cpf1');
  useMarkLoaded('cpf1');
  const sceneClock = useSceneClockRef();
  const [cx, cz] = CPF_WORLD;
  const y = heightAt(cx, cz) + 0.02;
  const { root, valves, flames, sodium } = useMemo(() => {
    const root = cloneForScene(gltf.scene, { shadows });
    const valves = [1, 2, 3].map((i) => emissiveUnder(root, `InletValve_${i}`));
    const flames = [nodeNamed(root, 'Flame_Core'), nodeNamed(root, 'Flame_Tip')];
    const sodium = emissiveUnder(root, 'SodiumLights');
    return { root, valves, flames, sodium };
  }, [gltf, shadows]);
  const lightRef = useRef<PointLight>(null);

  useFrame(() => {
    const { valves: v, t } = sceneClock.current;
    valves.forEach((mats, i) => {
      const local = Math.min(1, Math.max(0, v * 1.6 - i * 0.3));
      const k = 1.6 + 2.4 * local + (v > 0 && v < 1 ? 0.8 * Math.sin(t * 12 + i) : 0);
      const c = hdr(VALVE_CLOSED.clone().lerp(VALVE_OPEN, local), k);
      for (const m of mats) m.color.copy(c);
    });
    flames.forEach((n, i) => flicker(n, t, 1, i));
    driveSodium(sodium, t);
    if (lightRef.current) lightRef.current.intensity = 14 * (1 - dayBlend.value);
  });

  return (
    <group position={[cx, y, cz]} scale={FACILITY_MODEL_SCALE}>
      <primitive object={root} />
      <pointLight ref={lightRef} color={SODIUM} intensity={14} distance={18} decay={1.4} position={[-1.5, 3.2, 0.5]} />
    </group>
  );
}

function AG25Glb({ shadows }: { shadows: boolean }) {
  const gltf = useFieldGLTF('ag25');
  useMarkLoaded('ag25');
  const sceneClock = useSceneClockRef();
  const [ax, az] = AG25_WORLD;
  const y = heightAt(ax, az) + 0.02;
  const { root, lights, flames, sodium } = useMemo(() => {
    const root = cloneForScene(gltf.scene, { shadows });
    const lights = [...emissiveUnder(root, 'GasLights'), ...emissiveUnder(root, 'MastLights')];
    const flames = [nodeNamed(root, 'Flame_Core'), nodeNamed(root, 'Flame_Tip')];
    const sodium = emissiveUnder(root, 'SodiumLights');
    return { root, lights, flames, sodium };
  }, [gltf, shadows]);
  const lightRef = useRef<PointLight>(null);

  useFrame(() => {
    const { gasFlow, t } = sceneClock.current;
    const live = Math.min(1, Math.max(0, gasFlow * 1.2));
    for (const m of lights) m.color.copy(m.userData.base as Color).multiplyScalar(0.25 + 1.4 * live);
    const flameK = Math.max(0, gasFlow * 1.2 - 0.5) * 2;
    flames.forEach((n, i) => flicker(n, t, Math.min(1, flameK), i + 3));
    driveSodium(sodium, t);
    if (lightRef.current) lightRef.current.intensity = 9 * (1 - dayBlend.value);
  });

  return (
    <group position={[ax, y, az]} scale={FACILITY_MODEL_SCALE}>
      <primitive object={root} />
      <pointLight ref={lightRef} color={SODIUM} intensity={9} distance={13} decay={1.4} position={[0, 2.8, 0]} />
    </group>
  );
}

/** Nodes the procedural instanced beacons/rings already animate per cue. */
const WELL_SKIP = /^(Beacon|StatusRing)/i;

function useInstancedParts(root: Object3D, count: number) {
  return useMemo(() => {
    root.updateMatrixWorld(true);
    const parts: Array<{ mesh: InstancedMesh; local: Matrix4 }> = [];
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      let skip = false;
      for (let p: Object3D | null = mesh; p && p !== root; p = p.parent) if (WELL_SKIP.test(p.name)) skip = true;
      if (skip) return;
      const im = new InstancedMesh(mesh.geometry, mesh.material as Material, count);
      im.castShadow = mesh.castShadow;
      im.receiveShadow = mesh.receiveShadow;
      im.raycast = () => {};
      parts.push({ mesh: im, local: mesh.matrixWorld.clone() });
    });
    return parts;
  }, [root, count]);
}

/** Gold for the existing RT / F wells, matching the pads. */
const WELL_GOLD = new Color('#ffc247');
/** Offline wells: the valve light is a dim grey, not gold. */
const WELL_OFFLINE = new Color('#6b7178');

function WellSet({ name, wells, shadows, tint = WELL_GOLD }: { name: 'wellhead' | 'wellhead_agup'; wells: typeof WORLD_WELLS; shadows: boolean; tint?: Color }) {
  const gltf = useFieldGLTF(name);
  useMarkLoaded(name);
  const root = useMemo(() => {
    const r = cloneForScene(gltf.scene, { shadows });
    if (name === 'wellhead') {
      // Existing RT / F wells are gold (8 Dec 2026): recolour the GLB's cyan beacon and valve light.
      for (const node of ['Beacon', 'ValveLight']) {
        for (const m of emissiveUnder(r, node)) {
          const base = (m.userData.base as Color | undefined) ?? m.color;
          const strength = Math.max(base.r, base.g, base.b) || 1;
          m.color.copy(tint).multiplyScalar(strength);
          m.userData.base = m.color.clone();
        }
      }
    }
    return r;
  }, [gltf, shadows, name, tint]);
  const parts = useInstancedParts(root, wells.length);
  const group = useRef<Object3D>(null);

  useEffect(() => {
    const place = new Object3D();
    const m = new Matrix4();
    wells.forEach((w, i) => {
      place.position.set(w.world[0], heightAt(w.world[0], w.world[1]), w.world[1]);
      // Face the flowline stub towards the well's parent / CPF-1.
      place.rotation.set(0, Math.atan2(-(w.parentWorld[1] - w.world[1]), w.parentWorld[0] - w.world[0]), 0);
      place.updateMatrix();
      for (const p of parts) {
        m.multiplyMatrices(place.matrix, p.local);
        p.mesh.setMatrixAt(i, m);
      }
    });
    for (const p of parts) {
      p.mesh.instanceMatrix.needsUpdate = true;
      p.mesh.computeBoundingSphere();
    }
  }, [parts, wells]);

  return (
    <group ref={group}>
      {parts.map((p, i) => (
        <primitive key={i} object={p.mesh} />
      ))}
    </group>
  );
}

const ONLINE = WORLD_WELLS.filter((w) => w.kind === 'online' && w.status === 'online');
const OFFLINE = WORLD_WELLS.filter((w) => w.status === 'offline');
const AGUP = WORLD_WELLS.filter((w) => w.kind === 'agup');

function WellsGlb({ quality }: { quality: QualityProfile }) {
  return (
    <>
      <WellSet name="wellhead" wells={ONLINE} shadows={quality.shadows} />
      {OFFLINE.length ? <WellSet name="wellhead" wells={OFFLINE} shadows={quality.shadows} tint={WELL_OFFLINE} /> : null}
      <WellSet name="wellhead_agup" wells={AGUP} shadows={quality.shadows} />
      <Wells quality={quality} hideStatic mastAligned />
    </>
  );
}

function ExportMarkersGlb({ shadows }: { shadows: boolean }) {
  const gltf = useFieldGLTF('export_marker');
  useMarkLoaded('export_marker');
  const roots = useMemo(
    () => EXPORT_LINE_WORLD.slice(1).map(() => cloneForScene(gltf.scene, { shadows })),
    [gltf, shadows],
  );
  return (
    <>
      {EXPORT_LINE_WORLD.slice(1).map(([x, z], i) => (
        <group key={i} position={[x, heightAt(x, z), z + 0.9]} scale={1.4}>
          <primitive object={roots[i]} />
        </group>
      ))}
    </>
  );
}

export function FieldFacilities({ quality }: { quality: QualityProfile }) {
  return (
    <>
      <Slot name="cpf1" fallback={<CPF1 />}>
        <CPF1Glb shadows={quality.shadows} />
      </Slot>
      <Slot name="ag25" fallback={<AG25 />}>
        <AG25Glb shadows={quality.shadows} />
      </Slot>
      {/* The detailed wellheads add ~280k triangles across 32 wells; the low profile
          (?quality=low, laptops) keeps the light procedural wells. */}
      {WORLD_WELLS.length === 0 ? null : quality.id === 'low' ? (
        <Wells quality={quality} />
      ) : (
        <Slot name="wellhead" fallback={<Wells quality={quality} />}>
          {hasFieldModel('wellhead_agup') ? <WellsGlb quality={quality} /> : <Wells quality={quality} />}
        </Slot>
      )}
      <AgupPads />
      <WellsLayerMarkers />
      <Slot name="export_marker" fallback={null}>
        <ExportMarkersGlb shadows={quality.shadows} />
      </Slot>
    </>
  );
}
