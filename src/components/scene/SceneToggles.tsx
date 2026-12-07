/**
 * Discreet icon buttons beside the compass: the field tour Play / Stop
 * control and the production ribbon view. The look is fixed Night with flows
 * always on, so there are no Day / Night or Flows toggles.
 */
import { useFieldTour } from '../../scene/explore/fieldTour';
import '../../styles/sceneToggles.css';
import { ViewModeButtons } from './ViewModeButtons';

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
      <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} aria-hidden="true">
      <rect x="6.5" y="6.5" width="11" height="11" rx="1.4" fill="currentColor" />
    </svg>
  );
}

export function SceneToggles() {
  const { playing, caption, toggle: toggleTour } = useFieldTour();
  const tourLabel = playing ? 'Stop field tour and timeline' : 'Play field tour and production timeline';
  return (
    <>
    <div className="scene-toggles" role="group" aria-label="Scene view">
      <button
        type="button"
        className="scene-toggle"
        data-field-tour-control=""
        aria-label={tourLabel}
        aria-pressed={playing}
        title="Field tour"
        onClick={toggleTour}
      >
        {playing ? <StopIcon /> : <PlayIcon />}
      </button>
      <ViewModeButtons />
    </div>
    {caption ? (
      <div className="field-tour-caption" aria-live="polite">
        {caption}
      </div>
    ) : null}
    </>
  );
}
