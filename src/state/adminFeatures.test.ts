import { beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_FEATURE_DEFAULTS, ADMIN_FEATURE_KEYS, ADMIN_FEATURE_LABELS, adminFeatures } from './adminFeatures';
import { exploreStore } from '../scene/explore/exploreStore';

beforeEach(() => {
  localStorage.clear();
  adminFeatures.reset();
  exploreStore.reset();
});

describe('admin features', () => {
  it('has five switches, labelled for the menu, all off by default', () => {
    expect(ADMIN_FEATURE_KEYS).toEqual(['exploded', 'drilldown', 'dayNight', 'flows', 'labels']);
    expect(Object.values(ADMIN_FEATURE_LABELS)).toEqual([
      'Exploded view',
      'Object drilldown (click to inspect)',
      'Day/Night toggle',
      'Flows toggle',
      'Labels (well names)',
    ]);
    expect(adminFeatures.get()).toEqual({ exploded: false, drilldown: false, dayNight: false, flows: false, labels: false });
    expect(ADMIN_FEATURE_DEFAULTS).toEqual(adminFeatures.get());
  });

  it('toggles one switch at a time and persists to localStorage', () => {
    adminFeatures.toggle('dayNight');
    expect(adminFeatures.get()).toEqual({ exploded: false, drilldown: false, dayNight: true, flows: false, labels: false });
    expect(JSON.parse(localStorage.getItem('ratawi.adminFeatures.v1')!)).toMatchObject({ dayNight: true, flows: false, labels: false });
    adminFeatures.toggle('dayNight');
    expect(adminFeatures.get().dayNight).toBe(false);
  });

  it('reloads saved choices and ignores junk', () => {
    localStorage.setItem('ratawi.adminFeatures.v1', JSON.stringify({ exploded: true, flows: 'yes', extra: 1 }));
    adminFeatures.reload();
    expect(adminFeatures.get()).toEqual({ exploded: true, drilldown: false, dayNight: false, flows: false, labels: false });
    localStorage.setItem('ratawi.adminFeatures.v1', '{not json');
    adminFeatures.reload();
    expect(adminFeatures.get()).toEqual(ADMIN_FEATURE_DEFAULTS);
  });

  it('notifies subscribers only on change', () => {
    let n = 0;
    const off = adminFeatures.subscribe(() => n++);
    adminFeatures.set('flows', false);
    expect(n).toBe(0);
    adminFeatures.set('flows', true);
    expect(n).toBe(1);
    off();
  });
});

describe('object drilldown switch', () => {
  it('blocks click-to-inspect while off and allows it when on', () => {
    exploreStore.inspect('cpf1');
    expect(exploreStore.get().selectedId).toBeNull();
    expect(exploreStore.get().fly).toBeNull();
    adminFeatures.set('drilldown', true);
    exploreStore.inspect('cpf1');
    expect(exploreStore.get().selectedId).toBe('cpf1');
    expect(exploreStore.get().fly).toMatchObject({ kind: 'asset', id: 'cpf1' });
  });

  it('switching it off closes an open detail panel', () => {
    adminFeatures.set('drilldown', true);
    exploreStore.inspect('cpf1');
    exploreStore.hover('cpf1');
    adminFeatures.set('drilldown', false);
    expect(exploreStore.get().selectedId).toBeNull();
  });

  it('camera jumps still work with drilldown off', () => {
    exploreStore.flyToPreset('agup');
    expect(exploreStore.get().fly).toMatchObject({ kind: 'preset', id: 'agup' });
  });
});

describe('name labels with drilldown off', () => {
  it('hover is kept (it only shows a name), click pins a name label but opens nothing', () => {
    exploreStore.hover('well-RT-13');
    expect(exploreStore.get().hoveredId).toBe('well-RT-13');
    exploreStore.inspect('well-RT-13');
    expect(exploreStore.get().selectedId).toBeNull();
    expect(exploreStore.get().fly).toBeNull();
    expect(exploreStore.get().labelId).toBe('well-RT-13');
    exploreStore.inspect('well-RT-68');
    expect(exploreStore.get().labelId).toBe('well-RT-68');
    exploreStore.inspect('well-RT-68');
    expect(exploreStore.get().labelId).toBeNull();
  });

  it('a click on a plant does not pin a label while drilldown is off', () => {
    exploreStore.inspect('cpf1');
    expect(exploreStore.get().labelId).toBeNull();
    expect(exploreStore.get().selectedId).toBeNull();
  });

  it('turning drilldown on drops the pinned label and the full popup takes over', () => {
    exploreStore.inspect('well-RT-13');
    adminFeatures.set('drilldown', true);
    expect(exploreStore.get().labelId).toBeNull();
    exploreStore.inspect('well-RT-13');
    expect(exploreStore.get().selectedId).toBe('well-RT-13');
  });

  it('the Labels switch is off by default and persists', () => {
    expect(adminFeatures.get().labels).toBe(false);
    adminFeatures.set('labels', true);
    expect(JSON.parse(localStorage.getItem('ratawi.adminFeatures.v1')!).labels).toBe(true);
  });
});
