import { describe, expect, it } from 'vitest';
import { ALL_ASSETS, assetById, padLetter } from './assets';

describe('AGUP 2 pad hover letters', () => {
  const pads = ALL_ASSETS.filter((a) => a.id.startsWith('pad-'));

  it('gives each of the 13 pads a hoverable asset with its letter C to O', () => {
    expect(pads).toHaveLength(13);
    expect(pads.map((a) => padLetter(a)).sort()).toEqual('CDEFGHIJKLMNO'.split(''));
  });

  it('hit volumes exist for pads, so hover uses the same pointer path as CPF-1 / AG-25', () => {
    for (const a of pads) {
      expect(a.hit.type).toBe('cylinder');
      expect(assetById(a.id)).toBe(a);
    }
  });

  it('shows no letter for CPF-1, AG-25, wells or nothing hovered', () => {
    expect(padLetter(undefined)).toBeNull();
    for (const a of ALL_ASSETS.filter((x) => !x.id.startsWith('pad-'))) expect(padLetter(a)).toBeNull();
  });
});
