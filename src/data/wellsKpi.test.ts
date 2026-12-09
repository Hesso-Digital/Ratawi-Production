import { describe, expect, it } from 'vitest';
import {
  AGUP_WELL_COUNT,
  APPROXIMATE_WELL_COUNT,
  CONNECTED_WELL_COUNT,
  DRAWN_WELL_COUNT,
  FILE_WELL_COUNT,
  NOT_CONNECTED_WELL_COUNT,
  WELLS,
} from './field';
import { KPIS } from './kpis';
import { ONLINE_25_WELL_NAMES, WELLS_LAYER_CONFIG } from './wellsLayerConfig';
import { BASELINE, STEP_2 } from './defaults';

describe('Wells connected KPI matches the drawn wells layer', () => {
  const kpi = KPIS.find((k) => k.id === 'wells')!;

  it('draws the 45 file wells plus the approximate ones, and counts connected ones in the KPI', () => {
    expect(WELLS_LAYER_CONFIG.wellSet).toBe('all45');
    expect(DRAWN_WELL_COUNT).toBe(WELLS.length);
    expect(FILE_WELL_COUNT).toBe(45);
    expect(APPROXIMATE_WELL_COUNT).toBe(10);
    expect(FILE_WELL_COUNT + APPROXIMATE_WELL_COUNT).toBe(DRAWN_WELL_COUNT);
    expect(CONNECTED_WELL_COUNT + NOT_CONNECTED_WELL_COUNT).toBe(DRAWN_WELL_COUNT);
    expect(kpi.label).toBe('Wells connected');
    expect(kpi.value(BASELINE)).toBe(CONNECTED_WELL_COUNT);
    expect(kpi.unit).toBe(`of ${DRAWN_WELL_COUNT}`);
  });

  it('an existing well is connected only if it is on the connected list; the rest are not connected', () => {
    const listed = new Set<string>(ONLINE_25_WELL_NAMES);
    for (const w of WELLS.filter((x) => x.kind === 'online')) expect(w.status, w.name).toBe(listed.has(w.name) ? 'connected' : 'notConnected');
    // 25 names on the list: 22 are in the client sheet, RT-10, RT-56 and RT-79 are approximate.
    expect(WELLS.filter((w) => w.source === 'file' && w.status === 'connected')).toHaveLength(22);
    expect(WELLS.filter((w) => w.source === 'file' && w.status === 'notConnected')).toHaveLength(23);
    expect(CONNECTED_WELL_COUNT).toBe(25);
  });

  it('the AGUP wells are not connected until the AGUP switch is on, and approximate', () => {
    const agup = WELLS.filter((w) => w.kind === 'agup');
    expect(agup).toHaveLength(AGUP_WELL_COUNT);
    expect(agup.map((w) => w.name)).toEqual(['RT-60', 'RT-63', 'RT-66', 'RT-68', 'RT-70', 'RT-71', 'RT-72']);
    for (const w of agup) {
      expect(w.status).toBe('notConnected');
      expect(w.source).toBe('approximate');
    }
  });

  it('the KPI follows the AGUP switch: 25 connected now, 32 with AGUP', () => {
    expect(kpi.value(BASELINE)).toBe(25);
    expect(kpi.value(STEP_2)).toBe(32);
    expect(kpi.value(STEP_2)).toBeLessThan(DRAWN_WELL_COUNT);
  });

  it('marks RT-10, RT-56 and RT-79 as approximate, connected wells', () => {
    for (const name of ['RT-10', 'RT-56', 'RT-79']) {
      const w = WELLS.find((x) => x.name === name)!;
      expect(w.source, name).toBe('approximate');
      expect(w.status, name).toBe('connected');
    }
  });

  it('keeps the ceremony well counts that drive the AGUP switch (25 current, 32 AGUP)', () => {
    expect(BASELINE.wells).toBe(25);
    expect(STEP_2.wells).toBe(32);
  });
});
