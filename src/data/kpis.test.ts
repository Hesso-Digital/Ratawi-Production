import { describe, expect, it } from 'vitest';
import { BASELINE, LIMITS, STEP_2 } from './defaults';
import { KPIS, isOverLimit } from './kpis';
import { tagStyleForDistance, nameLabelStyleForDistance } from '../scene/look/tagStyle';

describe('KPI limits and subtext (Gulmira, 8 Dec 2026)', () => {
  it('uses the client limits: BSW 0.2 % and salt 377 mg/l', () => {
    expect(LIMITS.bsw).toBe(0.2);
    expect(LIMITS.salt).toBe(377);
  });

  it('keeps subtext only where a limit or target applies (oil, BSW, salt); the rest is empty', () => {
    const withSub = KPIS.filter((k) => k.sub({ ...BASELINE }) !== '').map((k) => k.id);
    expect(withSub).toEqual(['oil', 'bsw', 'salt']);
    for (const state of [BASELINE, STEP_2]) {
      const text = KPIS.map((k) => k.sub(state)).join('|');
      expect(text).not.toMatch(/standing by|Metered|Standby|Normal|AGUP online/);
    }
  });

  it('shows the limit values in the BSW and salt subtext', () => {
    expect(KPIS.find((k) => k.id === 'bsw')!.sub(BASELINE)).toBe('Limit ≤ 0.2');
    expect(KPIS.find((k) => k.id === 'salt')!.sub(BASELINE)).toBe('Limit ≤ 377');
  });

  it('flags a reading only when it is above its limit', () => {
    expect(isOverLimit('bsw', 0.2)).toBe(false);
    expect(isOverLimit('bsw', 0.21)).toBe(true);
    expect(isOverLimit('salt', 377)).toBe(false);
    expect(isOverLimit('salt', 378)).toBe(true);
    const bsw = KPIS.find((k) => k.id === 'bsw')!;
    const salt = KPIS.find((k) => k.id === 'salt')!;
    expect(bsw.alert!(BASELINE)).toBe(false);
    expect(salt.alert!(BASELINE)).toBe(false);
    expect(bsw.alert!({ ...BASELINE, bsw: 0.31 })).toBe(true);
    expect(salt.alert!({ ...BASELINE, salt: 410 })).toBe(true);
    expect(bsw.sub({ ...BASELINE, bsw: 0.31 })).toBe('Above limit ≤ 0.2');
    expect(salt.sub({ ...BASELINE, salt: 410 })).toBe('Above limit ≤ 377');
  });
});

describe('name label styling', () => {
  it('a hover or click label is always fully visible; permanent labels fade with distance', () => {
    expect(nameLabelStyleForDistance(500, false).opacity).toBe(1);
    expect(nameLabelStyleForDistance(60, true).opacity).toBe(1);
    expect(nameLabelStyleForDistance(250, true).opacity).toBeGreaterThan(0.5);
    expect(nameLabelStyleForDistance(450, true).opacity).toBe(0);
    expect(nameLabelStyleForDistance(30, true).scale).toBeLessThanOrEqual(1);
    expect(tagStyleForDistance(10, true).scale).toBeLessThanOrEqual(1);
  });
});
