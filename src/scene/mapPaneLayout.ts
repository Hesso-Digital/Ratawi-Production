/**
 * Hall map pane geometry for the 25 Dec right-rail layout.
 * Matches the CSS custom properties in rightLayout.css so pin state can
 * drive canvas size in tests without reading computed styles.
 */

export const BOTTOM_CHART_PIN_MS = 350;
export const COLLAPSED_CHART_H = 40;

export type MapPaneLayout = {
  pad: number;
  gap: number;
  headerH: number;
  rightW: number;
  chartH: number;
  width: number;
  height: number;
  aspect: number;
};

function clamp(min: number, value: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Designed chart height while the bottom trend chart is pinned. */
export function pinnedChartHeight(viewportH: number): number {
  return clamp(176, 0.205 * viewportH, 214);
}

export function chartHeightForPin(pinned: boolean, viewportH: number): number {
  return pinned ? pinnedChartHeight(viewportH) : COLLAPSED_CHART_H;
}

export function mapPaneLayout(viewportW: number, viewportH: number, pinned: boolean): MapPaneLayout {
  const pad = clamp(12, 0.0115 * viewportW, 20);
  const gap = clamp(10, 0.009 * viewportW, 14);
  const headerH = clamp(56, 0.058 * viewportH, 68);
  const rightW = clamp(390, 0.265 * viewportW, 476);
  const chartH = chartHeightForPin(pinned, viewportH);
  const width = Math.max(1, viewportW - pad - (rightW + pad + gap));
  const height = Math.max(1, viewportH - headerH - (chartH + pad + gap));
  return { pad, gap, headerH, rightW, chartH, width, height, aspect: width / height };
}

/** Ease chart height from `from` to `to` over the pin transition (smoothstep). */
export function chartPinEase(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}
