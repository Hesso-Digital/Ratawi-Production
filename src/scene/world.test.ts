import { describe, expect, it } from 'vitest';
import { WELLS } from '../data/field';
import { WELLS_LAYER_CONFIG } from '../data/wellsLayerConfig';
import { AGUP1_PADS_WORLD, DISPOSAL_WELLS_WORLD, zoneOf } from './world';
import { AG25_MODEL_SIZE, AG25_WORLD, AGUP_PADS_WORLD, AGUP_POINTS, AGUP_WELLS, CONCESSION_WORLD, CPF_MODEL_SIZE, CPF_WORLD, EXPORT_LINE_WORLD, heightAt, inPolygon, METRES_PER_WORLD_UNIT, ONLINE_WELLS, SPP_WORLD, toWorld, WORLD_WELLS } from './world';

describe('world.ts', () => {
  it('draws the 45 existing RT wells from the ALL_Wellpads sheet (default wellSet all45); no model AGUP wells', () => {
    expect(WELLS_LAYER_CONFIG.wellSet).toBe('all45');
    expect(WORLD_WELLS.length).toBe(45);
    // 22 of the 45 are on the online list; the other 23 are drawn offline (no gathering line).
    expect(ONLINE_WELLS.length).toBe(22);
    expect(WORLD_WELLS.filter((w) => w.status === 'offline').length).toBe(23);
    expect(AGUP_WELLS.length).toBe(0);
    expect(WORLD_WELLS.some((w) => /^RT-(6\d|7\d)$/.test(w.name))).toBe(false);
    for (const w of WORLD_WELLS) expect(inPolygon(w.world[0], w.world[1], CONCESSION_WORLD), w.name).toBe(true);
    // RT-30 sits 1.02 km west and 0.48 km north of the CPF-1 centroid in the sheet.
    const rt30 = WORLD_WELLS.find((w) => w.name === 'RT-30')!;
    expect((rt30.world[0] - CPF_WORLD[0]) * METRES_PER_WORLD_UNIT).toBeCloseTo(700111.3814 - 701141.13, -1);
    expect((CPF_WORLD[1] - rt30.world[1]) * METRES_PER_WORLD_UNIT).toBeCloseTo(3383597.6872 - 3383119.24, -1);
  });

  it('splits the wells North / South at the CPF-1 northing: 21 north, 24 south', () => {
    expect(WORLD_WELLS.filter((w) => zoneOf(w.world) === 'north').length).toBe(21);
    expect(WORLD_WELLS.filter((w) => zoneOf(w.world) === 'south').length).toBe(24);
  });

  it('carries the 13 AGUP 1 pads and the 8 unconfirmed DD disposal wells (flag defaults on)', () => {
    expect(AGUP1_PADS_WORLD.length).toBe(13);
    expect(WELLS_LAYER_CONFIG.showDisposalWells).toBe(true);
    expect(DISPOSAL_WELLS_WORLD.map((d) => d.name)).toEqual(['DD01', 'DD02', 'DD03', 'DD04', 'DD05', 'DD06', 'DD07', 'DD08']);
    for (const d of DISPOSAL_WELLS_WORLD) expect(inPolygon(d.world[0], d.world[1], CONCESSION_WORLD), d.name).toBe(true);
  });

  it('carries the 13 AGUP 2 pads C to O from the client data, all inside the concession', () => {
    expect(AGUP_PADS_WORLD.map((p) => p.name).sort()).toEqual(
      ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'].map((l) => `Pad ${l}`),
    );
    expect(AGUP_POINTS.length).toBe(13);
    for (const p of AGUP_PADS_WORLD) {
      expect(inPolygon(p.world[0], p.world[1], CONCESSION_WORLD), p.name).toBe(true);
      expect(p.footprint.length).toBeGreaterThanOrEqual(4);
    }
    // Pad H sits about 0.6 km south and 1 km west of CPF-1 (ALL_Wellpads sheet: 700138.9 E, 3382543.5 N).
    const h = AGUP_PADS_WORLD.find((p) => p.name === 'Pad H')!;
    expect(h.world[0] * METRES_PER_WORLD_UNIT).toBeCloseTo(700138.9 - 701141.13, -1);
    expect(-h.world[1] * METRES_PER_WORLD_UNIT).toBeCloseTo(3382543.5 - 3383119.24, -1);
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
    for (const w of [...WELLS, ...AGUP_PADS_WORLD.map((p) => ({ x: p.world[0] / 3.9 + 6.2, y: p.world[1] / 3.9 + 6.5 }))]) {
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
    expect(dz - CPF_MODEL_SIZE[2] / 2 - AG25_MODEL_SIZE[2] / 2).toBeGreaterThan(0.3);
  });

});
