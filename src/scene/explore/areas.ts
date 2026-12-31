/**
 * Area-focus helpers: fly durations, flow-line dimming, and numbered marker
 * placements. Well beacon / beam visuals in Wells.tsx are deliberately left
 * alone; only gathering, gas and export tubes dim when an area is in focus.
 */
import {
  AG25_MODEL_WORLD,
  AGUP_POINTS,
  CONCESSION_WORLD,
  CPF_MODEL_WORLD,
  EXPORT_LINE_WORLD,
  EXPORT_ROUTE_WORLD,
  SPP_WORLD,
  concessionZoneBounds,
  heightAt,
  zonePoints,
  type FieldZone,
  type Vec2,
} from '../world';
import { AGUP_LABEL, NORTH_LABEL, SOUTH_LABEL, presetById } from './assets';

const DIM = 0.3;

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function flySecondsFor(kind: 'preset' | 'asset', id?: string): { duration: number; arc: boolean } {
  if (prefersReducedMotion()) return { duration: 0.3, arc: false };
  if (kind === 'preset') {
    const preset = id ? presetById(id) : undefined;
    return { duration: preset?.flySeconds ?? 1.5, arc: true };
  }
  return { duration: 1.5, arc: true };
}

/**
 * Brightness for a flow tube or its particles when an area is in focus.
 * `zone` is the North / South half (split at CPF-1's northing) a gathering or
 * AGUP line starts in, undefined for gas / export.
 */
export function focusGain(areaId: string | null | undefined, kind: 'oil' | 'agup' | 'gas' | 'export', zone?: FieldZone): number {
  if (!areaId || areaId === 'aerial') return 1;
  if (areaId === 'agup') return kind === 'agup' ? 1 : DIM;
  if (areaId === 'export') return kind === 'export' ? 1 : DIM;
  if (areaId === 'ag25') return kind === 'gas' ? 1 : DIM;
  if (areaId === 'cpf1') return kind === 'gas' ? DIM : 0.85;
  if (areaId === 'spp') return DIM;
  if (areaId === 'north') return zone === 'north' ? 1 : DIM;
  if (areaId === 'south') return zone === 'south' ? 1 : DIM;
  return 1;
}

function ground(x: number, z: number, lift: number): [number, number, number] {
  return [x, heightAt(x, z) + lift, z];
}

function centroid(points: readonly Vec2[]): Vec2 {
  const sx = points.reduce((s, p) => s + p[0], 0);
  const sz = points.reduce((s, p) => s + p[1], 0);
  const n = points.length || 1;
  return [sx / n, sz / n];
}

function concessionCentroid(): Vec2 {
  return centroid(CONCESSION_WORLD);
}

/** Centre of a zone: its wells, or the middle of that half of the concession when it has none. */
function zoneCentroid(zone: FieldZone): Vec2 {
  const pts = zonePoints(zone);
  if (pts.length) return centroid(pts);
  const b = concessionZoneBounds(zone);
  return [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
}

const agupCentroid = centroid(AGUP_POINTS);
const sppCentroid = centroid(SPP_WORLD);
const northCentroid = zoneCentroid('north');
const southCentroid = zoneCentroid('south');
const exportMid = EXPORT_LINE_WORLD[Math.floor(EXPORT_LINE_WORLD.length / 2)];
const field = concessionCentroid();

export type AreaMarker = {
  id: string;
  key: string;
  label: string;
  position: [number, number, number];
};

/**
 * Zirku-style numbered markers. Lifted above the ground / facility meshes so
 * they stay readable from the whole-field camera. Hidden in show mode by the
 * component that mounts them.
 */
export const AREA_MARKERS: AreaMarker[] = [
  { id: 'aerial', key: '1', label: 'Whole field', position: ground(field[0], field[1] - 8, 14) },
  { id: 'cpf1', key: '2', label: 'CPF-1', position: ground(CPF_MODEL_WORLD[0] - 1, CPF_MODEL_WORLD[1] - 5, 7) },
  { id: 'ag25', key: '3', label: 'AG-25', position: ground(AG25_MODEL_WORLD[0] - 4, AG25_MODEL_WORLD[1] + 1, 5) },
  { id: 'agup', key: '4', label: AGUP_LABEL, position: ground(agupCentroid[0] + 4, agupCentroid[1], 12) },
  { id: 'export', key: '5', label: 'Export', position: ground(exportMid[0], exportMid[1], 8) },
  { id: 'spp', key: '6', label: 'SPP', position: ground(sppCentroid[0], sppCentroid[1], 8) },
  { id: 'north', key: '7', label: NORTH_LABEL, position: ground(northCentroid[0], northCentroid[1], 9) },
  { id: 'south', key: '8', label: SOUTH_LABEL, position: ground(southCentroid[0], southCentroid[1], 9) },
];

export type AreaFootprint =
  | { kind: 'polygon'; id: string; points: Vec2[]; y: number }
  | { kind: 'ellipse'; id: string; cx: number; cz: number; rx: number; rz: number; y: number }
  | { kind: 'path'; id: string; points: Vec2[]; width: number; y: number };

function averageY(points: readonly Vec2[], lift = 0.35): number {
  if (!points.length) return lift;
  const sum = points.reduce((s, p) => s + heightAt(p[0], p[1]), 0);
  return sum / points.length + lift;
}

function ellipseAround(id: string, points: readonly Vec2[], pad: number): AreaFootprint {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  return {
    kind: 'ellipse',
    id,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    rx: Math.max((maxX - minX) / 2 + pad, pad),
    rz: Math.max((maxZ - minZ) / 2 + pad, pad),
    y: averageY(points),
  };
}

function zoneFootprint(zone: FieldZone): AreaFootprint {
  const pts = zonePoints(zone);
  if (pts.length) return ellipseAround(zone, pts, 6);
  const b = concessionZoneBounds(zone);
  const corners: Vec2[] = [
    [b.minX, b.minZ],
    [b.maxX, b.maxZ],
  ];
  return ellipseAround(zone, corners, 2);
}

/** Ground footprint used to lift / outline the active area on the 3D field. */
export function areaFootprint(areaId: string | null | undefined): AreaFootprint | null {
  if (!areaId) return null;
  if (areaId === 'aerial') {
    return { kind: 'polygon', id: areaId, points: CONCESSION_WORLD, y: averageY(CONCESSION_WORLD, 0.25) };
  }
  if (areaId === 'spp') {
    return { kind: 'polygon', id: areaId, points: SPP_WORLD, y: averageY(SPP_WORLD) };
  }
  if (areaId === 'cpf1') {
    const [x, z] = CPF_MODEL_WORLD;
    return { kind: 'ellipse', id: areaId, cx: x, cz: z, rx: 9, rz: 8, y: heightAt(x, z) + 0.4 };
  }
  if (areaId === 'ag25') {
    const [x, z] = AG25_MODEL_WORLD;
    return { kind: 'ellipse', id: areaId, cx: x, cz: z, rx: 7, rz: 7, y: heightAt(x, z) + 0.4 };
  }
  if (areaId === 'agup') {
    return ellipseAround('agup', AGUP_POINTS, 6);
  }
  if (areaId === 'export') {
    return { kind: 'path', id: areaId, points: EXPORT_ROUTE_WORLD, width: 6, y: averageY(EXPORT_ROUTE_WORLD) };
  }
  if (areaId === 'north') {
    return zoneFootprint('north');
  }
  if (areaId === 'south') {
    return zoneFootprint('south');
  }
  return null;
}
