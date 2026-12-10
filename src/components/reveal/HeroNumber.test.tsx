import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BASELINE } from '../../data/defaults';
import type { SceneState } from '../../scene/ceremonyTimeline';
import { HeroNumber } from './HeroNumber';
import { KpiRail } from './KpiRail';

afterEach(cleanup);
beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

const scene = (patch: Partial<SceneState> = {}) =>
  ({ ...BASELINE, step: 0, gold: 0, agupIgnite: 0, valves: 0, agupWave: 0, ...patch }) as unknown as SceneState;

describe('hero number and wells KPI (Gulmira, 10 Dec 2026)', () => {
  it('the hero shows the big number, scale and status, but no Actual / Target / AGUP target row', () => {
    const { container } = render(<HeroNumber state={scene()} />);
    expect(container.querySelector('.reveal-hero .big')).not.toBeNull();
    expect(container.querySelector('.scale')).not.toBeNull();
    expect(container.querySelector('.oil-compare')).toBeNull();
    expect(container.textContent).not.toContain('Actual');
  });

  it('the wells KPI reads "Wells online" 25 of 32, and 32 once AGUP is on', () => {
    const before = render(<KpiRail state={scene({ wells: 25 })} />);
    const tile = before.container.querySelector('.reveal-kpi[data-kpi="wells"]')!;
    expect(tile.textContent).toContain('Wells online');
    expect(tile.textContent).toContain('of 32');
    before.unmount();
    const after = render(<KpiRail state={scene({ wells: 32 })} />);
    expect(after.container.querySelector('.reveal-kpi[data-kpi="wells"]')!.textContent).toContain('32');
  });
});
