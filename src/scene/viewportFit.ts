/**
 * Keep the designed 16:9 field framing when the viewport aspect changes.
 * Portrait and other tall frames pull the camera back (and add a little
 * vertical FOV) so the concession still fits. Wider-than-16:9 frames keep
 * the designed distance so the field does not shrink.
 */
export const DESIGN_ASPECT = 16 / 9;

export function framingForAspect(aspect: number): { pull: number; fovAdd: number } {
  if (!Number.isFinite(aspect) || aspect <= 0) return { pull: 1, fovAdd: 0 };
  if (aspect >= DESIGN_ASPECT) return { pull: 1, fovAdd: 0 };
  const raw = DESIGN_ASPECT / aspect;
  return {
    pull: Math.min(2.6, Math.sqrt(raw) * 1.08),
    fovAdd: Math.min(14, (raw - 1) * 5.5),
  };
}

/** Widen vertical FOV so a taller pane keeps the same horizontal field coverage. */
export function fovForHorizontalFit(fov: number, fromAspect: number, toAspect: number): number {
  if (![fov, fromAspect, toAspect].every((n) => Number.isFinite(n) && n > 0)) return fov;
  const half = (fov * Math.PI) / 360;
  return (360 / Math.PI) * Math.atan(Math.tan(half) * (fromAspect / toAspect));
}

/**
 * Hall screens stay wide when the bottom chart unpins; only the map pane
 * grows taller. Keep the designed camera distance so the field grows with
 * the pane, and widen FOV just enough that the concession stays in frame.
 * A genuinely tall window (phone, portrait) still uses the pull-back.
 */
export function framingForPane(
  canvasAspect: number,
  windowAspect = canvasAspect,
  fov = 30,
): { pull: number; fovAdd: number } {
  if (
    Number.isFinite(canvasAspect) &&
    canvasAspect > 0 &&
    Number.isFinite(windowAspect) &&
    windowAspect >= DESIGN_ASPECT &&
    canvasAspect < DESIGN_ASPECT
  ) {
    return { pull: 1, fovAdd: fovForHorizontalFit(fov, DESIGN_ASPECT, canvasAspect) - fov };
  }
  return framingForAspect(canvasAspect);
}

export function fitCameraOffset(
  px: number,
  py: number,
  pz: number,
  tx: number,
  ty: number,
  tz: number,
  fov: number,
  aspect: number,
  windowAspect = aspect,
): { position: [number, number, number]; fov: number } {
  const { pull, fovAdd } = framingForPane(aspect, windowAspect, fov);
  return {
    position: [tx + (px - tx) * pull, ty + (py - ty) * pull, tz + (pz - tz) * pull],
    fov: fov + fovAdd,
  };
}

/**
 * Re-fit a camera that was already framed for `fromAspect` so it matches
 * `toAspect`. Used when the map pane grows or shrinks with the bottom chart
 * pin, and when the window is resized. Round-trips restore the original pose.
 */
export function refitCameraForAspect(
  position: [number, number, number],
  target: [number, number, number],
  fov: number,
  fromAspect: number,
  toAspect: number,
  windowAspect = toAspect,
): { position: [number, number, number]; fov: number } {
  const from = framingForPane(fromAspect, windowAspect, fov);
  const baseFov =
    windowAspect >= DESIGN_ASPECT && fromAspect < DESIGN_ASPECT
      ? fovForHorizontalFit(fov, fromAspect, DESIGN_ASPECT)
      : fov - from.fovAdd;
  const to = framingForPane(toAspect, windowAspect, baseFov);
  const scale = from.pull === 0 ? 1 : to.pull / from.pull;
  const [tx, ty, tz] = target;
  return {
    position: [
      tx + (position[0] - tx) * scale,
      ty + (position[1] - ty) * scale,
      tz + (position[2] - tz) * scale,
    ],
    fov: baseFov + to.fovAdd,
  };
}
