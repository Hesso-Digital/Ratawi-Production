/**
 * KPI detail drawer: opens from a KPI tile (or the hero number) in explore
 * mode. Trend charts with commitment / target / limit lines, gauges, and for
 * wells the clickable well status chart. Every chart uses the June 2026 to
 * May 2027 viewer timeline, forecast months in neon magenta (Play / Pause / Live), not the admin ceremony replay.
 */
import { KPIS, isOverLimit, type KpiId } from '../../../data/kpis';
import { KPI_SERIES, TIMELINE_MONTHS, TODAY_INDEX, snapshotAtMonth, valueAt } from '../../../data/series';
import { isAgupOnline } from '../../../data/presets';
import type { Snapshot } from '../../../data/types';
import { asOfStore, useAsOfState } from '../../../data/asOfStore';
import { BUDGET_KBOPD, GAS_MIN_TO_OPERATE_MMSCFD, LIMITS, TARGET_KBOPD } from '../../../data/defaults';
import { useCeremonyStore } from '../../../data/store';
import type { SceneState } from '../../../scene/ceremonyTimeline';
import { exploreStore, useExploreState } from '../../../scene/explore/exploreStore';
import { CountText } from '../../CountText';
import { OilTimeline } from '../OilTimeline';
import { Gauge } from './Gauge';
import { LineChart } from './LineChart';
import { WellStatusChart } from './WellStatusChart';
import { CHART, toneColor } from './palette';
import { useAdminFeatures } from '../../../state/adminFeatures';

const SNAP_KEY: Record<KpiId, keyof Snapshot> = {
  oil: 'oil',
  wells: 'wells',
  export: 'exportKbopd',
  gas: 'gas',
  bsw: 'bsw',
  salt: 'salt',
  efficiency: 'efficiency',
};

const FOCUS: Record<KpiId, { kind: 'asset' | 'preset'; id: string; label: string }> = {
  oil: { kind: 'asset', id: 'cpf1', label: 'Show CPF-1' },
  wells: { kind: 'preset', id: 'agup', label: 'Show AGUP wells' },
  export: { kind: 'asset', id: 'export-line', label: 'Show export line' },
  gas: { kind: 'asset', id: 'ag25', label: 'Show AG-25' },
  bsw: { kind: 'asset', id: 'export-line', label: 'Show export line' },
  salt: { kind: 'asset', id: 'export-line', label: 'Show export line' },
  efficiency: { kind: 'asset', id: 'cpf1', label: 'Show CPF-1' },
};

function Side({ id, state, gold }: { id: KpiId; state: SceneState; gold: boolean }) {
  if (id === 'wells') return <WellStatusChart state={state} />;
  if (id === 'oil') {
    const commitment = state.commitmentKbopd ?? BUDGET_KBOPD;
    const target = state.targetKbopd ?? TARGET_KBOPD;
    return (
      <div className="drawer-side">
        <Gauge
          label="Production versus AGUP target"
          value={state.oil}
          max={130}
          unit="kbopd"
          decimals={1}
          color={gold ? CHART.gold : CHART.cyan}
          ticks={[
            { value: commitment, label: `${commitment}` },
            { value: target, label: `${target}`, gold: true },
          ]}
        />
        {/* No Actual / Target / AGUP target box here: the hero number already shows it (Gulmira, 8 Dec 2026). */}
      </div>
    );
  }
  if (id === 'gas') {
    return (
      <div className="drawer-side">
        <Gauge
          label="Gas to AG-25"
          value={state.gas}
          max={60}
          unit="MMscfd"
          decimals={0}
          color={CHART.gas}
          ticks={[{ value: GAS_MIN_TO_OPERATE_MMSCFD, label: `min ${GAS_MIN_TO_OPERATE_MMSCFD}`, gold: true }]}
        />
        <div className="breakdown">
          <div className={`bd-row ${state.gas >= GAS_MIN_TO_OPERATE_MMSCFD ? 'on' : ''}`}>
            <span>AG-25</span>
            <b>{state.gas >= GAS_MIN_TO_OPERATE_MMSCFD ? 'Operating' : state.gas > 0 ? 'Ramping up' : 'Standby'}</b>
          </div>
        </div>
      </div>
    );
  }
  if (id === 'efficiency') {
    return (
      <div className="drawer-side">
        <Gauge label="Plant efficiency" value={state.efficiency} max={100} unit="%" decimals={1} color={CHART.cyan} />
      </div>
    );
  }
  if (id === 'bsw' || id === 'salt') {
    const limit = LIMITS[id];
    const v = state[id];
    return (
      <div className="drawer-side">
        <Gauge
          label={id === 'bsw' ? 'BSW versus limit' : 'Salt versus limit'}
          value={v}
          max={limit * 1.2}
          unit={id === 'bsw' ? '%' : 'mg/l'}
          decimals={id === 'bsw' ? 2 : 0}
          color={isOverLimit(id, v) ? CHART.red : CHART.cyan}
          ticks={[{ value: limit, label: `limit ${limit}` }]}
        />
        <div className="breakdown">
          <div className={`bd-row on${isOverLimit(id, v) ? ' over' : ''}`}>
            <span>{isOverLimit(id, v) ? 'Above limit by' : 'Headroom to limit'}</span>
            <b>{isOverLimit(id, v) ? ((v - limit) / limit * 100).toFixed(0) : Math.max(0, ((limit - v) / limit) * 100).toFixed(0)}%</b>
          </div>
        </div>
      </div>
    );
  }
  // export
  return (
    <div className="drawer-side">
      <div className="breakdown wide">
        <div className="bd-row on">
          <span>Oil into CPF-1</span>
          <b><CountText value={state.oil} decimals={1} /> kbopd</b>
        </div>
        <div className="bd-row on">
          <span>Oil export, metered</span>
          <b><CountText value={state.exportKbopd} decimals={1} /> kbopd</b>
        </div>
        <div className="bd-row">
          <span>Difference</span>
          <b>{(state.oil - state.exportKbopd).toFixed(1)} kbopd</b>
        </div>
      </div>
    </div>
  );
}

export function KpiDrawer({ id, state, relatedIds }: { id: KpiId; state: SceneState; relatedIds: KpiId[] }) {
  const kpi = KPIS.find((k) => k.id === id)!;
  const series = KPI_SERIES[id];
  const store = useCeremonyStore();
  const drilldown = useAdminFeatures().features.drilldown;
  const pinned = useExploreState().kpiPinned;
  const presets = store.presets;
  const gold = state.gold > 0.5 && (id === 'oil' || id === 'wells');
  const color = toneColor(series.tone, gold);
  const asOf = useAsOfState();
  const oilSeries = id === 'oil';
  const online = isAgupOnline(store.snapshot, presets) || state.step >= 2;
  // Actuals through November, then the six month forecast (see defaults.ts),
  // the same month values the HUD and the 3D ribbon show for each date.
  const months = TIMELINE_MONTHS;
  const values = months.map((_, i) => (snapshotAtMonth(i, presets, online)[SNAP_KEY[id]]));
  const cursor = asOf.index ?? TODAY_INDEX;
  const monthLabel = months[Math.min(months.length - 1, Math.round(cursor))]?.label ?? '';
  const focus = FOCUS[id];
  const overLimit = !!kpi.alert?.(state);
  const limit = id === 'bsw' || id === 'salt' ? LIMITS[id] : undefined;
  const sub = kpi.sub(state);
  const oilRefs = oilSeries
    ? [
        { value: presets.commitmentKbopd, label: `Target ${presets.commitmentKbopd}`, tone: 'commit' as const },
        { value: presets.targetKbopd, label: `AGUP target ${presets.targetKbopd}`, tone: 'target' as const },
      ]
    : series.refs;

  const points = months.map((m, i) => ({ label: m.label, year: m.year, value: values[i] ?? 0, forecast: i > TODAY_INDEX }));

  return (
    <section
      className={`kpi-drawer ${relatedIds.includes(id) ? 'related' : ''}${overLimit ? ' alert' : ''}${pinned ? ' pinned' : ''}`}
      role="dialog"
      aria-label={`${kpi.label} details`}
      data-kpi={id}
      data-pinned={pinned ? 'true' : 'false'}
    >
      <header>
        <div>
          <div className="eyebrow">{kpi.label}</div>
          <div className="big">
            <CountText value={kpi.value(state)} decimals={kpi.decimals} />
            <small>{kpi.unit}</small>
            {sub ? <span className="sub">{sub}</span> : null}
          </div>
        </div>
        <div className="drawer-actions">
          {focus.kind === 'asset' && !drilldown ? null : (
            <button
              type="button"
              className="chip"
              onClick={() => (focus.kind === 'asset' ? exploreStore.inspect(focus.id) : exploreStore.flyToPreset(focus.id))}
            >
              {focus.label}
            </button>
          )}
          <button
            type="button"
            className={`drawer-pin${pinned ? ' on' : ''}`}
            aria-pressed={pinned}
            aria-label={pinned ? 'Unpin chart' : 'Pin chart'}
            title={pinned ? 'Unpin: the chart closes again when idle or when moving to another view' : 'Pin: keep this chart open while moving around the map'}
            onClick={() => {
              exploreStore.setKpiPinned(!pinned);
              exploreStore.touch();
            }}
          >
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
          </button>
          <button type="button" className="explore-close" aria-label="Close" onClick={() => exploreStore.openKpi(null)}>
            ×
          </button>
        </div>
      </header>
      <div className="drawer-body">
        <div className="drawer-chart">
          <div className="drawer-title">
            June 2026 to May 2027 <span className="forecast-chip">Forecast Dec to May</span>
          </div>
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
            onHover={(i) => {
              exploreStore.touch();
              if (i != null) asOfStore.setIndex(i);
            }}
          />
          {oilSeries ? <OilTimeline compact /> : (
          <div className="scrubber">
            <input
              type="range"
              min={0}
              max={months.length - 1}
              step={0.01}
              value={Math.min(months.length - 1, cursor)}
              aria-label="Month"
              onChange={(e) => {
                asOfStore.setIndex(Number(e.target.value));
                exploreStore.touch();
              }}
            />
            <div className="scrub-read">
              <b>{monthLabel}</b> {valueAt(values, cursor).toFixed(kpi.decimals)} {kpi.unit}
              {asOf.index != null ? (
                <button type="button" className="link" onClick={() => asOfStore.live()}>
                  Live
                </button>
              ) : null}
            </div>
          </div>
          )}
        </div>
        <Side id={id} state={state} gold={gold} />
      </div>
    </section>
  );
}
