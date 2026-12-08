import { beforeEach, describe, expect, it } from 'vitest';
import { adminFeatures } from './adminFeatures';
import { sceneSettings } from './sceneSettings';

beforeEach(() => {
  adminFeatures.reset();
  sceneSettings.setViewMode('field');
  sceneSettings.releaseHudDim('tour');
});

describe('scene view mode', () => {
  it('starts on the field and toggles each showpiece view on and off, dimming the HUD meanwhile', () => {
    adminFeatures.set('exploded', true);
    expect(sceneSettings.get().viewMode).toBe('field');
    expect(sceneSettings.getHudDimmed()).toBe(false);
    sceneSettings.toggleViewMode('exploded');
    expect(sceneSettings.get().viewMode).toBe('exploded');
    expect(sceneSettings.getHudDimmed()).toBe(true);
    sceneSettings.toggleViewMode('ribbon');
    expect(sceneSettings.get().viewMode).toBe('ribbon');
    expect(sceneSettings.getHudDimmed()).toBe(true);
    sceneSettings.toggleViewMode('ribbon');
    expect(sceneSettings.get().viewMode).toBe('field');
    expect(sceneSettings.getHudDimmed()).toBe(false);
    expect(document.documentElement.dataset.viewMode).toBe('field');
  });

  it('leaves other HUD dim reasons alone when a view closes', () => {
    adminFeatures.set('exploded', true);
    sceneSettings.requestHudDim('tour');
    sceneSettings.setViewMode('exploded');
    sceneSettings.setViewMode('field');
    expect(sceneSettings.getHudDimmed()).toBe(true);
    sceneSettings.releaseHudDim('tour');
    expect(sceneSettings.getHudDimmed()).toBe(false);
  });
});

describe('admin-gated scene settings', () => {
  it('is fixed Night with flows off and no exploded view by default', () => {
    expect(sceneSettings.get().mode).toBe('night');
    expect(sceneSettings.get().flows).toBe(false);
    sceneSettings.setMode('day');
    sceneSettings.setFlows(true);
    sceneSettings.setViewMode('exploded');
    expect(sceneSettings.get()).toMatchObject({ mode: 'night', flows: false, viewMode: 'field' });
    expect(document.documentElement.dataset.timeOfDay).toBe('night');
    expect(document.documentElement.dataset.flows).toBe('off');
  });

  it('Day/Night on lets the mode change; switching it off snaps back to Night', () => {
    adminFeatures.set('dayNight', true);
    sceneSettings.setMode('day');
    expect(sceneSettings.get().mode).toBe('day');
    adminFeatures.set('dayNight', false);
    expect(sceneSettings.get().mode).toBe('night');
  });

  it('Flows on starts the flows; switching it off stops them', () => {
    adminFeatures.set('flows', true);
    expect(sceneSettings.get().flows).toBe(true);
    adminFeatures.set('flows', false);
    expect(sceneSettings.get().flows).toBe(false);
  });

  it('switching Exploded view off while it is open returns to the field', () => {
    adminFeatures.set('exploded', true);
    sceneSettings.setViewMode('exploded');
    expect(sceneSettings.get().viewMode).toBe('exploded');
    adminFeatures.set('exploded', false);
    expect(sceneSettings.get().viewMode).toBe('field');
  });
});
