import { beforeEach, describe, expect, it } from 'vitest';
import { exploreStore } from './exploreStore';

describe('bottom trend chart pin (Gulmira, 31 Dec 2026)', () => {
  beforeEach(() => exploreStore.reset());

  it('starts pinned so the current layout is unchanged on load', () => {
    expect(exploreStore.get().bottomChartPinned).toBe(true);
  });

  it('unpin and pin toggle independently of the KPI drawer pin', () => {
    exploreStore.openKpi('oil');
    exploreStore.setKpiPinned(true);
    exploreStore.setBottomChartPinned(false);
    expect(exploreStore.get().bottomChartPinned).toBe(false);
    expect(exploreStore.get().kpiPinned).toBe(true);
    expect(exploreStore.get().kpiId).toBe('oil');
    exploreStore.setBottomChartPinned(true);
    expect(exploreStore.get().bottomChartPinned).toBe(true);
    expect(exploreStore.get().kpiPinned).toBe(true);
  });

  it('viewpoint changes, back to show and KPI switches leave the bottom chart pin alone', () => {
    exploreStore.setBottomChartPinned(false);
    exploreStore.flyToPreset('cpf1');
    exploreStore.backToShow();
    exploreStore.openKpi('wells');
    exploreStore.autoCloseKpi();
    expect(exploreStore.get().bottomChartPinned).toBe(false);
  });

  it('reset restores the pinned default', () => {
    exploreStore.setBottomChartPinned(false);
    exploreStore.reset();
    expect(exploreStore.get().bottomChartPinned).toBe(true);
  });
});
