import { describe, expect, it } from 'vitest';
import { ALL_ASSETS, WELL_ASSETS, assetById } from './assets';
import { NAMED_ASSETS, labelText } from './NameLabels';
import type { SceneState } from '../ceremonyTimeline';


describe('well assets and labels (connected / not connected)', () => {
  it('has no pad assets', () => {
    expect(ALL_ASSETS.filter((a) => a.id.startsWith('pad-'))).toHaveLength(0);
    expect(WELL_ASSETS).toHaveLength(55);
    expect(NAMED_ASSETS).toHaveLength(55 + 8);
  });

  it('says Not connected for an existing not connected well and adds no approximate note for file wells', () => {
    const a = WELL_ASSETS.find((x) => x.role.startsWith('Well not connected') && !x.role.includes('approximate'))!;
    const s = { agupIgnite: 0, wells: 25 } as SceneState;
    expect(a.status(s)).toEqual({ label: 'Not connected', tone: 'standby' });
    expect(labelText(a, s)).toMatchObject({ note: 'not connected', tone: 'red' });
  });

  it('marks approximate wells in the label and the role', () => {
    const a = assetById('well-RT-10')!;
    const s = { agupIgnite: 0, wells: 25 } as SceneState;
    expect(a.role).toContain('approximate location');
    expect(labelText(a, s).note).toBe('connected · approx. location');
    expect(labelText(a, s).tone).toBe('amber');
  });

  it('AGUP wells are Not connected before the switch and Connected after', () => {
    const a = assetById('well-RT-68')!;
    expect(a.status({ agupIgnite: 0, wells: 25 } as SceneState).label).toBe('Not connected');
    expect(a.status({ agupIgnite: 1, wells: 25 } as SceneState).label).toBe('Connecting');
    expect(a.status({ agupIgnite: 2, wells: 32 } as SceneState).label).toBe('Connected');
    expect(labelText(a, { agupIgnite: 0, wells: 25 } as SceneState).tone).toBe('red');
  });
});
