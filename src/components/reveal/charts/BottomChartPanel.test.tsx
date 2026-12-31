import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BOTTOM_CHART_OIL_ONLY } from '../../../config';
import { BASELINE } from '../../../data/defaults';
import type { SceneState } from '../../../scene/ceremonyTimeline';
import { exploreStore } from '../../../scene/explore/exploreStore';
import { BottomChartPanel } from './BottomChartPanel';

afterEach(cleanup);
beforeEach(() => {
  exploreStore.reset();
  delete document.documentElement.dataset.bottomChart;
});
beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

const scene = (patch: Partial<SceneState> = {}) =>
  ({ ...BASELINE, step: 0, gold: 0, agupIgnite: 0, valves: 0, ...patch }) as unknown as SceneState;

describe('bottom chart pin and oil-only series (Gulmira, 31 Dec 2026)', () => {
  it('loads pinned with the oil production chart visible', () => {
    const { container } = render(<BottomChartPanel state={scene()} interactive />);
    const chart = container.querySelector('.reveal-bottom-chart')!;
    expect(chart.getAttribute('data-pinned')).toBe('true');
    expect(chart.getAttribute('data-kpi')).toBe('oil');
    expect(chart.classList.contains('unpinned')).toBe(false);
    expect(container.querySelector('.bottom-chart-body')).not.toBeNull();
    expect(screen.getByLabelText('Unpin chart')).toBeTruthy();
    expect(document.documentElement.dataset.bottomChart).toBe('pinned');
  });

  it('unpinning collapses the chart to a handle and pinning restores it', () => {
    const { container } = render(<BottomChartPanel state={scene()} interactive />);
    act(() => screen.getByLabelText('Unpin chart').click());
    const collapsed = container.querySelector('.reveal-bottom-chart')!;
    expect(collapsed.getAttribute('data-pinned')).toBe('false');
    expect(collapsed.classList.contains('unpinned')).toBe(true);
    expect(container.querySelector('.bottom-chart-body')).toBeNull();
    expect(container.textContent).toContain('Oil production trend');
    expect(document.documentElement.dataset.bottomChart).toBe('unpinned');
    expect(exploreStore.get().bottomChartPinned).toBe(false);

    act(() => screen.getByLabelText('Pin chart').click());
    const restored = container.querySelector('.reveal-bottom-chart')!;
    expect(restored.getAttribute('data-pinned')).toBe('true');
    expect(container.querySelector('.bottom-chart-body')).not.toBeNull();
    expect(exploreStore.get().bottomChartPinned).toBe(true);
  });

  it('the handle label also pins the chart back', () => {
    const { container } = render(<BottomChartPanel state={scene()} interactive />);
    act(() => exploreStore.setBottomChartPinned(false));
    act(() => screen.getByText('Oil production trend').click());
    expect(container.querySelector('.reveal-bottom-chart')!.getAttribute('data-pinned')).toBe('true');
    expect(exploreStore.get().bottomChartPinned).toBe(true);
  });

  it('keeps the bottom chart on oil after a non-oil KPI is opened, and drops the Oil production back button', () => {
    const { container } = render(<BottomChartPanel state={scene()} interactive />);
    act(() => exploreStore.openKpi('wells'));
    const chart = container.querySelector('.reveal-bottom-chart')!;
    if (BOTTOM_CHART_OIL_ONLY) {
      expect(chart.getAttribute('data-kpi')).toBe('oil');
      expect(container.querySelector('.bottom-chart-title')!.textContent).toBe('Oil production');
      expect(screen.queryByRole('button', { name: 'Oil production' })).toBeNull();
    } else {
      expect(chart.getAttribute('data-kpi')).toBe('wells');
      expect(screen.getByRole('button', { name: 'Oil production' })).toBeTruthy();
    }
    act(() => exploreStore.openKpi('gas'));
    if (BOTTOM_CHART_OIL_ONLY) {
      expect(container.querySelector('.reveal-bottom-chart')!.getAttribute('data-kpi')).toBe('oil');
    }
  });
});
