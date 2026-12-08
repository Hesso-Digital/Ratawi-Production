import { describe, expect, it } from 'vitest';
import { DRAWN_WELL_COUNT, WELLS } from './field';
import { KPIS } from './kpis';
import { WELLS_LAYER_CONFIG } from './wellsLayerConfig';
import { BASELINE, STEP_2 } from './defaults';

describe('Wells online KPI matches the drawn wells layer', () => {
  const kpi = KPIS.find((k) => k.id === 'wells')!;

  it('shows the number of RT / F wells drawn (45 with all45, 22 with online25)', () => {
    expect(DRAWN_WELL_COUNT).toBe(WELLS.length);
    expect(DRAWN_WELL_COUNT).toBe(WELLS_LAYER_CONFIG.wellSet === 'all45' ? 45 : 22);
    expect(kpi.value(BASELINE)).toBe(DRAWN_WELL_COUNT);
    expect(kpi.value(STEP_2)).toBe(DRAWN_WELL_COUNT);
    expect(kpi.unit).toBe(`of ${DRAWN_WELL_COUNT}`);
  });

  it('keeps the ceremony well counts that drive the AGUP switch (25 current, 32 AGUP)', () => {
    expect(BASELINE.wells).toBe(25);
    expect(STEP_2.wells).toBe(32);
  });
});
