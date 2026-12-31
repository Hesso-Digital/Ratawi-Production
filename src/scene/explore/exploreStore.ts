/**
 * Free-roam ("explore") state for the hall screen, shared between the 3D rig,
 * the inspect targets and the HTML overlay. A tiny external store (no extra
 * dependency) read with useSyncExternalStore in React and directly in useFrame.
 *
 * Modes:
 *   show       the cinematic camera from ceremonyTimeline.ts drives the view
 *   explore    the viewer orbits, pans and zooms freely
 *   returning  a short GSAP-eased hand-back from wherever the viewer was to the show camera
 */
import { useSyncExternalStore } from 'react';
import type { KpiId } from '../../data/kpis';
import { adminFeatures } from '../../state/adminFeatures';
import type { CameraState } from '../ceremonyTimeline';

export type ExploreMode = 'show' | 'explore' | 'returning';

export type FlyRequest =
  | { kind: 'preset'; id: string; seq: number }
  | { kind: 'asset'; id: string; seq: number }
  /** A framing supplied directly, e.g. the exploded layers or production ribbon views. */
  | { kind: 'camera'; camera: CameraState; seq: number };

export type ExploreState = {
  mode: ExploreMode;
  hoveredId: string | null;
  selectedId: string | null;
  /** Set by the overlay / keys, consumed by the camera rig. */
  fly: FlyRequest | null;
  /** Incremented to ask the rig to hand the view back to the show camera. */
  returnSeq: number;
  /** Incremented to ask the rig to start free roam from the current view. */
  exploreSeq: number;
  /** Incremented to ask the rig to yaw the view so north is up, keeping target and distance. */
  northUpSeq: number;
  /** Well whose name label a click pinned while Object drilldown is off. */
  labelId: string | null;
  /** KPI whose detail drawer is open (explore mode only). */
  kpiId: KpiId | null;
  /**
   * Pinned KPI drawer (24 Dec 2026): stays open while the viewer moves around the map,
   * picks viewpoints, returns to the show or leaves the screen idle. Only an explicit
   * close (x, the same KPI tile again, unpin is separate) closes it.
   */
  kpiPinned: boolean;
  /**
   * Bottom trend chart pin (31 Dec 2026). Pinned (the default) keeps the chart
   * visible as today. Unpinned collapses it to a slim handle so the map can
   * use the freed space. Independent of the KPI drawer pin.
   */
  bottomChartPinned: boolean;
  /** Focused area (keys 1–8). Null in show mode and before a viewpoint is chosen. */
  areaId: string | null;
};

type Listener = () => void;

let state: ExploreState = {
  mode: 'show',
  hoveredId: null,
  selectedId: null,
  fly: null,
  returnSeq: 0,
  exploreSeq: 0,
  northUpSeq: 0,
  labelId: null,
  kpiId: null,
  kpiPinned: false,
  bottomChartPinned: true,
  areaId: null,
};
const listeners = new Set<Listener>();
let seq = 0;

function set(patch: Partial<ExploreState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export const exploreStore = {
  get: () => state,
  subscribe(cb: Listener) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  setMode(mode: ExploreMode) {
    if (mode === 'show') {
      if (state.mode !== mode || state.areaId !== null) set({ mode, areaId: null });
      return;
    }
    if (state.mode !== mode) set({ mode });
  },
  hover(id: string | null) {
    if (state.hoveredId !== id) set({ hoveredId: id });
  },
  select(id: string | null) {
    if (state.selectedId !== id) set({ selectedId: id });
  },
  /** Select an asset and fly the camera to frame it. */
  inspect(id: string) {
    // Object drilldown is an admin switch (off by default): no popup and no camera fly while it is hidden.
    // A click on a well still pins its name label (click again to clear it).
    if (!adminFeatures.get().drilldown) {
      if (/^(well|dd)-/.test(id)) set({ labelId: state.labelId === id ? null : id });
      return;
    }
    set({ selectedId: id, fly: { kind: 'asset', id, seq: ++seq } });
  },
  flyToPreset(id: string) {
    set({ fly: { kind: 'preset', id, seq: ++seq }, areaId: id, selectedId: null, ...(state.kpiPinned ? {} : { kpiId: null }) });
  },
  /** Fly to a camera framing that is not a named viewpoint. */
  flyToCamera(camera: CameraState) {
    set({ fly: { kind: 'camera', camera, seq: ++seq }, areaId: null, selectedId: null, ...(state.kpiPinned ? {} : { kpiId: null }) });
  },
  /** Highlight an area without issuing a camera fly (used by the field tour). */
  focusArea(id: string | null) {
    if (state.areaId !== id) set({ areaId: id });
  },
  startExplore() {
    set({ exploreSeq: state.exploreSeq + 1 });
  },
  /** Yaw the live camera so north is up. Enters explore if the show is running. */
  orientNorthUp() {
    set({ northUpSeq: state.northUpSeq + 1 });
  },
  backToShow() {
    set({ selectedId: null, labelId: null, hoveredId: null, ...(state.kpiPinned ? {} : { kpiId: null }), areaId: null, returnSeq: state.returnSeq + 1 });
  },
  /** Open a KPI's detail drawer; this also starts free roam (panels only expand in explore). */
  openKpi(id: KpiId | null) {
    if (id === null) set({ kpiId: null, kpiPinned: false });
    else set({ kpiId: id, exploreSeq: state.exploreSeq + 1 });
  },
  /**
   * Automatic close (idle timeout, new operator cue). A pinned drawer stays open
   * and keeps its pin.
   */
  autoCloseKpi() {
    if (state.kpiPinned || state.kpiId === null) return;
    set({ kpiId: null });
  },
  /** Pin or unpin the open KPI drawer. Unpinning keeps it open; it then follows the usual close rules again. */
  setKpiPinned(pinned: boolean) {
    if (state.kpiId === null || state.kpiPinned === pinned) return;
    set({ kpiPinned: pinned });
  },
  /** Pin or unpin the always-on bottom trend chart. Default is pinned. */
  setBottomChartPinned(pinned: boolean) {
    if (state.bottomChartPinned === pinned) return;
    set({ bottomChartPinned: pinned });
  },
  /** Any interaction with the panels counts as activity for the idle timer. */
  touch() {
    set({});
  },
  /** Test/reset hook: back to a clean show state. */
  reset() {
    set({
      mode: 'show',
      hoveredId: null,
      selectedId: null,
      labelId: null,
      fly: null,
      kpiId: null,
      kpiPinned: false,
      bottomChartPinned: true,
      areaId: null,
      northUpSeq: 0,
    });
  },
};

// Switching drilldown off closes an open detail panel.
adminFeatures.subscribe(() => {
  if (!adminFeatures.get().drilldown && state.selectedId !== null) set({ selectedId: null });
  // A pinned name label belongs to drilldown-off mode; the popup takes over once it is on.
  if (adminFeatures.get().drilldown && state.labelId !== null) set({ labelId: null });
});

export function useExploreState(): ExploreState {
  return useSyncExternalStore(exploreStore.subscribe, exploreStore.get);
}
