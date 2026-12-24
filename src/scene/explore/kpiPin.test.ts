import { beforeEach, describe, expect, it } from 'vitest';
import { exploreStore } from './exploreStore';

describe('KPI chart pop-up pin (stakeholder feedback, 24 Dec 2026)', () => {
  beforeEach(() => exploreStore.reset());

  it('a pinned pop-up survives viewpoint changes, back to show and automatic closes', () => {
    exploreStore.openKpi('oil');
    exploreStore.setKpiPinned(true);
    exploreStore.flyToPreset('cpf1');
    expect(exploreStore.get().kpiId).toBe('oil');
    exploreStore.backToShow();
    expect(exploreStore.get().kpiId).toBe('oil');
    exploreStore.autoCloseKpi();
    expect(exploreStore.get().kpiId).toBe('oil');
    expect(exploreStore.get().kpiPinned).toBe(true);
  });

  it('switching KPI keeps the pin, and the explicit close clears it', () => {
    exploreStore.openKpi('oil');
    exploreStore.setKpiPinned(true);
    exploreStore.openKpi('wells');
    expect(exploreStore.get().kpiPinned).toBe(true);
    exploreStore.openKpi(null);
    expect(exploreStore.get().kpiId).toBeNull();
    expect(exploreStore.get().kpiPinned).toBe(false);
  });

  it('unpinned, the pop-up closes as before; unpinning keeps it open', () => {
    exploreStore.openKpi('oil');
    exploreStore.setKpiPinned(true);
    exploreStore.setKpiPinned(false);
    expect(exploreStore.get().kpiId).toBe('oil');
    exploreStore.flyToPreset('ag25');
    expect(exploreStore.get().kpiId).toBeNull();
    exploreStore.openKpi('gas');
    exploreStore.autoCloseKpi();
    expect(exploreStore.get().kpiId).toBeNull();
  });
});
