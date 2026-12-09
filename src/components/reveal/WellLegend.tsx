import { DRAWN_WELL_COUNT } from '../../data/field';
import type { SceneState } from '../../scene/ceremonyTimeline';

/**
 * Map key for the wells (Gulmira, 9 Dec 2026): a gold marker with a gathering
 * line to CPF-1 means Connected; a grey marker with a red pin and no line
 * means Not connected. The counts follow the Wells connected KPI, so the AGUP
 * switch moves wells from one row to the other.
 */
export function WellLegend({ state }: { state: SceneState }) {
  const connected = Math.round(state.wells);
  const notConnected = Math.max(0, DRAWN_WELL_COUNT - connected);
  return (
    <div className="well-legend" role="group" aria-label="Well status legend">
      <div className="well-legend-row" data-legend="connected">
        <svg width="38" height="14" viewBox="0 0 38 14" aria-hidden="true">
          <line x1="14" y1="7" x2="38" y2="7" stroke="#ffc247" strokeWidth="1.6" strokeDasharray="3 3" />
          <circle cx="7" cy="7" r="5" fill="#ffc247" stroke="#ffe6a3" strokeWidth="1.2" />
        </svg>
        <span className="lbl">Connected</span>
        <b>{connected}</b>
      </div>
      <div className="well-legend-row" data-legend="not-connected">
        <svg width="38" height="14" viewBox="0 0 38 14" aria-hidden="true">
          <circle cx="7" cy="7" r="5" fill="#6b7178" stroke="#ff4a4a" strokeWidth="1.6" />
        </svg>
        <span className="lbl">Not connected</span>
        <b>{notConnected}</b>
      </div>
    </div>
  );
}
