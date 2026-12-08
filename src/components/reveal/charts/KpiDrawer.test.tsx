import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BASELINE } from '../../../data/defaults';
import type { SceneState } from '../../../scene/ceremonyTimeline';
import { KpiDrawer } from './KpiDrawer';
import { KpiRail } from '../KpiRail';
import { LineChart } from './LineChart';

afterEach(cleanup);
beforeAll(() => {
  // jsdom has no matchMedia (the count-up hook asks for reduced motion).
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

const scene = (patch: Partial<SceneState> = {}) =>
  ({ ...BASELINE, step: 0, gold: 0, agupIgnite: 0, valves: 0, ...patch }) as unknown as SceneState;

describe('KPI drawer and rail (Gulmira, 8 Dec 2026)', () => {
  it('the oil drilldown has no Actual / Target / AGUP target box next to the gauge', () => {
    const { container } = render(<KpiDrawer id="oil" state={scene()} relatedIds={[]} />);
    expect(container.querySelector('.drawer-side')).not.toBeNull();
    expect(container.textContent).toContain('Production versus AGUP target');
    expect(container.querySelector('.oil-compare')).toBeNull();
  });

  it('colours the BSW and salt drilldown red when above the limit, and not when within it', () => {
    const ok = render(<KpiDrawer id="bsw" state={scene()} relatedIds={[]} />);
    expect(ok.container.querySelector('.kpi-drawer')!.classList.contains('alert')).toBe(false);
    expect(ok.container.textContent).toContain('Limit ≤ 0.2');
    ok.unmount();
    const bad = render(<KpiDrawer id="bsw" state={scene({ bsw: 0.31 })} relatedIds={[]} />);
    expect(bad.container.querySelector('.kpi-drawer')!.classList.contains('alert')).toBe(true);
    expect(bad.container.textContent).toContain('Above limit');
    bad.unmount();
    const salt = render(<KpiDrawer id="salt" state={scene({ salt: 410 })} relatedIds={[]} />);
    expect(salt.container.querySelector('.kpi-drawer')!.classList.contains('alert')).toBe(true);
  });

  it('the KPI bar drops the subtext tiles and marks values above their limit', () => {
    const { container } = render(<KpiRail state={scene({ bsw: 0.31, salt: 410 })} />);
    const sub = (id: string) => container.querySelector(`[data-kpi="${id}"] .s`)?.textContent ?? null;
    expect(sub('wells')).toBeNull();
    expect(sub('export')).toBeNull();
    expect(sub('gas')).toBeNull();
    expect(sub('efficiency')).toBeNull();
    expect(sub('bsw')).toBe('Above limit ≤ 0.2');
    expect(sub('salt')).toBe('Above limit ≤ 377');
    expect(container.querySelector('[data-kpi="bsw"]')!.classList.contains('alert')).toBe(true);
    expect(container.querySelector('[data-kpi="salt"]')!.classList.contains('alert')).toBe(true);
    expect(container.querySelector('[data-kpi="oil"]')!.classList.contains('alert')).toBe(false);
    act(() => undefined);
  });

  it('the trend chart marks months above the limit red', () => {
    const points = [0.1, 0.3, 0.15].map((value, i) => ({ label: `M${i}`, value, year: 2026 }));
    const { container } = render(<LineChart points={points} domain={[0, 0.5]} color="#4dd0e1" unit="%" decimals={2} limit={0.2} />);
    const over = [...container.querySelectorAll('circle[data-over-limit="true"]')];
    expect(over).toHaveLength(1);
    expect(over[0].getAttribute('fill')).toBe('#ff3333');
  });
});
