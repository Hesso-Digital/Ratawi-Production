import { describe, expect, it } from 'vitest';
import { sceneSettings } from './sceneSettings';

describe('scene view mode', () => {
  it('is fixed on Night with flows always on, and there is no exploded view', () => {
    const s = sceneSettings as unknown as Record<string, unknown>;
    expect(sceneSettings.get().mode).toBe('night');
    expect(sceneSettings.get().flows).toBe(true);
    for (const k of ['setMode', 'toggle', 'setFlows', 'toggleFlows']) expect(s[k], k).toBeUndefined();
  });

  it('starts on the field and toggles the ribbon view on and off, dimming the HUD meanwhile', () => {
    expect(sceneSettings.get().viewMode).toBe('field');
    expect(sceneSettings.getHudDimmed()).toBe(false);
    sceneSettings.toggleViewMode('ribbon');
    expect(sceneSettings.get().viewMode).toBe('ribbon');
    expect(sceneSettings.getHudDimmed()).toBe(true);
    sceneSettings.toggleViewMode('ribbon');
    expect(sceneSettings.get().viewMode).toBe('field');
    expect(sceneSettings.getHudDimmed()).toBe(false);
    expect(document.documentElement.dataset.viewMode).toBe('field');
  });

  it('leaves other HUD dim reasons alone when a view closes', () => {
    sceneSettings.requestHudDim('tour');
    sceneSettings.setViewMode('ribbon');
    sceneSettings.setViewMode('field');
    expect(sceneSettings.getHudDimmed()).toBe(true);
    sceneSettings.releaseHudDim('tour');
    expect(sceneSettings.getHudDimmed()).toBe(false);
  });
});
