/**
 * Admin feature switches (three-dot menu, "Admin settings").
 *
 * Gulmira asked for four things to be cut from the hall view, and later a fifth
 * option (Labels). They are hidden by default and an admin can switch each one back on:
 *   exploded   the exploded / layered plant view (its button and the 3D layers)
 *   drilldown  click-to-inspect on objects, plants and wells (and the chips that open them)
 *   dayNight   the Day / Night toggle (the look stays fixed Night while off)
 *   flows      the Flows toggle and the animated flows (off: no flow animation)
 *   labels     show every well, pad and disposal well name all the time (off: names only on hover or click)
 *
 * Persisted in localStorage and mirrored to other tabs (audience screen and
 * /operator) with a BroadcastChannel. No auth or backend: it only reveals UI.
 */
import { useSyncExternalStore } from 'react';

export type AdminFeatureKey = 'exploded' | 'drilldown' | 'dayNight' | 'flows' | 'labels';
export type AdminFeatures = Record<AdminFeatureKey, boolean>;

export const ADMIN_FEATURE_KEYS: readonly AdminFeatureKey[] = ['exploded', 'drilldown', 'dayNight', 'flows', 'labels'];

/** Labels as shown in the menu. */
export const ADMIN_FEATURE_LABELS: Record<AdminFeatureKey, string> = {
  exploded: 'Exploded view',
  drilldown: 'Object drilldown (click to inspect)',
  dayNight: 'Day/Night toggle',
  flows: 'Flows toggle',
  labels: 'Labels (well and pad names)',
};

export const ADMIN_FEATURE_DEFAULTS: AdminFeatures = { exploded: false, drilldown: false, dayNight: false, flows: false, labels: false };

const STORAGE_KEY = 'ratawi.adminFeatures.v1';
const CHANNEL_NAME = 'ratawi-admin-features';

function sanitize(v: unknown): AdminFeatures {
  const raw = (v && typeof v === 'object' ? v : {}) as Partial<Record<AdminFeatureKey, unknown>>;
  const out = { ...ADMIN_FEATURE_DEFAULTS };
  for (const k of ADMIN_FEATURE_KEYS) out[k] = raw[k] === true;
  return out;
}

function read(): AdminFeatures {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    return raw ? sanitize(JSON.parse(raw)) : { ...ADMIN_FEATURE_DEFAULTS };
  } catch {
    return { ...ADMIN_FEATURE_DEFAULTS };
  }
}

let state: AdminFeatures = read();
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function getChannel() {
  if (channel || typeof BroadcastChannel === 'undefined') return channel;
  channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (e: MessageEvent<unknown>) => apply(sanitize(e.data), false);
  return channel;
}

function apply(next: AdminFeatures, broadcast: boolean) {
  if (ADMIN_FEATURE_KEYS.every((k) => state[k] === next[k])) return;
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode: keep in memory */
  }
  if (broadcast) getChannel()?.postMessage(state);
  listeners.forEach((l) => l());
}

export const adminFeatures = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    getChannel();
    return () => listeners.delete(l);
  },
  set: (key: AdminFeatureKey, on: boolean) => apply({ ...state, [key]: on }, true),
  toggle: (key: AdminFeatureKey) => apply({ ...state, [key]: !state[key] }, true),
  /** Back to the defaults: everything hidden. */
  reset: () => apply({ ...ADMIN_FEATURE_DEFAULTS }, true),
  /** Test hook: re-read localStorage. */
  reload: () => apply(read(), false),
};

export function useAdminFeatures() {
  const features = useSyncExternalStore(adminFeatures.subscribe, adminFeatures.get, adminFeatures.get);
  return { features, set: adminFeatures.set, toggle: adminFeatures.toggle, reset: adminFeatures.reset };
}
