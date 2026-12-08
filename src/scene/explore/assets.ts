/**
 * Everything on the hall screen a viewer can click to inspect, plus the named
 * camera viewpoints (keys 1 to 8). Positions come from world.ts, so they always
 * line up with the procedural geometry and the GLB models placed on top of it.
 * Live values are read from the same SceneState the HUD shows.
 */
import {
  AG25_MODEL_SIZE,
  AG25_WORLD,
  AGUP_PADS_WORLD,
  DISPOSAL_WELLS_WORLD,
  AGUP_POINTS,
  AGUP_WELLS,
  CONCESSION_WORLD,
  CPF_FLARE_WORLD,
  CPF_MODEL_SIZE,
  CPF_WORLD,
  EXPORT_LINE_WORLD,
  FACILITY_MODEL_SCALE,
  GAS_LINE_WORLD,
  ONLINE_WELLS,
  SPP_WORLD,
  WORLD_WELLS,
  concessionZoneBounds,
  heightAt,
  pathPoints,
  polygonBounds,
  zonePoints,
  type FieldZone,
  type Vec2,
} from '../world';
import { cameraAt, type CameraState, type SceneState } from '../ceremonyTimeline';
import { GAS_MIN_TO_OPERATE_MMSCFD, TARGET_KBOPD } from '../../data/defaults';
import { WELLS as WELL_CONFIG } from '../../data/ceremonyConfig';
import { DRAWN_WELL_COUNT, ONLINE_WELL_COUNT } from '../../data/field';
import type { KpiId } from '../../data/kpis';
import { frameFrom, wellInspectView } from './wellCamera';

export type V3 = [number, number, number];

export type HitShape =
  | { type: 'box'; size: V3 }
  | { type: 'cylinder'; radius: number; height: number }
  | { type: 'tubes'; paths: V3[][]; radius: number };

export type AssetTone = 'ok' | 'standby' | 'gold' | 'gas' | 'info';

export type AssetRow = { k: string; v: string; unit?: string };

export type InspectAsset = {
  id: string;
  name: string;
  role: string;
  /** Ground-level centre in world units. */
  center: V3;
  /** Rough radius for the highlight ring and camera framing. */
  radius: number;
  hit: HitShape;
  /** How the camera frames this asset when clicked. */
  view: CameraState;
  status: (s: SceneState) => { label: string; tone: AssetTone };
  rows: (s: SceneState) => AssetRow[];
};

const f1 = (n: number) => n.toFixed(1);
const f0 = (n: number) => Math.round(n).toString();

function ground([x, z]: Vec2, lift = 0): V3 {
  return [x, heightAt(x, z) + lift, z];
}

export { frameFrom } from './wellCamera';

const agupOnline = (s: SceneState) => s.wells > WELL_CONFIG.online + 0.5;
const gasOperating = (s: SceneState) => s.gas >= GAS_MIN_TO_OPERATE_MMSCFD;
const perWell = (s: SceneState) => (s.wells > 0 ? s.oil / s.wells : 0);

function wellAsset(w: (typeof WORLD_WELLS)[number]): InspectAsset {
  const center = ground(w.world);
  const isAgup = w.kind === 'agup';
  const offline = w.status === 'offline';
  return {
    id: `well-${w.name}`,
    name: w.name,
    role: isAgup ? 'AGUP Phase 1 well · ESP lift' : offline ? 'Well offline · not producing' : 'Producing well · gathering line to CPF-1',
    center,
    radius: 1.2,
    hit: { type: 'cylinder', radius: 1.1, height: 2.4 },
    view: wellInspectView(center),
    status: (s) => {
      if (offline) return { label: 'Offline', tone: 'standby' };
      if (!isAgup) return { label: 'Online', tone: 'gold' };
      if (s.agupIgnite >= 2 && agupOnline(s)) return { label: 'Online', tone: 'gold' };
      if (s.agupIgnite >= 1) return { label: 'Opening', tone: 'gold' };
      return { label: 'Ready', tone: 'standby' };
    },
    rows: (s) => {
      const flowing = !offline && (!isAgup || (s.agupIgnite >= 2 && agupOnline(s)));
      return [
        { k: 'Average rate per well', v: flowing ? f1(perWell(s)) : '0.0', unit: 'kbopd' },
        { k: 'Field wells online', v: `${ONLINE_WELL_COUNT}`, unit: `of ${DRAWN_WELL_COUNT}` },
        offline ? { k: 'Flows to', v: 'Not flowing' } : { k: 'Flows to', v: 'CPF-1' },
      ];
    },
  };
}

const cpfCenter = ground(CPF_WORLD);
const ag25Center = ground(AG25_WORLD);
const flareCenter = ground(CPF_FLARE_WORLD);

const exportPath = pathPoints([CPF_WORLD, ...EXPORT_LINE_WORLD.slice(1)], 0.25) as V3[];
const exportMid = exportPath[Math.floor(exportPath.length / 2)];
const exportBounds = polygonBounds(EXPORT_LINE_WORLD);
/** The whole 29.8 km line CPF-1 to PS1, seen from the south-west. */
const EXPORT_CAMERA: CameraState = frameFrom(
  ground([(exportBounds.minX + exportBounds.maxX) / 2, (exportBounds.minZ + exportBounds.maxZ) / 2], 0),
  Math.max(60, (exportBounds.maxX - exportBounds.minX) * 1.15),
  38,
  40,
  32,
);
const gasPath = pathPoints(GAS_LINE_WORLD, 0.55) as V3[];
const gatheringPaths = ONLINE_WELLS.map((w) => pathPoints([w.world, w.parentWorld], 0.14) as V3[]);
const agupPaths = [...AGUP_PADS_WORLD, ...AGUP_WELLS].map((w) => pathPoints([w.world, w.parentWorld], 0.14) as V3[]);

function centroid(points: readonly Vec2[]): Vec2 {
  const sx = points.reduce((s, p) => s + p[0], 0);
  const sz = points.reduce((s, p) => s + p[1], 0);
  const n = points.length || 1;
  return [sx / n, sz / n];
}
const agupCentroid = ground(centroid(AGUP_POINTS));
const agupBounds = polygonBounds(AGUP_POINTS.length ? AGUP_POINTS : [CPF_WORLD]);
/**
 * AGUP is a field-wide highlight: the 13 AGUP 2 pads spread about 6 km east
 * to west and 14 km north to south, so frame their bounding box from the west.
 */
const AGUP_HIGHLIGHT_CAMERA: CameraState = frameFrom(
  ground([(agupBounds.minX + agupBounds.maxX) / 2, (agupBounds.minZ + agupBounds.maxZ) / 2]),
  Math.max(60, Math.max(agupBounds.maxX - agupBounds.minX, agupBounds.maxZ - agupBounds.minZ) * 1.9),
  40,
  22,
  30,
);
const sppBounds = polygonBounds(SPP_WORLD);
const sppCenter = ground(centroid(SPP_WORLD));

export const FACILITY_ASSETS: InspectAsset[] = [
  {
    id: 'cpf1',
    name: 'CPF-1',
    role: 'Central processing facility · separation, storage and export',
    center: cpfCenter,
    radius: 8 * FACILITY_MODEL_SCALE,
    hit: { type: 'box', size: [...CPF_MODEL_SIZE] },
    // From the north-west so AG-25 (south of CPF-1) does not stand in front.
    view: frameFrom([cpfCenter[0] + 0.3, cpfCenter[1] + 0.6, cpfCenter[2]], 12, 30, -40),
    status: (s) =>
      s.oil >= TARGET_KBOPD - 1e-6
        ? { label: 'Above 120 AGUP target', tone: 'gold' }
        : s.valves > 0.5
          ? { label: 'Receiving · inlet valves open', tone: 'ok' }
          : { label: 'Receiving', tone: 'ok' },
    rows: (s) => [
      { k: 'Oil in', v: f1(s.oil), unit: 'kbopd' },
      { k: 'Wells online', v: `${ONLINE_WELL_COUNT}`, unit: `of ${DRAWN_WELL_COUNT}` },
      { k: 'Oil export', v: f1(s.exportKbopd), unit: 'kbopd' },
      { k: 'Gas to AG-25', v: f0(s.gas), unit: 'MMscfd' },
      { k: 'Plant efficiency', v: f1(s.efficiency), unit: '%' },
    ],
  },
  {
    id: 'ag25',
    name: 'AG-25',
    role: 'Associated gas plant · compression and dehydration',
    center: ag25Center,
    radius: 6 * FACILITY_MODEL_SCALE,
    hit: { type: 'box', size: [...AG25_MODEL_SIZE] },
    // From the south-west so CPF-1 stands behind AG-25, not in front of it.
    view: frameFrom([ag25Center[0], ag25Center[1] + 0.6, ag25Center[2]], 10, 30, 35),
    status: (s) =>
      gasOperating(s)
        ? { label: 'Operating', tone: 'gas' }
        : s.gas > 0
          ? { label: 'Ramping up', tone: 'gas' }
          : { label: 'Standby', tone: 'standby' },
    rows: (s) => [
      { k: 'Gas in', v: f0(s.gas), unit: 'MMscfd' },
      { k: 'Needs to operate', v: f0(GAS_MIN_TO_OPERATE_MMSCFD), unit: 'MMscfd' },
      { k: 'Source', v: 'CPF-1 associated gas' },
    ],
  },
  {
    id: 'flare',
    name: 'CPF-1 flare',
    role: 'Flare stack · pilot lit, safe relief for CPF-1',
    center: flareCenter,
    radius: 1,
    hit: { type: 'cylinder', radius: 0.6, height: 3.5 },
    view: frameFrom([flareCenter[0], flareCenter[1] + 1.5, flareCenter[2]], 9, 18, 40, 34),
    status: () => ({ label: 'Pilot lit', tone: 'ok' }),
    rows: (s) => [
      { k: 'Gas routed to AG-25', v: f0(s.gas), unit: 'MMscfd' },
      { k: 'Status', v: gasOperating(s) ? 'Minimal flaring' : 'Standby flaring' },
    ],
  },
  {
    id: 'gas-line',
    name: 'Gas line to AG-25',
    role: 'Associated gas pipeline · CPF-1 to AG-25',
    center: gasPath[Math.floor(gasPath.length / 2)],
    radius: 3,
    hit: { type: 'tubes', paths: [gasPath], radius: 0.7 },
    view: frameFrom(gasPath[Math.floor(gasPath.length / 2)], 16, 40, 30),
    status: (s) => (s.gasFlow > 0.05 ? { label: 'Flowing', tone: 'gas' } : { label: 'Standby', tone: 'standby' }),
    rows: (s) => [
      { k: 'Gas flow', v: f0(s.gas), unit: 'MMscfd' },
      { k: 'AG-25 needs', v: f0(GAS_MIN_TO_OPERATE_MMSCFD), unit: 'MMscfd' },
    ],
  },
  {
    id: 'export-line',
    name: 'Export line',
    role: 'Crude export pipeline · CPF-1 to the export tie-in',
    center: exportMid,
    radius: 40,
    hit: { type: 'tubes', paths: [exportPath], radius: 0.8 },
    view: EXPORT_CAMERA,
    status: () => ({ label: 'Exporting · metered', tone: 'ok' }),
    rows: (s) => [
      { k: 'Oil export', v: f1(s.exportKbopd), unit: 'kbopd' },
      { k: 'BSW', v: s.bsw.toFixed(2), unit: '%' },
      { k: 'Salt content', v: f0(s.salt), unit: 'mg/l' },
    ],
  },
  {
    id: 'gathering',
    name: 'Gathering network',
    role: 'Oil flowlines from the producing wells to CPF-1',
    center: cpfCenter,
    radius: 30,
    hit: { type: 'tubes', paths: gatheringPaths, radius: 0.45 },
    view: cameraAt(0),
    status: (s) => ({ label: s.oilFlow > 0.5 ? 'Full flow' : 'Flowing', tone: 'ok' }),
    rows: (s) => [
      { k: 'Producing wells', v: f0(WELL_CONFIG.online) },
      { k: 'Oil to CPF-1', v: f1(s.oil), unit: 'kbopd' },
    ],
  },
  {
    id: 'agup-lines',
    name: 'AGUP flowlines',
    role: 'New flowlines from the 13 AGUP 2 pads (C to O) to CPF-1',
    center: agupCentroid,
    radius: 22,
    hit: { type: 'tubes', paths: agupPaths, radius: 0.45 },
    view: AGUP_HIGHLIGHT_CAMERA,
    status: (s) =>
      s.agupFlow > 0.95 ? { label: 'Flowing', tone: 'gold' } : s.agupFlow > 0 ? { label: 'Filling', tone: 'gold' } : { label: 'Ready', tone: 'standby' },
    rows: (s) => [
      { k: 'AGUP wells online', v: f0(Math.max(0, s.wells - WELL_CONFIG.online)), unit: 'of 7' },
      { k: 'Flow progress', v: f0(s.agupFlow * 100), unit: '%' },
    ],
  },
  {
    id: 'spp',
    name: 'SPP',
    role: 'Solar power project · field power supply',
    center: sppCenter,
    radius: Math.max(sppBounds.maxX - sppBounds.minX, sppBounds.maxZ - sppBounds.minZ) / 2,
    hit: { type: 'box', size: [sppBounds.maxX - sppBounds.minX, 1.2, sppBounds.maxZ - sppBounds.minZ] },
    view: frameFrom(sppCenter, Math.max(70, Math.max(sppBounds.maxX - sppBounds.minX, sppBounds.maxZ - sppBounds.minZ) * 3), 48, 15, 32),
    status: () => ({ label: 'In service', tone: 'info' }),
    rows: () => [{ k: 'Footprint', v: 'North-east of CPF-1' }],
  },
];

export const WELL_ASSETS: InspectAsset[] = WORLD_WELLS.map(wellAsset);

function padAsset(p: (typeof AGUP_PADS_WORLD)[number]): InspectAsset {
  const center = ground(p.world);
  return {
    id: padAssetId(p.name),
    name: p.name,
    role: `AGUP ${p.phase === '2A' ? '2A' : '2B'} well pad · flowline to CPF-1`,
    center,
    radius: 1.4,
    hit: { type: 'cylinder', radius: 1.4, height: 2 },
    view: frameFrom([center[0], center[1] + 0.4, center[2]], 12, 34, 30),
    status: (s) =>
      s.agupIgnite >= 2 ? { label: 'Online', tone: 'gold' } : s.agupIgnite >= 1 ? { label: 'Opening', tone: 'gold' } : { label: 'Ready', tone: 'standby' },
    rows: (s) => [
      { k: 'Phase', v: `AGUP ${p.phase}` },
      { k: 'Flow to CPF-1', v: s.agupIgnite >= 2 ? 'Flowing' : 'Ready' },
    ],
  };
}

export function padAssetId(name: string): string {
  return `pad-${name.replace(/^Pad\s+/i, '')}`;
}

export const PAD_ASSETS: InspectAsset[] = AGUP_PADS_WORLD.map(padAsset);

function disposalAsset(p: (typeof DISPOSAL_WELLS_WORLD)[number]): InspectAsset {
  const center = ground(p.world);
  return {
    id: `dd-${p.name}`,
    name: p.name,
    role: 'AGUP 2 water disposal well · location unconfirmed',
    center,
    radius: 0.8,
    hit: { type: 'cylinder', radius: 0.8, height: 1.4 },
    view: frameFrom([center[0], center[1] + 0.3, center[2]], 10, 34, 30),
    status: () => ({ label: 'Unconfirmed', tone: 'standby' }),
    rows: () => [
      { k: 'Location', v: 'Unconfirmed (client GIS)' },
      { k: 'Service', v: 'Produced water disposal' },
    ],
  };
}

/** UNCONFIRMED DD01 to DD08; empty when showDisposalWells is off. */
export const DISPOSAL_ASSETS: InspectAsset[] = DISPOSAL_WELLS_WORLD.map(disposalAsset);

export const ALL_ASSETS: InspectAsset[] = [...FACILITY_ASSETS, ...WELL_ASSETS, ...PAD_ASSETS, ...DISPOSAL_ASSETS];

const BY_ID = new Map(ALL_ASSETS.map((a) => [a.id, a]));
export function assetById(id: string | null | undefined): InspectAsset | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/**
 * North / South jumps frame everything in that half of the field (split at
 * CPF-1's northing): its wells and AGUP pads. With no wells on the
 * field-outline release they frame the pads; a half with nothing in it falls
 * back to that half of the concession.
 */
function zoneCamera(zone: FieldZone, azDeg: number): CameraState {
  const pts = zonePoints(zone);
  const b = pts.length ? polygonBounds(pts) : concessionZoneBounds(zone);
  const c = ground([(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2]);
  const extent = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  return frameFrom([c[0], c[1] + 1, c[2]], Math.max(48, extent * 2.2), 42, azDeg, 32);
}

/** Labels follow what the jump frames: wells once the wells layer is on, otherwise the field half. */
export const NORTH_LABEL = WORLD_WELLS.length ? 'North wells' : 'North field';
export const SOUTH_LABEL = WORLD_WELLS.length ? 'South wells' : 'South field';
export const AGUP_LABEL = 'AGUP pads';

const concessionBounds = polygonBounds(CONCESSION_WORLD);

/**
 * Wide aerial used for Whole field, from the west like before. The target is
 * the real concession's bounding-box centre nudged toward the camera so the
 * 31 km outline fills the frame without clipping its north or south ends.
 */
const WHOLE_FIELD_TARGET: V3 = [
  (concessionBounds.minX + concessionBounds.maxX) / 2 - 4,
  0,
  (concessionBounds.minZ + concessionBounds.maxZ) / 2 - 2,
];
const WHOLE_FIELD_CAMERA: CameraState = {
  position: [WHOLE_FIELD_TARGET[0] - 121, 101, WHOLE_FIELD_TARGET[2] + 50],
  target: WHOLE_FIELD_TARGET,
  fov: 30,
};


export type ViewPreset = {
  id: string;
  key: string;
  label: string;
  camera: CameraState;
  /** Fly duration in seconds; Whole field and AGUP stay at the long end of 1.4–1.6. */
  flySeconds: number;
};

export const VIEW_PRESETS: ViewPreset[] = [
  { id: 'aerial', key: '1', label: 'Whole field', camera: WHOLE_FIELD_CAMERA, flySeconds: 1.6 },
  { id: 'cpf1', key: '2', label: 'CPF-1', camera: FACILITY_ASSETS[0].view, flySeconds: 1.5 },
  { id: 'ag25', key: '3', label: 'AG-25', camera: FACILITY_ASSETS[1].view, flySeconds: 1.5 },
  { id: 'agup', key: '4', label: AGUP_LABEL, camera: AGUP_HIGHLIGHT_CAMERA, flySeconds: 1.6 },
  { id: 'export', key: '5', label: 'Export', camera: EXPORT_CAMERA, flySeconds: 1.5 },
  { id: 'spp', key: '6', label: 'SPP', camera: FACILITY_ASSETS.find((a) => a.id === 'spp')!.view, flySeconds: 1.5 },
  { id: 'north', key: '7', label: NORTH_LABEL, camera: zoneCamera('north', 10), flySeconds: 1.5 },
  { id: 'south', key: '8', label: SOUTH_LABEL, camera: zoneCamera('south', 30), flySeconds: 1.5 },
];

export function presetById(id: string): ViewPreset | undefined {
  return VIEW_PRESETS.find((p) => p.id === id);
}

/** KPIs related to an asset, so selecting it in 3D highlights their tiles and charts. */
export function relatedKpis(id: string | null | undefined): KpiId[] {
  if (!id) return [];
  if (id === 'cpf1') return ['oil', 'export', 'efficiency'];
  if (id === 'ag25' || id === 'gas-line' || id === 'flare') return ['gas'];
  if (id === 'export-line') return ['export', 'bsw', 'salt'];
  if (id === 'gathering') return ['oil', 'wells'];
  if (id === 'agup-lines') return ['wells', 'oil'];
  if (id === 'spp') return [];
  if (id.startsWith('well-') || id.startsWith('pad-')) return ['wells', 'oil'];
  return [];
}

/** Letter of an AGUP 2 pad asset ("Pad H" -> "H"), or null for any other asset. */
export function padLetter(asset: InspectAsset | undefined): string | null {
  if (!asset || !asset.id.startsWith('pad-')) return null;
  return asset.name.replace(/^Pad\s+/i, '');
}
