import { WORDING } from '../../data/ceremonyConfig';
import { useDisplayedKpis } from '../../hooks/useDisplayedKpis';
import { useSceneSnapshot } from '../../scene/useSceneClock';
import { AlHarisHomeMark } from '../AlHarisHomeMark';
import { Compass } from './Compass';
import { HeroNumber } from './HeroNumber';
import { KpiRail } from './KpiRail';
import { BottomChartPanel } from './charts/BottomChartPanel';
import { exploreStore, useExploreState } from '../../scene/explore/exploreStore';
import { useTimeOfDay } from '../../state/sceneSettings';
import { useHudAutoDim } from '../../hooks/useHudAutoDim';

export function RevealHud({ interactive = false }: { interactive?: boolean }) {
  const live = useSceneSnapshot();
  const state = useDisplayedKpis(live);
  const { mode } = useTimeOfDay();
  const { kpiId } = useExploreState();
  useHudAutoDim();
  const gold = state.gold > 0.5;
  const heroActive = kpiId === null || kpiId === 'oil';

  return (
    <div className={`reveal-hud ${gold ? 'gold' : ''} ${interactive ? 'interactive' : ''} ${mode === 'day' ? 'day' : ''}`}>
      <div className="reveal-brand">
        <div className="brand-title-row">
          <AlHarisHomeMark size={38} />
          <h1>{WORDING.title}</h1>
        </div>
      </div>
      <Compass />
      <aside className="reveal-right-rail" aria-label="Production KPIs">
        {interactive ? (
          <div
            className={`reveal-hero-card reveal-hero-hit${heroActive ? ' active' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="Oil production trend"
            onClick={() => exploreStore.openKpi('oil')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') exploreStore.openKpi('oil');
            }}
          >
            <HeroNumber state={state} />
          </div>
        ) : (
          <div className="reveal-hero-card">
            <HeroNumber state={state} />
          </div>
        )}
        <div className="reveal-kpi-grid">
          <KpiRail state={state} interactive={interactive} excludeIds={['oil']} />
        </div>
      </aside>
      <BottomChartPanel state={state} interactive={interactive} />
    </div>
  );
}
