import { describe, expect, it } from 'vitest';
import { COLLAPSED_CHART_H, chartHeightForPin, chartPinEase, mapPaneLayout, pinnedChartHeight } from './mapPaneLayout';
import { refitCameraForAspect } from './viewportFit';

describe('map pane size follows the bottom chart pin', () => {
  it('unpinning grows the canvas into the space the chart frees', () => {
    const pinned = mapPaneLayout(1920, 1080, true);
    const unpinned = mapPaneLayout(1920, 1080, false);
    expect(pinned.chartH).toBe(pinnedChartHeight(1080));
    expect(unpinned.chartH).toBe(COLLAPSED_CHART_H);
    expect(unpinned.height).toBeGreaterThan(pinned.height + 100);
    expect(unpinned.width).toBe(pinned.width);
    expect(unpinned.aspect).toBeLessThan(pinned.aspect);
  });

  it('pinning restores the designed chart height and canvas size', () => {
    const restored = mapPaneLayout(1920, 1080, true);
    expect(restored).toEqual(mapPaneLayout(1920, 1080, true));
    expect(chartHeightForPin(true, 1080)).toBe(pinnedChartHeight(1080));
    expect(chartHeightForPin(false, 1080)).toBe(40);
  });

  it('window size still changes the pane in both pin states', () => {
    const pinnedHd = mapPaneLayout(1920, 1080, true);
    const pinnedSmall = mapPaneLayout(1440, 900, true);
    const unpinnedHd = mapPaneLayout(1920, 1080, false);
    const unpinnedSmall = mapPaneLayout(1440, 900, false);
    expect(pinnedSmall.height).toBeLessThan(pinnedHd.height);
    expect(unpinnedSmall.height).toBeLessThan(unpinnedHd.height);
    expect(unpinnedSmall.height).toBeGreaterThan(pinnedSmall.height);
  });

  it('eases the pin transition from 0 to 1', () => {
    expect(chartPinEase(0)).toBe(0);
    expect(chartPinEase(1)).toBe(1);
    expect(chartPinEase(0.5)).toBeCloseTo(0.5, 5);
  });
});

describe('camera refit follows the pin-driven canvas aspect', () => {
  const pose: [number, number, number] = [-110, 90, 40];
  const target: [number, number, number] = [0, 0, -6];

  it('refits the current view when unpinning makes the pane taller', () => {
    const pinned = mapPaneLayout(1920, 1080, true);
    const unpinned = mapPaneLayout(1920, 1080, false);
    const fitted = refitCameraForAspect(pose, target, 30, pinned.aspect, unpinned.aspect, 16 / 9);
    const before = Math.hypot(pose[0] - target[0], pose[1] - target[1], pose[2] - target[2]);
    const after = Math.hypot(fitted.position[0] - target[0], fitted.position[1] - target[1], fitted.position[2] - target[2]);
    expect(unpinned.aspect).toBeLessThan(16 / 9);
    expect(after).toBeCloseTo(before, 5);
    expect(fitted.fov).toBeGreaterThan(30);
  });

  it('pinning again restores the original framing', () => {
    const pinned = mapPaneLayout(1920, 1080, true);
    const unpinned = mapPaneLayout(1920, 1080, false);
    const opened = refitCameraForAspect(pose, target, 30, pinned.aspect, unpinned.aspect, 16 / 9);
    const restored = refitCameraForAspect(opened.position, target, opened.fov, unpinned.aspect, pinned.aspect, 16 / 9);
    expect(restored.position[0]).toBeCloseTo(pose[0], 6);
    expect(restored.position[1]).toBeCloseTo(pose[1], 6);
    expect(restored.position[2]).toBeCloseTo(pose[2], 6);
    expect(restored.fov).toBeCloseTo(30, 6);
  });

  it('leaves a wide pinned pane at the designed distance', () => {
    const pinned = mapPaneLayout(1920, 1080, true);
    const same = refitCameraForAspect(pose, target, 30, pinned.aspect, pinned.aspect, 16 / 9);
    expect(same.position).toEqual(pose);
    expect(same.fov).toBe(30);
  });
});
