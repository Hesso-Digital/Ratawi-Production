/**
 * Field geometry traced from Gulmira's 16 Nov 2026 map references
 * (official red concession outline, SPP / CPF-1 satellite, and the wells
 * photograph). Grid: +x east, +y south, origin reference CPF-1 at [6.2, 6.5].
 * Facilities and the concession are true scale from the 7 Dec GIS files (below);
 * the wells layer (RT wells, AGUP 1 pads, DD disposal wells) is true scale from the ALL_Wellpads sheet.
 *
 * Open questions for the client (names, RT-10, pentagon wording, AG-25 seat,
 * export heading) live in src/data/ceremonyConfig.ts OPEN_QUESTIONS so an
 * answer can be swapped later without hunting through this file.
 */

import { ONLINE_25_WELL_NAMES, WELLS_LAYER_CONFIG } from './wellsLayerConfig';
import {
  GEO_AG25_CENTROID,
  GEO_AGUP1_PADS,
  GEO_AGUP2_PADS,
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

export type WellStatus = 'online' | 'offline';

export type Well = {
  name: string;
  x: number;
  y: number;
  kind: WellKind;
  /**
   * Producing (online) or not (offline). The client files carry no status
   * column, so this comes from the online list in wellsLayerConfig.ts.
   */
  status: WellStatus;
};

/**
 * The wells layer: the existing AGUP 1 RT wells from the client ALL_Wellpads
 * sheet (true positions). wellSet in wellsLayerConfig.ts picks all 45 or only
 * the online ones. Wells on the online list draw gold; the rest draw as offline
 * (grey ring, red marker). The AGUP highlight and switch live on the AGUP 2 pads below.
 */
const ONLINE_25 = new Set<string>(ONLINE_25_WELL_NAMES);
export const WELLS: Well[] = GEO_RT_WELLS.filter((w) => WELLS_LAYER_CONFIG.wellSet === 'all45' || ONLINE_25.has(w.name)).map((w) => ({
  name: w.name,
  x: w.centroid[0],
  y: w.centroid[1],
  kind: 'online',
  status: ONLINE_25.has(w.name) ? 'online' : 'offline',
}));

/**
 * How many existing RT / F wells the wells layer draws: 45 with wellSet
 * 'all45', 22 with 'online25' (3 of the 25 online names are not in the client
 * sheet). The dashboard "Wells online" figure uses this count (8 Dec 2026).
 */
export const DRAWN_WELL_COUNT = WELLS.length;
/** Drawn wells that are on the online list (22 of 45): the "Wells online" KPI. */
export const ONLINE_WELL_COUNT = WELLS.filter((w) => w.status === 'online').length;
/** Drawn wells that are not on the online list (23 of 45). They stay offline before and after the AGUP switch. */
export const OFFLINE_WELL_COUNT = DRAWN_WELL_COUNT - ONLINE_WELL_COUNT;

export type FieldPoint = { name: string; x: number; y: number };

/** Existing AGUP 1 pads PAD01 to PAD14 (no PAD13 in the data): flat gold markers under the RT wells. */
export const AGUP1_PADS: FieldPoint[] = GEO_AGUP1_PADS.map((p) => ({ name: p.name, x: p.centroid[0], y: p.centroid[1] }));

/** UNCONFIRMED AGUP 2 water disposal wells DD01 to DD08; empty when WELLS_LAYER_CONFIG.showDisposalWells is false. */
export const DISPOSAL_WELLS: FieldPoint[] = WELLS_LAYER_CONFIG.showDisposalWells
  ? GEO_DISPOSAL_WELLS.map((p) => ({ name: p.name, x: p.centroid[0], y: p.centroid[1] }))
  : [];

export type AgupPad = {
  name: string;
  /** AGUP 2 sub-phase from the shapefile (2A or 2B). */
  phase: '2A' | '2B';
  /** Pad centroid, grid units. */
  x: number;
  y: number;
  /** True-scale pad outline, grid units. */
  footprint: Grid[];
};

/** AGUP 2 well pads C to O (client AGUP2_Wellpads_Polygon shapefile). These carry the AGUP highlight and the AGUP online switch. */
export const AGUP_PADS: AgupPad[] = GEO_AGUP2_PADS.map((p) => ({
  name: p.name,
  phase: p.phase,
  x: p.centroid[0],
  y: p.centroid[1],
  footprint: grids(p.footprint),
}));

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
