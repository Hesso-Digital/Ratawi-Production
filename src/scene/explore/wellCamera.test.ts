import { describe, expect, it } from 'vitest';
import { WELLS } from '../../data/field';
import { AGUP_PADS_WORLD, toWorld } from '../world';
import {
  CPF_MESH_BOX,
  azimuthTowardOffset,
  facilityOccluders,
  occluderAwareView,
  pointInsideBoxXZ,
  segmentHitsBoxXZ,
  wellInspectView,
} from './wellCamera';

describe('wellCamera', () => {
  it('segmentHitsBoxXZ detects a ray through the CPF-1 box and misses one that stays north', () => {
    expect(segmentHitsBoxXZ(-20, 0, 20, 0, CPF_MESH_BOX)).toBe(true);
    expect(segmentHitsBoxXZ(0, -20, 0, 20, CPF_MESH_BOX)).toBe(true);
    // Entirely north of the north face (z = -6.35).
    expect(segmentHitsBoxXZ(0, -20, 0, -8, CPF_MESH_BOX)).toBe(false);
    // Parallel and west of the west face.
    expect(segmentHitsBoxXZ(-20, -20, -20, 20, CPF_MESH_BOX)).toBe(false);
  });

  it('places the inspect camera on the far side of a well from CPF-1', () => {
    // A well due north of the origin: camera should also be north (z more negative).
    const view = occluderAwareView([0, 1, -10], { dist: 6, elDeg: 28, fov: 34, occluders: facilityOccluders() });
    expect(view.position[2]).toBeLessThan(-10);
    expect(azimuthTowardOffset(0, -1)).toBeCloseTo(-90, 5);
  });

  it("an AGUP pad's inspect ray does not pass through the CPF-1 box", () => {
    // Pad H is the AGUP 2 pad closest to CPF-1 (south-west of it).
    const p = AGUP_PADS_WORLD.find((pad) => pad.name === 'Pad H');
    expect(p).toBeTruthy();
    const center: [number, number, number] = [p!.world[0], 0.6, p!.world[1]];
    const view = wellInspectView(center);
    const hits = segmentHitsBoxXZ(view.position[0], view.position[2], view.target[0], view.target[2], CPF_MESH_BOX);
    expect(hits).toBe(false);
  });

  it('no AGUP pad overlaps the CPF-1 or AG-25 model', () => {
    for (const p of AGUP_PADS_WORLD) {
      for (const [x, z] of p.footprint) {
        for (const box of facilityOccluders()) expect(pointInsideBoxXZ(x, z, box), p.name).toBe(false);
      }
    }
  });

  it('no surveyed well sits inside the CPF-1 or AG-25 model', () => {
    // Real positions: RT-15 and RT-21 are about 1 km from CPF-1, inside the old
    // 2-unit keep-out margin but clear of both facility models.
    for (const well of WELLS) {
      const world = toWorld([well.x, well.y]);
      for (const box of facilityOccluders()) expect(pointInsideBoxXZ(world[0], world[1], box), well.name).toBe(false);
    }
  });
});
