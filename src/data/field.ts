/**
 * Field geometry traced from Gulmira's 16 Nov 2026 map references
 * (official red concession outline, SPP / CPF-1 satellite, and the wells
 * photograph). Grid: +x east, +y south, origin reference CPF-1 at [6.2, 6.5].
 * Facilities and the concession are true scale from the 7 Dec GIS files (below);
 * the wells layer (RT wells at the client's pad-interior points, DD disposal wells) is true scale from the ALL_Wellpads sheet; further wells are approximate (see wellsLayerConfig.ts).
 *
 * Open questions for the client (names, RT-10, pentagon wording, AG-25 seat,
 * export heading) live in src/data/ceremonyConfig.ts OPEN_QUESTIONS so an
 * answer can be swapped later without hunting through this file.
 */

import { APPROXIMATE_WELLS, ONLINE_25_WELL_NAMES, WELLS_LAYER_CONFIG } from './wellsLayerConfig';
import {
  GEO_AG25_CENTROID,
  GEO_DISPOSAL_WELLS,
  GEO_RT_WELLS,
  GEO_AG25_FOOTPRINT,
  GEO_CONCESSION,
  GEO_CPF1_FOOTPRINT,
  GEO_EXPORT_LINE,
  GEO_SPP,
  type GeoGrid,
} from './fieldGeo';

export type Pt = { x: number; y: number };
export type Grid = [number, number];

const grids = (list: readonly GeoGrid[]): Grid[] => list.map(([x, y]) => [x, y]);

/**
 * 7 Dec 2026: the concession, CPF-1, AG-25, SPP and the export pipeline come
 * from the client GIS shapefiles (Ar-Ratawi Project / UTM 38N), baked into
 * fieldGeo.ts by scripts/geo/bake_field_geometry.py. The grid is now true
 * scale: 1 grid unit = 1134.51 m, origin CPF-1 footprint centroid at [6.2, 6.5].
 */
export const CPF: Grid = [6.2, 6.5];
/** AG-25 plot centroid (04 AG25): about 400 m west and 1.36 km south of CPF-1. */
export const AG25: Grid = [GEO_AG25_CENTROID[0], GEO_AG25_CENTROID[1]];

/** Real CPF-1 fence line and AG-25 plot, drawn on the ground under the models. */
export const CPF1_FOOTPRINT: Grid[] = grids(GEO_CPF1_FOOTPRINT);
export const AG25_FOOTPRINT: Grid[] = grids(GEO_AG25_FOOTPRINT);

/** TTE concession boundary (01 TTE_Concession), 8 vertices, 425.8 km2, about 16 km by 31 km. */
export const CONCESSION: Grid[] = grids(GEO_CONCESSION);

/** SPP solar PV plant (05 SPP_PV_SHP), north-east of CPF-1 across the east boundary. */
export const SPP: Grid[] = grids(GEO_SPP);

/**
 * 24 inch export pipeline CPF-1 to PS1, as built 31 Aug 2026 (06), about
 * 29.8 km, leaving CPF-1 to the south then running east past the concession.
 */
export const EXPORT_LINE: Grid[] = grids(GEO_EXPORT_LINE);

export const EXPORT_END: Grid = EXPORT_LINE[EXPORT_LINE.length - 1];

export type WellKind = 'online' | 'agup';

/**
 * Connected to CPF-1 (gold marker, gathering line) or not connected (grey marker,
 * red indicator, no line). This is the status BEFORE the AGUP switch: the AGUP wells
 * (kind 'agup') start not connected and become connected when the AGUP switch is on.
 */
export type WellStatus = 'connected' | 'notConnected';

/** 'file' = position from the client ALL_Wellpads sheet; 'approximate' = earlier dataset, see wellsLayerConfig.ts. */
export type WellSource = 'file' | 'approximate';

export type Well = {
  name: string;
  x: number;
  y: number;
  kind: WellKind;
  /**
   * The client files carry no status column, so this comes from the connected
   * list in wellsLayerConfig.ts (ONLINE_25_WELL_NAMES) and the AGUP set.
   */
  status: WellStatus;
  source: WellSource;
};

/**
 * The wells layer, all drawn as points (no pads, 9 Dec 2026):
 * - the 45 RT / F wells from the client ALL_Wellpads sheet (source 'file'; the sheet
 *   gives a point inside each wellpad, the real well centres have been requested);
 *   wellSet in wellsLayerConfig.ts picks all 45 or only the connected ones;
 * - the wells that are not in the files (source 'approximate'): RT-10, RT-56 and RT-79
 *   (connected) and the 7 AGUP wells RT-60 to RT-72, from APPROXIMATE_WELLS.
 * The AGUP highlight and switch act on the AGUP wells (kind 'agup').
 */
const CONNECTED_25 = new Set<string>(ONLINE_25_WELL_NAMES);
const FILE_WELLS: Well[] = GEO_RT_WELLS.filter((w) => WELLS_LAYER_CONFIG.wellSet === 'all45' || CONNECTED_25.has(w.name)).map((w) => ({
  name: w.name,
  x: w.centroid[0],
  y: w.centroid[1],
  kind: 'online' as const,
  status: CONNECTED_25.has(w.name) ? ('connected' as const) : ('notConnected' as const),
  source: 'file' as const,
}));
const APPROX_WELLS: Well[] = APPROXIMATE_WELLS.map((w) => ({
  name: w.name,
  x: w.x,
  y: w.y,
  kind: w.kind,
  status: w.kind === 'online' && CONNECTED_25.has(w.name) ? ('connected' as const) : ('notConnected' as const),
  source: 'approximate' as const,
}));
export const WELLS: Well[] = [...FILE_WELLS, ...APPROX_WELLS];

/** Wells drawn: 55 (45 from the file, 10 approximate). */
export const DRAWN_WELL_COUNT = WELLS.length;
/** Existing (non AGUP) wells connected before the AGUP switch: 22 from the file plus RT-10, RT-56, RT-79 = 25. */
export const CONNECTED_WELL_COUNT = WELLS.filter((w) => w.status === 'connected').length;
/** Not connected before the AGUP switch: 23 file wells plus the 7 AGUP wells = 30. */
export const NOT_CONNECTED_WELL_COUNT = DRAWN_WELL_COUNT - CONNECTED_WELL_COUNT;
/** The AGUP wells the switch connects (7). */
export const AGUP_WELL_COUNT = WELLS.filter((w) => w.kind === 'agup').length;
export const FILE_WELL_COUNT = FILE_WELLS.length;
export const APPROXIMATE_WELL_COUNT = APPROX_WELLS.length;

export type FieldPoint = { name: string; x: number; y: number };

/** UNCONFIRMED AGUP 2 water disposal wells DD01 to DD08; empty when WELLS_LAYER_CONFIG.showDisposalWells is false. */
export const DISPOSAL_WELLS: FieldPoint[] = WELLS_LAYER_CONFIG.showDisposalWells
  ? GEO_DISPOSAL_WELLS.map((p) => ({ name: p.name, x: p.centroid[0], y: p.centroid[1] }))
  : [];

const KX = 1 / 0.00669;
const C0: Grid = [478, 1436];
const ROT = (-58 * Math.PI) / 180;
const PITCH = (56 * Math.PI) / 180;
const CAM = 5600;
const CR = Math.cos(ROT);
const SR = Math.sin(ROT);
const CPP = Math.cos(PITCH);
const SPP_P = Math.sin(PITCH);

export function toPlan(gx: number, gy: number): Grid {
  return [490 + (gx - 6.2) * KX, 1400 + (gy - 6.5) * KX];
}

function rotate(x: number, y: number): Grid {
  const dx = x - C0[0];
  const dy = y - C0[1];
  return [dx * CR - dy * SR, dx * SR + dy * CR];
}

export function projectPlan(x: number, y: number, z = 0): Pt {
  const [xr, yr] = rotate(x, y);
  const k = CAM / (CAM - yr * SPP_P);
  return { x: xr * k, y: (yr * CPP - z * SPP_P) * k };
}

export function project(gx: number, gy: number, z = 0): Pt {
  const [x, y] = toPlan(gx, gy);
  return projectPlan(x, y, z);
}

export function pts(list: Pt[]) {
  return list.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export function pathFrom(grids: Grid[]) {
  return (
    'M' +
    grids
      .map(([x, y]) => {
        const p = project(x, y);
        return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join('L')
  );
}

export function pathFromPlan(list: Grid[]) {
  return (
    'M' +
    list
      .map(([x, y]) => {
        const p = projectPlan(x, y);
        return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join('L')
  );
}

export const CONCESSION_ISO = CONCESSION.map(([x, y]) => project(x, y));
export const SPP_ISO = SPP.map(([x, y]) => project(x, y));

const boundsSource = [
  ...CONCESSION_ISO,
  ...SPP_ISO,
  project(...EXPORT_LINE[EXPORT_LINE.length - 1]),
];
const xs = boundsSource.map((p) => p.x);
const ys = boundsSource.map((p) => p.y);
export const VIEWBOX = {
  x: Math.min(...xs) - 100,
  y: Math.min(...ys) - 150,
  w: Math.max(...xs) - Math.min(...xs) + 200,
  h: Math.max(...ys) - Math.min(...ys) + 190,
};

export const U = VIEWBOX.w / 1000;

export function parentOf(well: Well, pool: Well[]): Grid {
  const d = Math.hypot(well.x - CPF[0], well.y - CPF[1]);
  let best: Well | null = null;
  let bestD = d * 1.02;
  for (const other of pool) {
    if (other === well) continue;
    const od = Math.hypot(other.x - CPF[0], other.y - CPF[1]);
    if (od >= d * 0.8) continue;
    const dd = Math.hypot(other.x - well.x, other.y - well.y);
    if (dd < bestD) {
      bestD = dd;
      best = other;
    }
  }
  return best ? [best.x, best.y] : CPF;
}

export function box(x: number, y: number, w: number, d: number): Grid[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + d],
    [x, y + d],
  ];
}

export function shade(hex: string, factor: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(Math.max(0, Math.min(255, v * factor))),
  );
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export function prismFaces(fp: Grid[], h: number, z0 = 0) {
  const walls = fp
    .map((a, i) => {
      const b = fp[(i + 1) % fp.length];
      const ra = rotate(...a);
      const rb = rotate(...b);
      const ex = rb[0] - ra[0];
      const ey = rb[1] - ra[1];
      const l = Math.hypot(ex, ey) || 1;
      return {
        k: (ra[1] + rb[1]) / 2,
        lum: 0.62 + 0.3 * ((ey / l) * -0.7 + (-ex / l) * 0.2),
        q: [
          projectPlan(...a, z0),
          projectPlan(...b, z0),
          projectPlan(...b, z0 + h),
          projectPlan(...a, z0 + h),
        ],
      };
    })
    .sort((a, b) => a.k - b.k);
  return {
    walls,
    roof: fp.map((p) => projectPlan(...p, z0 + h)),
  };
}
