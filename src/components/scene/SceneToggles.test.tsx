// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { adminFeatures } from '../../state/adminFeatures';
import { SceneToggles } from './SceneToggles';
import { AdminMenu } from '../reveal/AdminMenu';

beforeEach(() => {
  localStorage.clear();
  adminFeatures.reset();
});
afterEach(cleanup);

describe('scene controls follow the admin switches', () => {
  it('hides Day/Night, Flows and Exploded view by default; the tour and ribbon controls stay', () => {
    const { container } = render(<SceneToggles />);
    expect(screen.queryByLabelText(/Day\/Night/)).toBeNull();
    expect(screen.queryByLabelText('Flows on/off')).toBeNull();
    expect(container.querySelector('[data-view-control="exploded"]')).toBeNull();
    expect(container.querySelector('[data-field-tour-control]')).not.toBeNull();
    expect(container.querySelector('[data-view-control="ribbon"]')).not.toBeNull();
  });

  it('shows each control when its switch is turned on', () => {
    const { container } = render(<SceneToggles />);
    act(() => adminFeatures.set('dayNight', true));
    expect(screen.queryByLabelText(/Day\/Night/)).not.toBeNull();
    act(() => adminFeatures.set('flows', true));
    expect(screen.queryByLabelText('Flows on/off')).not.toBeNull();
    act(() => adminFeatures.set('exploded', true));
    expect(container.querySelector('[data-view-control="exploded"]')).not.toBeNull();
    act(() => adminFeatures.reset());
    expect(screen.queryByLabelText('Flows on/off')).toBeNull();
  });
});

describe('Admin settings in the three-dot menu', () => {
  it('lists the five switches, all off, and flips them', () => {
    const { container } = render(<AdminMenu />);
    act(() => screen.getByLabelText('Open admin menu').click());
    const section = container.querySelector('[data-admin-settings]')!;
    expect(section.textContent).toContain('Admin settings');
    const labels = ['Exploded view', 'Object drilldown (click to inspect)', 'Day/Night toggle', 'Flows toggle', 'Labels (well and pad names)'];
    for (const l of labels) expect(section.textContent).toContain(l);
    const switches = [...section.querySelectorAll<HTMLElement>('[role="switch"]')];
    expect(switches.map((s) => s.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false', 'false', 'false']);
    act(() => switches[4].click());
    expect(adminFeatures.get().labels).toBe(true);
    act(() => switches[4].click());
    act(() => switches[2].click());
    expect(adminFeatures.get().dayNight).toBe(true);
    expect(switches[2].getAttribute('aria-checked')).toBe('true');
  });
});
