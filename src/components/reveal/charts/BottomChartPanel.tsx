import { useEffect, useRef } from 'react';
import { BOTTOM_CHART_OIL_ONLY } from '../../../config';
import { KPIS, type KpiId } from '../../../data/kpis';
import { KPI_SERIES, TIMELINE_MONTHS, TODAY_INDEX, snapshotAtMonth, valueAt } from '../../../data/series';
import { isAgupOnline } from '../../../data/presets';
import type { Snapshot } from '../../../data/types';
import { asOfStore, TIMELINE_LAST_INDEX, useAsOfState } from '../../../data/asOfStore';
import { LIMITS } from '../../../data/defaults';
import { useCeremonyStore } from '../../../data/store';
import type { SceneState } from '../../../scene/ceremonyTimeline';
import { exploreStore, useExploreState } from '../../../scene/explore/exploreStore';
import { fieldTour } from '../../../scene/explore/fieldTour';
import { prefersReducedMotion } from '../../../scene/explore/areas';
import { BOTTOM_CHART_PIN_MS, chartHeightForPin, chartPinEase } from '../../../scene/mapPaneLayout';
import { CountText } from '../../CountText';
import { LineChart } from './LineChart';
import { toneColor } from './palette';

const SNAP_KEY: Record<KpiId, keyof Snapshot> = {
  oil: 'oil',
  wells: 'wells',
  export: 'exportKbopd',
  gas: 'gas',
  bsw: 'bsw',
  salt: 'salt',
  efficiency: 'efficiency',
};

function scrubAsOf(index: number) {
  if (fieldTour.get().playing) fieldTour.stop({ restoreLive: false });
  asOfStore.setIndex(index);
}

function PinIcon({ pinned }: { pinned: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">
      {pinned ? (
        <path
          d="M14.5 3.5 20.5 9.5 17.8 10.3 14.6 13.5 14.2 17.2 12.7 18.7 9.2 15.2 4.5 19.9 4.1 19.5 8.8 14.8 5.3 11.3 6.8 9.8 10.5 9.4 13.7 6.2Z"
          fill="currentColor"
        />
      ) : (
        <path
          d="M14.5 3.5 20.5 9.5 17.8 10.3 14.6 13.5 14.2 17.2 12.7 18.7 9.2 15.2 4.5 19.9 4.1 19.5 8.8 14.8 5.3 11.3 6.8 9.8 10.5 9.4 13.7 6.2Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function ChartPinButton({ pinned }: { pinned: boolean }) {
  return (
    <button
      type="button"
      className={`drawer-pin${pinned ? ' on' : ''}`}
      aria-pressed={pinned}
      aria-label={pinned ? 'Unpin chart' : 'Pin chart'}
      title={pinned ? 'Unpin: collapse the chart so the map can use the space' : 'Pin: keep the oil production chart visible'}
      onClick={(e) => {
        e.stopPropagation();
        exploreStore.setBottomChartPinned(!pinned);
        exploreStore.touch();
      }}
    >
      <PinIcon pinned={pinned} />
    </button>
  );
}

export function BottomChartPanel({
  state,
  interactive = false,
}: {
  state: SceneState;
  interactive?: boolean;
}) {
  const { kpiId, bottomChartPinned } = useExploreState();
  const id: KpiId = BOTTOM_CHART_OIL_ONLY ? 'oil' : (kpiId ?? 'oil');
  const kpi = KPIS.find((k) => k.id === id) ?? KPIS[0];
  const series = KPI_SERIES[id];
  const store = useCeremonyStore();
  const presets = store.presets;
  const gold = state.gold > 0.5 && (id === 'oil' || id === 'wells');
  const color = toneColor(series.tone, gold);
  const asOf = useAsOfState();
  const oilSeries = id === 'oil';
  const online = isAgupOnline(store.snapshot, presets) || state.step >= 2;
  const pinReady = useRef(false);
  const pinFrame = useRef(0);
  const pinTimer = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    const applyDataset = () => {
      root.dataset.bottomChart = bottomChartPinned ? 'pinned' : 'unpinned';
    };
    const clearInlineChartH = () => {
      root.style.removeProperty('--layout-chart-h');
    };
    const stopPinAnim = () => {
      cancelAnimationFrame(pinFrame.current);
      window.clearTimeout(pinTimer.current);
    };

    if (!pinReady.current) {
      pinReady.current = true;
      applyDataset();
      return;
    }

    const chart = document.querySelector('.reveal-bottom-chart');
    const from = chart?.getBoundingClientRect().height || chartHeightForPin(!bottomChartPinned, window.innerHeight);
    // Hold the current pixel height before the dataset swap so the pane does not jump.
    root.style.setProperty('--layout-chart-h', `${from}px`);
    applyDataset();
    const duration = prefersReducedMotion() ? 0 : BOTTOM_CHART_PIN_MS;
    const start = performance.now();

    const tick = (now: number) => {
      const t = duration <= 0 ? 1 : Math.min(1, (now - start) / duration);
      const to = chartHeightForPin(bottomChartPinned, window.innerHeight);
      const height = from + (to - from) * chartPinEase(t);
      root.style.setProperty('--layout-chart-h', `${height}px`);
      if (t < 1) {
        pinFrame.current = requestAnimationFrame(tick);
        return;
      }
      stopPinAnim();
      clearInlineChartH();
    };

    stopPinAnim();
    if (duration <= 0) tick(start);
    else {
      pinFrame.current = requestAnimationFrame(tick);
      pinTimer.current = window.setTimeout(() => tick(start + duration), duration + 48);
    }

    return () => {
      stopPinAnim();
    };
  }, [bottomChartPinned]);

  useEffect(
    () => () => {
      cancelAnimationFrame(pinFrame.current);
      window.clearTimeout(pinTimer.current);
      delete document.documentElement.dataset.bottomChart;
      document.documentElement.style.removeProperty('--layout-chart-h');
    },
    [],
  );

  const months = TIMELINE_MONTHS;
  const values = months.map((_, i) => snapshotAtMonth(i, presets, online)[SNAP_KEY[id]]);
  const cursor = asOf.index ?? TODAY_INDEX;
  const live = asOf.index == null;
  const month = months[Math.min(months.length - 1, Math.round(cursor))];
  const overLimit = !!kpi.alert?.(state);
  const limit = id === 'bsw' || id === 'salt' ? LIMITS[id] : undefined;

  const oilRefs = oilSeries
    ? [
        { value: presets.commitmentKbopd, label: `Target ${presets.commitmentKbopd}`, tone: 'commit' as const },
        { value: presets.targetKbopd, label: `AGUP target ${presets.targetKbopd}`, tone: 'target' as const },
      ]
    : series.refs;

  const points = months.map((m, i) => ({
    label: m.label,
    year: m.year,
    value: values[i] ?? 0,
    forecast: i > TODAY_INDEX,
  }));

  if (!bottomChartPinned) {
    return (
      <section
        className="reveal-bottom-chart unpinned"
        aria-label="Oil production trend chart, unpinned"
        data-kpi={id}
        data-pinned="false"
      >
        <div className="bottom-chart-handle">
          <ChartPinButton pinned={false} />
          <button
            type="button"
            className="bottom-chart-handle-restore"
            onClick={() => {
              exploreStore.setBottomChartPinned(true);
              exploreStore.touch();
            }}
          >
            <span className="bottom-chart-handle-label">Oil production trend</span>
            <span className="bottom-chart-handle-hint">Pin to show</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`reveal-bottom-chart${overLimit ? ' alert' : ''}`}
      aria-label={`${kpi.label} trend chart`}
      data-kpi={id}
      data-pinned="true"
    >
      <div className="bottom-chart-head">
        <div className="bottom-chart-meta">
          <span className="bottom-chart-title">{kpi.label}</span>
          <span className="bottom-chart-val">
            <CountText value={kpi.value(state)} decimals={kpi.decimals} />
            <small>{kpi.unit}</small>
          </span>
          <span className="bottom-chart-range">
            June 2026 to May 2027
            <span className="forecast-chip">Forecast Dec to May</span>
          </span>
          <span className="bottom-chart-legend" aria-hidden="true">
            <span><i className="actual" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />Actual</span>
            <span><i className="forecast" />Forecast</span>
          </span>
        </div>
        <div className="bottom-chart-controls">
          {!BOTTOM_CHART_OIL_ONLY && !oilSeries && interactive ? (
            <button
              type="button"
              className="chip"
              onClick={() => exploreStore.openKpi(null)}
            >
              Oil production
            </button>
          ) : null}
          <span className="bottom-chart-readout">
            <b>{live ? 'Live' : `${month?.label ?? ''} ${month?.year ?? ''}`}</b>
            {!live ? ` · ${valueAt(values, cursor).toFixed(kpi.decimals)} ${kpi.unit}` : null}
          </span>
          {interactive ? (
            <div className="bottom-chart-btns">
              {asOf.playing ? (
                <button type="button" className="chip" onClick={() => asOfStore.pause()}>
                  Pause
                </button>
              ) : (
                <button type="button" className="chip" onClick={() => asOfStore.play()}>
                  Play
                </button>
              )}
              <button
                type="button"
                className={`chip${live ? ' on' : ''}`}
                onClick={() => asOfStore.live()}
              >
                Live
              </button>
            </div>
          ) : null}
          <ChartPinButton pinned />
        </div>
      </div>
      <div className="bottom-chart-body">
        <LineChart
          points={points}
          domain={oilSeries ? [0, 140] : series.domain}
          refs={oilRefs}
          color={color}
          unit={kpi.unit}
          decimals={kpi.decimals}
          cursor={cursor}
          forecastFrom={TODAY_INDEX}
          limit={limit}
          width={1440}
          height={128}
          hideLegend
          onHover={
            interactive
              ? (i) => {
                  exploreStore.touch();
                  if (i != null) scrubAsOf(i);
                }
              : undefined
          }
        />
      </div>
      {interactive ? (
        <div className="bottom-chart-scrub">
          <input
            type="range"
            min={0}
            max={TIMELINE_LAST_INDEX}
            step={0.01}
            value={Math.min(TIMELINE_LAST_INDEX, cursor)}
            aria-label="Production date"
            onPointerDown={() => scrubAsOf(cursor)}
            onChange={(e) => {
              scrubAsOf(Number(e.target.value));
              exploreStore.touch();
            }}
          />
        </div>
      ) : null}
    </section>
  );
}
