import { describe, expect, it } from 'vitest';
import { ALL_ASSETS, WELL_ASSETS, assetById } from './assets';
import { NAMED_ASSETS, labelText } from './NameLabels';
import type { SceneState } from '../ceremonyTimeline';

describe('well assets and labels (every well looks and reads the same)', () => {
  it('has no pad assets and no DD disposal wells', () => {
    expect(ALL_ASSETS.filter((a) => a.id.startsWith('pad-'))).toHaveLength(0);
    expect(ALL_ASSETS.filter((a) => a.id.startsWith('dd-'))).toHaveLength(0);
    expect(WELL_ASSETS).toHaveLength(55);
    expect(NAMED_ASSETS).toHaveLength(55);
  });

  it('the hover label is just the name: no status, no red, no approximate note', () => {
    for (const id of ['well-RT-13', 'well-RT-02', 'well-RT-10', 'well-RT-68']) {
      const a = assetById(id)!;
      expect(labelText(a)).toEqual({ name: a.name });
    }
    expect(assetById('well-RT-10')!.role).not.toMatch(/approx/i);
  });

  it('existing wells read Online; AGUP wells are Ready, Opening, then Online', () => {
    const s0 = { agupIgnite: 0, wells: 25 } as SceneState;
    expect(assetById('well-RT-13')!.status(s0)).toEqual({ label: 'Online', tone: 'ok' });
    const a = assetById('well-RT-68')!;
    expect(a.status(s0).label).toBe('Ready');
    expect(a.status({ agupIgnite: 1, wells: 25 } as SceneState).label).toBe('Opening');
    expect(a.status({ agupIgnite: 2, wells: 32 } as SceneState).label).toBe('Online');
  });
});
