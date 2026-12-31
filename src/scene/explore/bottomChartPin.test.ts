import { beforeEach, describe, expect, it } from 'vitest';
import { mapPaneLayout } from '../mapPaneLayout';
import { refitCameraForAspect } from '../viewportFit';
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

  it('pin state drives canvas size and a matching camera refit', () => {
    const pinned = mapPaneLayout(1920, 1080, exploreStore.get().bottomChartPinned);
    exploreStore.setBottomChartPinned(false);
    const unpinned = mapPaneLayout(1920, 1080, exploreStore.get().bottomChartPinned);
    expect(unpinned.height).toBeGreaterThan(pinned.height);
    const pose: [number, number, number] = [-80, 40, 30];
    const target: [number, number, number] = [-4, 1, 2];
    const opened = refitCameraForAspect(pose, target, 32, pinned.aspect, unpinned.aspect, 16 / 9);
    exploreStore.setBottomChartPinned(true);
    const restoredLayout = mapPaneLayout(1920, 1080, exploreStore.get().bottomChartPinned);
    const restored = refitCameraForAspect(opened.position, target, opened.fov, unpinned.aspect, restoredLayout.aspect, 16 / 9);
    expect(restoredLayout.height).toBe(pinned.height);
    expect(restored.position[0]).toBeCloseTo(pose[0], 6);
    expect(restored.fov).toBeCloseTo(32, 6);
  });
});
