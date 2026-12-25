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

export function BottomChartPanel({
  state,
  interactive = false,
}: {
  state: SceneState;
  interactive?: boolean;
}) {
  const { kpiId } = useExploreState();
  const id: KpiId = kpiId ?? 'oil';
  const kpi = KPIS.find((k) => k.id === id) ?? KPIS[0];
  const series = KPI_SERIES[id];
  const store = useCeremonyStore();
  const presets = store.presets;
  const gold = state.gold > 0.5 && (id === 'oil' || id === 'wells');
  const color = toneColor(series.tone, gold);
  const asOf = useAsOfState();
  const oilSeries = id === 'oil';
  const online = isAgupOnline(store.snapshot, presets) || state.step >= 2;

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

  return (
    <section
      className={`reveal-bottom-chart${overLimit ? ' alert' : ''}`}
      aria-label={`${kpi.label} trend chart`}
      data-kpi={id}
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
          {!oilSeries && interactive ? (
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
