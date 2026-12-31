import { describe, expect, it } from 'vitest';
import { WELLS } from '../data/field';
import { WELLS_LAYER_CONFIG } from '../data/wellsLayerConfig';
import { DISPOSAL_WELLS_WORLD, zoneOf } from './world';
import { EXPORT_ROUTE_WORLD, GAS_LINE_WORLD, WELL_MODEL_SCALE, type Rect, type Vec2 } from './world';

/** Gap between a pad and a square of half size `half` around a point (negative: overlap). */
const gap = (pad: Rect, [x, z]: Vec2, half = 0) => Math.max(Math.abs(x - pad.cx) - pad.hx, Math.abs(z - pad.cz) - pad.hz) - half;
/** Smallest gap along a route. */
const routeGap = (pad: Rect, route: readonly Vec2[]) =>
  Math.min(
    ...route.slice(1).flatMap((b, i) => {
      const a = route[i];
      return Array.from({ length: 101 }, (_, k) => gap(pad, [a[0] + ((b[0] - a[0]) * k) / 100, a[1] + ((b[1] - a[1]) * k) / 100]));
    }),
  );
import { AG25_PLOT_RECT, AG25_WORLD, AGUP_POINTS, AGUP_WELLS, CONCESSION_WORLD, CPF_PLOT_RECT, CPF_WORLD, EXPORT_LINE_WORLD, heightAt, inPolygon, METRES_PER_WORLD_UNIT, ONLINE_WELLS, SPP_WORLD, toWorld, WORLD_WELLS } from './world';

describe('world.ts', () => {
  it('draws 55 wells as points: 45 from the client sheet and 10 approximate; no pads', () => {
    expect(WELLS_LAYER_CONFIG.wellSet).toBe('all45');
    expect(WORLD_WELLS.length).toBe(55);
    expect(WORLD_WELLS.filter((w) => w.source === 'file').length).toBe(45);
    expect(WORLD_WELLS.filter((w) => w.source === 'approximate').length).toBe(10);
    // Every existing well is a blue marker with a gathering line; the 7 AGUP wells are the others.
    expect(ONLINE_WELLS.length).toBe(48);
    expect(AGUP_WELLS.length).toBe(7);
    expect(ONLINE_WELLS.length + AGUP_WELLS.length).toBe(55);
    for (const w of WORLD_WELLS) expect(inPolygon(w.world[0], w.world[1], CONCESSION_WORLD), w.name).toBe(true);
    // RT-30 sits 1.02 km west and 0.48 km north of the CPF-1 centroid in the sheet.
    const rt30 = WORLD_WELLS.find((w) => w.name === 'RT-30')!;
    expect((rt30.world[0] - CPF_WORLD[0]) * METRES_PER_WORLD_UNIT).toBeCloseTo(700111.3814 - 701141.13, -1);
    expect((CPF_WORLD[1] - rt30.world[1]) * METRES_PER_WORLD_UNIT).toBeCloseTo(3383597.6872 - 3383119.24, -1);
  });

  it('has no pad geometry any more', async () => {
    const world = await import('./world');
    const field = await import('../data/field');
    expect(Object.keys(world).filter((k) => /PAD/i.test(k))).toEqual([]);
    expect(Object.keys(field).filter((k) => /PAD/i.test(k))).toEqual([]);
  });

  it('the AGUP wells stand for AGUP in camera framing', () => {
    expect(AGUP_POINTS.length).toBe(AGUP_WELLS.length);
  });

  it('every gathering line runs through an existing (blue) well or straight to CPF-1', () => {
    const existing = new Set(ONLINE_WELLS.map((w) => w.world.join(',')));
    existing.add(CPF_WORLD.join(','));
    for (const w of WORLD_WELLS) expect(existing.has(w.parentWorld.join(',')), w.name).toBe(true);
  });

  it('splits the wells North / South at the CPF-1 northing', () => {
    const north = WORLD_WELLS.filter((w) => zoneOf(w.world) === 'north').length;
    const south = WORLD_WELLS.filter((w) => zoneOf(w.world) === 'south').length;
    expect(north + south).toBe(55);
    expect(north).toBeGreaterThan(15);
    expect(south).toBeGreaterThan(15);
  });

  it('hides the 8 unconfirmed DD disposal wells (flag is off, Gulmira 10 Dec 2026)', () => {
    expect(WELLS_LAYER_CONFIG.showDisposalWells).toBe(false);
    expect(DISPOSAL_WELLS_WORLD).toEqual([]);
  });

  it('keeps the concession vertex order and count from field.ts', () => {
    expect(CONCESSION_WORLD.length).toBe(8);
  });

  it('places CPF-1 at the world origin (it is the reference point)', () => {
    expect(CPF_WORLD[0]).toBeCloseTo(0, 5);
    expect(CPF_WORLD[1]).toBeCloseTo(0, 5);
  });

  it('toWorld is deterministic', () => {
    const a = toWorld([5, 5]);
    const b = toWorld([5, 5]);
    expect(a).toEqual(b);
  });

  it('heightAt is deterministic and finite everywhere near the field', () => {
    for (const w of WELLS) {
      const [x, z] = toWorld([w.x, w.y]);
      const h1 = heightAt(x, z);
      const h2 = heightAt(x, z);
      expect(h1).toBe(h2);
      expect(Number.isFinite(h1)).toBe(true);
    }
  });

  it('inPolygon correctly classifies a point inside vs. outside a simple square', () => {
    const square = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ] as const;
    expect(inPolygon(5, 5, square)).toBe(true);
    expect(inPolygon(50, 50, square)).toBe(false);
  });

  it('keeps the concession elongated like the original map (N/E about 1.94)', () => {
    const xs = CONCESSION_WORLD.map((p) => p[0]);
    const zs = CONCESSION_WORLD.map((p) => p[1]);
    const east = Math.max(...xs) - Math.min(...xs);
    const north = Math.max(...zs) - Math.min(...zs);
    expect(north / east).toBeGreaterThan(1.85);
    expect(north / east).toBeLessThan(2.05);
  });

  it('keeps the wells, CPF-1 and AG-25 inside the real concession; SPP and the export line follow the GIS files', () => {
    const margin = 4; // world units (about 1 grid) from the red line
    const inside = ([x, z]: readonly [number, number]) =>
      inPolygon(x, z, CONCESSION_WORLD) && edgeDistance(x, z) >= margin;
    const edgeDistance = (x: number, z: number) => {
      let best = Infinity;
      for (let i = 0, j = CONCESSION_WORLD.length - 1; i < CONCESSION_WORLD.length; j = i++) {
        const [ax, az] = CONCESSION_WORLD[j];
        const [bx, bz] = CONCESSION_WORLD[i];
        const dx = bx - ax;
        const dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
      }
      return best;
    };
    for (const w of WORLD_WELLS) expect(inside(w.world), w.name).toBe(true);
    expect(inside(CPF_WORLD)).toBe(true);
    expect(inside(AG25_WORLD)).toBe(true);
    // SPP (05 SPP_PV_SHP) straddles the east boundary, north-east of CPF-1.
    const sppIn = SPP_WORLD.filter(([x, z]) => inPolygon(x, z, CONCESSION_WORLD)).length;
    expect(sppIn).toBeGreaterThan(0);
    expect(sppIn).toBeLessThan(SPP_WORLD.length);
    // The export line (06) leaves CPF-1 inside the concession and ends at PS1, about 25 km east, outside it.
    const [sx, sz] = EXPORT_LINE_WORLD[0];
    const [ex, ez] = EXPORT_LINE_WORLD[EXPORT_LINE_WORLD.length - 1];
    expect(Math.hypot(sx - CPF_WORLD[0], sz - CPF_WORLD[1])).toBeLessThan(2);
    expect(inPolygon(ex, ez, CONCESSION_WORLD)).toBe(false);
    expect(ex * METRES_PER_WORLD_UNIT).toBeGreaterThan(24000);
  });

  it('places AG-25 at its surveyed spot, about 1.36 km south of CPF-1, clear of the CPF-1 model', () => {
    const [dx, dz] = [AG25_WORLD[0] - CPF_WORLD[0], AG25_WORLD[1] - CPF_WORLD[1]];
    expect(dz * METRES_PER_WORLD_UNIT).toBeGreaterThan(1250);
    expect(dz * METRES_PER_WORLD_UNIT).toBeLessThan(1450);
    expect(Math.abs(dx) * METRES_PER_WORLD_UNIT).toBeLessThan(500);
    expect(AG25_PLOT_RECT.cz - AG25_PLOT_RECT.hz - (CPF_PLOT_RECT.cz + CPF_PLOT_RECT.hz)).toBeGreaterThan(0.6);
  });

  it('keeps every wellhead pad clear of both plant pads', () => {
    for (const w of WORLD_WELLS) {
      const half = 0.89 * WELL_MODEL_SCALE;
      expect(gap(CPF_PLOT_RECT, w.world, half), w.name).toBeGreaterThan(0.3);
      expect(gap(AG25_PLOT_RECT, w.world, half), w.name).toBeGreaterThan(0.3);
    }
  });

  it('runs no pipe across a plant pad; pipes only tuck in under the edge they connect to', () => {
    const routes = [...WORLD_WELLS.map((w) => w.route), GAS_LINE_WORLD, EXPORT_ROUTE_WORLD];
    for (const route of routes) {
      expect(routeGap(CPF_PLOT_RECT, route)).toBeGreaterThan(-0.13);
      expect(routeGap(AG25_PLOT_RECT, route)).toBeGreaterThan(-0.13);
    }
    const onEdge = (pad: Rect, p: Vec2) => expect(gap(pad, p)).toBeCloseTo(-0.12, 5);
    for (const w of WORLD_WELLS.filter((w) => w.parentWorld.join() === CPF_WORLD.join())) onEdge(CPF_PLOT_RECT, w.route[w.route.length - 1]);
    onEdge(CPF_PLOT_RECT, GAS_LINE_WORLD[0]);
    onEdge(AG25_PLOT_RECT, GAS_LINE_WORLD[GAS_LINE_WORLD.length - 1]);
    onEdge(CPF_PLOT_RECT, EXPORT_ROUTE_WORLD[0]);
  });

});
