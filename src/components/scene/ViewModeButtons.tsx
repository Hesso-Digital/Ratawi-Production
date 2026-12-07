/**
 * 3D production ribbon button, in the compass button group. Pressing it again
 * returns to the field. (The exploded layers view was cut on 7 Dec 2026.)
 */
import { useViewMode } from '../../state/sceneSettings';
import '../../styles/showpiece.css';

function RibbonIcon() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
      <path d="M3 19c3-1 4-8 7-8s3 4 6 4 3-8 5-10" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M3 21h18" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" opacity={0.6} />
    </svg>
  );
}

export function ViewModeButtons() {
  const { viewMode, toggleViewMode } = useViewMode();
  return (
    <>
      <button
        type="button"
        className="scene-toggle"
        data-view-control="ribbon"
        aria-label={viewMode === 'ribbon' ? 'Close production ribbon view' : 'Production ribbon view'}
        aria-pressed={viewMode === 'ribbon'}
        data-state={viewMode === 'ribbon' ? 'active' : undefined}
        title="Production ribbon"
        onClick={() => toggleViewMode('ribbon')}
      >
        <RibbonIcon />
      </button>
    </>
  );
}
