import { describe, expect, it } from 'vitest';
import { DRAWN_WELL_COUNT, OFFLINE_WELL_COUNT, ONLINE_WELL_COUNT, WELLS } from './field';
import { KPIS } from './kpis';
import { ONLINE_25_WELL_NAMES, WELLS_LAYER_CONFIG } from './wellsLayerConfig';
import { BASELINE, STEP_2 } from './defaults';

describe('Wells online KPI matches the drawn wells layer', () => {
  const kpi = KPIS.find((k) => k.id === 'wells')!;

  it('draws 45 wells (22 with online25) and counts only the online ones in the KPI', () => {
    expect(DRAWN_WELL_COUNT).toBe(WELLS.length);
    expect(DRAWN_WELL_COUNT).toBe(WELLS_LAYER_CONFIG.wellSet === 'all45' ? 45 : 22);
    expect(ONLINE_WELL_COUNT + OFFLINE_WELL_COUNT).toBe(DRAWN_WELL_COUNT);
    expect(kpi.value(BASELINE)).toBe(ONLINE_WELL_COUNT);
    expect(kpi.unit).toBe(`of ${DRAWN_WELL_COUNT}`);
  });

  it('a well is online only if it is on the online list; the rest are offline', () => {
    const listed = new Set<string>(ONLINE_25_WELL_NAMES);
    for (const w of WELLS) expect(w.status, w.name).toBe(listed.has(w.name) ? 'online' : 'offline');
    // 25 names on the list, 3 of them (RT-10, RT-56, RT-79) are not in the client sheet.
    expect(ONLINE_WELL_COUNT).toBe(22);
    expect(OFFLINE_WELL_COUNT).toBe(23);
    expect(WELLS.some((w) => w.status === 'offline')).toBe(true);
  });

  it('offline wells stay offline before and after the AGUP switch', () => {
    expect(kpi.value(BASELINE)).toBe(kpi.value(STEP_2));
    expect(kpi.value(STEP_2)).toBeLessThan(DRAWN_WELL_COUNT);
  });

  it('keeps the ceremony well counts that drive the AGUP switch (25 current, 32 AGUP)', () => {
    expect(BASELINE.wells).toBe(25);
    expect(STEP_2.wells).toBe(32);
  });
});
