/**
 * One KPI model shared by the classic grid (KpiTiles, HeroCard) and the reveal
 * HUD (KpiRail, HeroNumber), so wording and rules never drift between the two
 * screens. Values "look and behave identically whether they come live from PI
 * or are typed in" (requirements-summary.md): this module never looks at origin.
 */
import {
  BUDGET_KBOPD,
  GAS_MIN_TO_OPERATE_MMSCFD,
  LIMITS,
  TARGET_KBOPD,
} from './defaults';
import { DRAWN_WELL_COUNT, ONLINE_WELL_COUNT } from './field';
import type { Snapshot } from './types';

export type KpiId = 'oil' | 'wells' | 'export' | 'gas' | 'bsw' | 'salt' | 'efficiency';

export type KpiDef = {
  id: KpiId;
  label: string;
  unit: string;
  decimals: number;
  value: (s: KpiSource) => number;
  sub: (s: KpiSource) => string;
  alert?: (s: KpiSource) => boolean;
  tone?: (s: KpiSource) => 'default' | 'gold' | 'gas';
};

export type KpiSource = Snapshot & {
  commitmentKbopd?: number;
  targetKbopd?: number;
  currentWells?: number;
  agupWells?: number;
};

export const isGold = (oil: number, target = TARGET_KBOPD) => oil >= target;
export const isAboveCommitment = (oil: number, commitment = BUDGET_KBOPD) => oil > commitment;
export const isGasOperating = (gas: number) => gas >= GAS_MIN_TO_OPERATE_MMSCFD;
export const isGasRamping = (gas: number) => gas > 0 && gas < GAS_MIN_TO_OPERATE_MMSCFD;

/** True when a quality reading is above its limit (BSW, salt). Exactly at the limit is still within it. */
export const isOverLimit = (id: 'bsw' | 'salt', value: number) => value > LIMITS[id];

export const KPIS: KpiDef[] = [
  {
    id: 'oil',
    label: 'Oil production',
    unit: 'kbopd',
    decimals: 1,
    value: (s) => s.oil,
    sub: (s) => {
      const target = s.targetKbopd ?? TARGET_KBOPD;
      const commitment = s.commitmentKbopd ?? BUDGET_KBOPD;
      return isGold(s.oil, target) ? `Above ${target} AGUP target` : `Above ${commitment} target`;
    },
    tone: (s) => (isGold(s.oil, s.targetKbopd ?? TARGET_KBOPD) ? 'gold' : 'default'),
  },
  {
    id: 'wells',
    label: 'Wells online',
    unit: `of ${DRAWN_WELL_COUNT}`,
    decimals: 0,
    // The drawn wells layer (client ALL_Wellpads sheet): wells on the online list. The rest are drawn offline.
    value: () => ONLINE_WELL_COUNT,
    // No subtext: it is only kept where a limit applies (Gulmira, 8 Dec 2026).
    sub: () => '',
    tone: (s) => (s.wells > (s.currentWells ?? 25) + 0.5 ? (isGold(s.oil, s.targetKbopd ?? TARGET_KBOPD) ? 'gold' : 'default') : 'default'),
  },
  {
    id: 'export',
    label: 'Oil export',
    unit: 'kbopd',
    decimals: 1,
    value: (s) => s.exportKbopd,
    sub: () => '',
  },
  {
    id: 'gas',
    label: 'Gas to AG-25',
    unit: 'MMscfd',
    decimals: 0,
    value: (s) => s.gas,
    sub: () => '',
    tone: (s) => (s.gas > 0 ? 'gas' : 'default'),
  },
  {
    id: 'bsw',
    label: 'BSW · export',
    unit: '%',
    decimals: 2,
    value: (s) => s.bsw,
    sub: (s) => (isOverLimit('bsw', s.bsw) ? `Above limit ≤ ${LIMITS.bsw}` : `Limit ≤ ${LIMITS.bsw}`),
    alert: (s) => isOverLimit('bsw', s.bsw),
  },
  {
    id: 'salt',
    label: 'Salt content',
    unit: 'mg/l',
    decimals: 0,
    value: (s) => s.salt,
    sub: (s) => (isOverLimit('salt', s.salt) ? `Above limit ≤ ${LIMITS.salt}` : `Limit ≤ ${LIMITS.salt}`),
    alert: (s) => isOverLimit('salt', s.salt),
  },
  {
    id: 'efficiency',
    label: 'Plant efficiency',
    unit: '%',
    decimals: 1,
    value: (s) => s.efficiency,
    sub: () => '',
  },
];

export const KPIS_WITHOUT_OIL = KPIS.filter((k) => k.id !== 'oil');
