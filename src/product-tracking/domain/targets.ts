import { percentOf } from '../../shared/numbers';
import type { TrackingKpis } from './kpis';
import type { ProductCondition, TrackingTargets } from './types';

export const DEFAULT_TARGETS: TrackingTargets = {
  minGoodPct: 90,
  maxDamagedPct: 5,
  maxMissingPct: 2,
  minOnTimePct: 90,
};

export interface TargetCheck {
  measure: ProductCondition | 'On time';
  actualPct: number | null;
  limitPct: number;
  /** True when the number should be at least the target, false when it should not go over the limit. */
  atLeast: boolean;
  met: boolean;
}

/** Compares each percentage, rounded as it is shown on screen, with its target or limit. */
export function checkTargets(kpis: TrackingKpis, targets: TrackingTargets): TargetCheck[] {
  const check = (
    measure: TargetCheck['measure'],
    actualPct: number | null,
    limitPct: number,
    atLeast: boolean
  ): TargetCheck => ({
    measure,
    actualPct,
    limitPct,
    atLeast,
    met: actualPct === null || (atLeast ? actualPct >= limitPct : actualPct <= limitPct),
  });
  const share = (condition: ProductCondition) => percentOf(kpis.byCondition[condition], kpis.total);
  return [
    check('Good', share('Good'), targets.minGoodPct, true),
    check('Damaged', share('Damaged'), targets.maxDamagedPct, false),
    check('Missing', share('Missing'), targets.maxMissingPct, false),
    check('On time', kpis.onTimePct, targets.minOnTimePct, true),
  ];
}

/** Normal delivery days for each destination ID. Null means it is not set. */
export type NormalDays = Record<string, number | null>;

/** Returns the reason the targets cannot be saved, or null when they are fine. */
export function checkTargetValues(targets: TrackingTargets, normalDays: NormalDays): string | null {
  if (!Object.values(targets).every((pct) => pct >= 0 && pct <= 100)) {
    return 'Enter percentages from 0 to 100.';
  }
  const daysAreFine = Object.values(normalDays).every(
    (days) => days === null || (Number.isInteger(days) && days >= 1 && days <= 999)
  );
  return daysAreFine
    ? null
    : 'Enter days as a whole number from 1 to 999, or leave it empty.';
}
