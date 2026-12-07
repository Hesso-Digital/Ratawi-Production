import { describe, expect, it } from 'vitest';
import { PLAYBACK_END_INDEX, TRAJECTORY } from '../../data/defaults';
import {
  RIBBON,
  RIBBON_CAMERA,
  RIBBON_CAMERA_PORTRAIT,
  framingFor,
  ribbonColor,
  ribbonMilestones,
  ribbonY,
  ribbonZ,
  sampleSeries,
} from './layout';

describe('showpiece framing', () => {
  it('keeps the ribbon framing inside the orbit distance limit', () => {
    const c = RIBBON_CAMERA;
    expect(Math.hypot(...c.position.map((p, i) => p - c.target[i]))).toBeLessThan(240);
  });
});

describe('responsive framing', () => {
  const dist = (c: { position: number[]; target: number[] }) => Math.hypot(...c.position.map((p, i) => p - c.target[i]));
  it('keeps 16:9 as designed and switches to the end-on shot on portrait', () => {
    const base = dist(RIBBON_CAMERA);
    expect(dist(framingFor(RIBBON_CAMERA, 16 / 9, RIBBON_CAMERA_PORTRAIT))).toBeCloseTo(base, 5);
    const phone = framingFor(RIBBON_CAMERA, 0.46, RIBBON_CAMERA_PORTRAIT);
    expect(phone.target).toEqual(RIBBON_CAMERA_PORTRAIT.target);
    expect(dist(phone)).toBeGreaterThan(dist(RIBBON_CAMERA_PORTRAIT));
    for (const a of [0.46, 0.7, 1.33, 16 / 9, 32 / 9]) {
      expect(dist(framingFor(RIBBON_CAMERA, a, RIBBON_CAMERA_PORTRAIT))).toBeLessThan(240);
    }
  });
});

describe('production ribbon', () => {
  const oil = TRAJECTORY.map((m) => m.oil);

  it('samples pass through every month value and never undershoot zero', () => {
    const s = sampleSeries(oil, 8);
    expect(s[0]).toEqual({ i: 0, v: oil[0] });
    expect(s[s.length - 1]).toEqual({ i: oil.length - 1, v: oil[oil.length - 1] });
    for (let m = 0; m < oil.length; m++) {
      const hit = s.find((p) => Math.abs(p.i - m) < 1e-9);
      expect(hit?.v).toBeCloseTo(oil[m], 6);
    }
    expect(Math.min(...s.map((p) => p.v))).toBeGreaterThanOrEqual(0);
  });

  it('reads milestones from the series: start, recorded peak, AGUP month, last month', () => {
    const ms = ribbonMilestones(TRAJECTORY, oil, PLAYBACK_END_INDEX);
    expect(ms.map((m) => m.month)).toEqual(['Jun', 'Oct', 'Dec', 'May']);
    expect(ms.map((m) => m.value)).toEqual([oil[0], 108, oil[PLAYBACK_END_INDEX], oil[oil.length - 1]]);
  });

  it('runs months south to north and rises with value', () => {
    expect(ribbonZ(0, 11)).toBe(RIBBON.zStart);
    expect(ribbonZ(10, 11)).toBe(RIBBON.zEnd);
    expect(ribbonY(120)).toBeGreaterThan(ribbonY(90));
  });

  it('shades blue below the commitment and gold at the target', () => {
    const lo = ribbonColor(0, 90, 120);
    const hi = ribbonColor(120, 90, 120);
    expect(lo[2]).toBeGreaterThan(lo[0]);
    expect(hi[0]).toBeGreaterThan(hi[2]);
  });
});
