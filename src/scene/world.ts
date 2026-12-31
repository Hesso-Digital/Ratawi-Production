/**
 * Converts src/data/field.ts grid coordinates (the real traced concession) into
 * three.js world units: x = east, z = south, y = up. Also ports the terrain
 * height function from the approved design-3d prototype (design-3d/src/scene.js
 * heightAt), recalibrated to this field's extent.
 *
 * The concession, CPF-1, AG-25, SPP and export line are the client GIS
 * shapefiles (7 Dec 2026), baked into data/fieldGeo.ts at true scale.
 */
import {
  AG25,
  AG25_FOOTPRINT,
  CONCESSION,
  CPF1_FOOTPRINT,
  CPF,
  DISPOSAL_WELLS,
  EXPORT_LINE,
  parentOf,
  SPP,
  WELLS,
  type Grid,
  type Well,
} from '../data/field';
import { demGreen, demHeightM, demWet } from './terrain/dem';
import { DEM_CPF_M } from './terrain/demData';

/**
 * 1 grid unit = 3.9 world units. With METRES_PER_WORLD_UNIT (290.9 m) that is
 * 1134.51 m per grid unit, the true scale the 7 Dec GIS geometry is baked at,
 * so the 31 km concession is about 106 world units north to south.
 */
export const WORLD_SCALE = 3.9;

export type Vec2 = readonly [number, number];

export function toWorld([gx, gy]: Grid): Vec2 {
  return [(gx - CPF[0]) * WORLD_SCALE, (gy - CPF[1]) * WORLD_SCALE];
}

export function toWorldList(points: readonly Grid[]): Vec2[] {
  return points.map(toWorld);
}

export const CPF_WORLD = toWorld(CPF);
export const AG25_WORLD = toWorld(AG25);
export const CONCESSION_WORLD = toWorldList(CONCESSION);
export const SPP_WORLD = toWorldList(SPP);
export const EXPORT_LINE_WORLD = toWorldList(EXPORT_LINE);
/** True-scale CPF-1 fence line and AG-25 plot (7 Dec GIS files). */
export const CPF1_FOOTPRINT_WORLD = toWorldList(CPF1_FOOTPRINT);
export const AG25_FOOTPRINT_WORLD = toWorldList(AG25_FOOTPRINT);

/**
 * The facility models are drawn far larger than life so each plant reads as a
 * large industrial site next to the wellheads: at 0.5 the CPF-1 pad is about
 * 7 x 5.5 world units and the AG-25 pad 5 x 3.8, against about 1 unit for a
 * wellhead (WELL_MODEL_SCALE).
 */
export const FACILITY_MODEL_SCALE = 0.5;
export const WELL_MODEL_SCALE = 0.75;

/**
 * Where the plant models stand. At this size they cannot be centred on the
 * surveyed centroids without covering wells (RT-30 at CPF-1, RT-36 at AG-25),
 * so each model is shifted into the nearest open ground. CPF_WORLD / AG25_WORLD
 * stay the GIS positions.
 */
export const CPF_MODEL_WORLD: Vec2 = [CPF_WORLD[0] + 1.1, CPF_WORLD[1] - 0.6];
export const AG25_MODEL_WORLD: Vec2 = [AG25_WORLD[0] - 2.8, AG25_WORLD[1] + 0.25];

/** Axis-aligned ground rectangle: centre and half extents. */
export type Rect = { cx: number; cz: number; hx: number; hz: number };

function padRect([cx, cz]: Vec2, width: number, depth: number): Rect {
  return { cx, cz, hx: (width * FACILITY_MODEL_SCALE) / 2, hz: (depth * FACILITY_MODEL_SCALE) / 2 };
}

/** Concrete pads of the two GLBs (model space 14 x 10.9 and 10 x 7.6). */
export const CPF_PLOT_RECT = padRect(CPF_MODEL_WORLD, 14, 10.9);
export const AG25_PLOT_RECT = padRect(AG25_MODEL_WORLD, 10, 7.6);

/** Model extents (x, height, z) in world units: the pad and the tallest item. Used for hit boxes and camera occluders. */
export const CPF_MODEL_SIZE: readonly [number, number, number] = [CPF_PLOT_RECT.hx * 2, 7.3 * FACILITY_MODEL_SCALE, CPF_PLOT_RECT.hz * 2];
export const AG25_MODEL_SIZE: readonly [number, number, number] = [AG25_PLOT_RECT.hx * 2, 5.4 * FACILITY_MODEL_SCALE, AG25_PLOT_RECT.hz * 2];

/** CPF-1 flare stack, south-west corner of the CPF-1 model (model space -6.4, 4.6). */
export const CPF_FLARE_WORLD: Vec2 = [
  CPF_MODEL_WORLD[0] - 6.4 * FACILITY_MODEL_SCALE,
  CPF_MODEL_WORLD[1] + 4.6 * FACILITY_MODEL_SCALE,
];

/** How far a pipe runs in under the pad edge, so there is never a visible gap. */
const PAD_OVERLAP = 0.12;
/** Straight run in front of a pad edge, so pipes enter it squarely. */
const PAD_APPROACH = 0.45;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Ground route from a point outside `pad` to the nearest facing pad edge, entering at right angles. */
export function routeToPlot(from: Vec2, pad: Rect): Vec2[] {
  const dx = from[0] - pad.cx;
  const dz = from[1] - pad.cz;
  const alongX = Math.abs(dx) - pad.hx > Math.abs(dz) - pad.hz;
  const corner = 0.35;
  if (alongX) {
    const side = Math.sign(dx);
    const z = clamp(from[1], pad.cz - pad.hz + corner, pad.cz + pad.hz - corner);
    const port: Vec2 = [pad.cx + side * (pad.hx - PAD_OVERLAP), z];
    return z === from[1] ? [from, port] : [from, [pad.cx + side * (pad.hx + PAD_APPROACH), z], port];
  }
  const side = Math.sign(dz);
  const x = clamp(from[0], pad.cx - pad.hx + corner, pad.cx + pad.hx - corner);
  const port: Vec2 = [x, pad.cz + side * (pad.hz - PAD_OVERLAP)];
  return x === from[0] ? [from, port] : [from, [x, pad.cz + side * (pad.hz + PAD_APPROACH)], port];
}

/**
 * Gas line CPF-1 to AG-25: out of the south edge of CPF-1, west along the open
 * strip between the two pads, then down into the AG-25 north pipe rack
 * (model space x = -1.5).
 */
export const GAS_LINE_WORLD: Vec2[] = (() => {
  const out = CPF_PLOT_RECT.cz + CPF_PLOT_RECT.hz;
  const into = AG25_PLOT_RECT.cz - AG25_PLOT_RECT.hz;
  const xOut = CPF_PLOT_RECT.cx - CPF_PLOT_RECT.hx + 0.5;
  const xIn = AG25_PLOT_RECT.cx - 1.5 * FACILITY_MODEL_SCALE;
  const mid = (out + into) / 2;
  return [
    [xOut, out - PAD_OVERLAP],
    [xOut, mid],
    [xIn, mid],
    [xIn, into + PAD_OVERLAP],
  ];
})();

/**
 * Export line as drawn: it leaves the east edge of the CPF-1 pad and joins the
 * GIS alignment (EXPORT_LINE_WORLD) at its first vertex clear of the plant.
 */
export const EXPORT_ROUTE_WORLD: Vec2[] = (() => {
  const edge = CPF_PLOT_RECT.cx + CPF_PLOT_RECT.hx;
  const z = CPF_PLOT_RECT.cz + CPF_PLOT_RECT.hz - 0.5;
  const join = EXPORT_LINE_WORLD.findIndex(([x]) => x > edge + PAD_APPROACH);
  return [[edge - PAD_OVERLAP, z], [edge + PAD_APPROACH, z], ...EXPORT_LINE_WORLD.slice(join)];
})();

export type WorldWell = Well & {
  world: Vec2;
  parentWorld: Vec2;
  /** Ground route of this well's flowline: to the parent well, or to the CPF-1 pad edge. */
  route: Vec2[];
};

/** Gathering lines run to CPF-1 through the existing (non AGUP) wells. */
const GATHERING_POOL = WELLS.filter((w) => w.kind === 'online');

function buildWorldWells(): WorldWell[] {
  return WELLS.map((w) => {
    const world = toWorld([w.x, w.y]);
    const parentWorld = toWorld(parentOf(w, GATHERING_POOL));
    const toCpf = parentWorld[0] === CPF_WORLD[0] && parentWorld[1] === CPF_WORLD[1];
    return { ...w, world, parentWorld, route: toCpf ? routeToPlot(world, CPF_PLOT_RECT) : [world, parentWorld] };
  });
}

export const WORLD_WELLS = buildWorldWells();
/** The AGUP wells: the AGUP highlight, camera jump and switch all use these. */
export const AGUP_WELLS = WORLD_WELLS.filter((w) => w.kind === 'agup');
/** Existing RT / F wells (blue). The connected / not connected flag in the data is not shown. */
export const ONLINE_WELLS = WORLD_WELLS.filter((w) => w.kind === 'online');

/** Ground points that stand for "AGUP" in camera framing and tags: the AGUP wells. */
export const AGUP_POINTS: Vec2[] = AGUP_WELLS.map((w) => w.world);

export type WorldPoint = { name: string; world: Vec2 };
/** UNCONFIRMED DD01 to DD08 disposal wells (see wellsLayerConfig.ts). */
export const DISPOSAL_WELLS_WORLD: WorldPoint[] = DISPOSAL_WELLS.map((p) => ({ name: p.name, world: toWorld([p.x, p.y]) }));

export type FieldZone = 'north' | 'south';

/** North and South are split at CPF-1's northing (world z grows to the south). */
export function zoneOf(world: Vec2): FieldZone {
  return world[1] < CPF_WORLD[1] ? 'north' : 'south';
}

/** Everything a North / South jump should frame: the wells in that half. */
export function zonePoints(zone: FieldZone): Vec2[] {
  return WORLD_WELLS.filter((w) => zoneOf(w.world) === zone).map((w) => w.world);
}

/** Concession part on one side of CPF-1's northing, for when a zone has nothing else to frame. */
export function concessionZoneBounds(zone: FieldZone) {
  const b = polygonBounds(CONCESSION_WORLD);
  return zone === 'north' ? { ...b, maxZ: CPF_WORLD[1] } : { ...b, minZ: CPF_WORLD[1] };
}

// ---------------------------------------------------------------------------
// Terrain height field, ported from design-3d/src/scene.js (mulberry32 noise +
// a simple value-noise fbm). Kept pure/deterministic so world.ts stays testable
// without a renderer.
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise(seed: number) {
  const r = mulberry32(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = (h: number, x: number, y: number) => {
    const a = ((h & 7) * Math.PI) / 4;
    return Math.cos(a) * x + Math.sin(a) * y;
  };
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = fade(xf);
    const v = fade(yf);
    const a = perm[X] + Y;
    const b = perm[X + 1] + Y;
    const lerp = (lo: number, hi: number, t: number) => lo + t * (hi - lo);
    return lerp(
      lerp(grad(perm[a], xf, yf), grad(perm[b], xf - 1, yf), u),
      lerp(grad(perm[a + 1], xf, yf - 1), grad(perm[b + 1], xf - 1, yf - 1), u),
      v,
    );
  };
}

const noise = makeNoise(7);

function fbm(x: number, y: number, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

/**
 * Real-world metres per scene world unit, horizontally
 * (agup-refs/field-layout.json scene_scale.real_metres_per_world_unit).
 */
export const METRES_PER_WORLD_UNIT = 290.9;

/**
 * Vertical exaggeration applied to the real DEM relative to the horizontal
 * scene scale. The ground around Ratawi only varies ~0-170 m over 120 km
 * (about 1 m per km), which is invisible at true scale (35 m = 0.12 world
 * units). 60x turns the ~30 m fall to the northern marshes into ~6 units and
 * the south-western rise into a low horizon swell. Tune here only.
 */
export const TERRAIN_V_EXAGGERATION = 60;

/** Width, world units, of the blend from the flat field to the real DEM outside the concession. */
export const TERRAIN_BLEND_WIDTH = 14;

/** Distance from a point to the closest edge of a closed polygon. */
function distanceToPolygonEdge(x: number, z: number, poly: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) best = d;
  }
  return best;
}

/** 0 inside the concession, rising smoothly to 1 at TERRAIN_BLEND_WIDTH outside it. */
export function outsideFieldBlend(x: number, z: number): number {
  if (inPolygon(x, z, CONCESSION_WORLD)) return 0;
  const t = Math.min(1, distanceToPolygonEdge(x, z, CONCESSION_WORLD) / TERRAIN_BLEND_WIDTH);
  return t * t * (3 - 2 * t);
}

/** World (x east, z south) to metres east / north of CPF-1. */
export function worldToMetres(x: number, z: number): [number, number] {
  return [x * METRES_PER_WORLD_UNIT, -z * METRES_PER_WORLD_UNIT];
}

/** Real DEM relief relative to CPF-1, in exaggerated world units. */
export function demReliefAt(x: number, z: number): number {
  const [e, n] = worldToMetres(x, z);
  return ((demHeightM(e, n) - DEM_CPF_M) * TERRAIN_V_EXAGGERATION) / METRES_PER_WORLD_UNIT;
}

/** Ground cover shares from ESA WorldCover at a world point. */
export function groundCoverAt(x: number, z: number): { wet: number; green: number } {
  const [e, n] = worldToMetres(x, z);
  return { wet: demWet(e, n), green: demGreen(e, n) };
}

/**
 * Ground height. Inside the concession the field is kept essentially flat
 * (a few centimetres of compacted-ground noise) so every model seats on it.
 * Outside, it blends over TERRAIN_BLEND_WIDTH into the real Copernicus DEM
 * trend (see terrain/demData.ts) plus low gravel-desert ripples.
 */
export function heightAt(x: number, z: number): number {
  const flat = fbm(x * 0.05, z * 0.05, 3) * 0.25;
  const m = outsideFieldBlend(x, z);
  if (m <= 0) return flat;
  const ripples = fbm(x * 0.09 + 9, z * 0.09, 3) * 0.35;
  return flat + m * (demReliefAt(x, z) + ripples);
}

export function heightAtGrid(gx: number, gy: number): number {
  const [x, z] = toWorld([gx, gy]);
  return heightAt(x, z);
}

/** Even-odd point-in-polygon test, world-space (x, z). */
export function inPolygon(x: number, z: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Densifies an open polyline into terrain-following points, ported from
 * design-3d/src/scene.js `pathFromXZ` (non-sharp branch). Used to build
 * flowline/pipe curves that hug the dune heightfield instead of clipping
 * through it.
 */
export function pathPoints(points: readonly Vec2[], lift: number): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const dist = Math.hypot(bx - ax, bz - az);
    const n = Math.max(2, Math.ceil(dist / 2.2));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      out.push([x, heightAt(x, z) + lift, z]);
    }
  }
  const [lx, lz] = points[points.length - 1];
  out.push([lx, heightAt(lx, lz) + lift, lz]);
  return out;
}

/** Axis-aligned bounding box of a polygon, world units. */
export function polygonBounds(poly: readonly Vec2[]) {
  const xs = poly.map((p) => p[0]);
  const zs = poly.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** Highest ground under a pad, so the terrain never pokes through a plant. */
export function plotGroundY({ cx, cz, hx, hz }: Rect): number {
  let y = -Infinity;
  for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) y = Math.max(y, heightAt(cx + (hx * i) / 4, cz + (hz * k) / 4));
  return y;
}

/** The gas pipe in 3D: it rises from the CPF-1 pad and runs at rack height into AG-25. */
export function gasPathPoints(): Array<[number, number, number]> {
  const run = pathPoints(GAS_LINE_WORLD, 0.55);
  const [x, z] = GAS_LINE_WORLD[0];
  return [[x, heightAt(x, z) + 0.08, z - 0.01], ...run];
}
