import type { TrackedProduct, TrackingLocation } from '../types/tracking';
import {
  daysBetween,
  formatMonth,
  formatShortDate,
  nextPeriod,
  periodStart,
  type Period,
} from './dates';
import { deliveryTiming } from './productTracking';

/** Shipped and problem counts use the shipped date. Delivered uses the delivered date. */
export interface TrendRow {
  start: string;
  label: string;
  shipped: number;
  delivered: number;
  damaged: number;
  missing: number;
  late: number;
}

/** The longest range, in days, that is still readable for each period. */
const LONGEST_RANGE: Record<Period, number> = { Day: 92, Week: 731, Month: Infinity };

function dateRange(products: TrackedProduct[]): { first: string; last: string; days: number } | null {
  const dates = products
    .flatMap((p) => [p.shippedDate, p.deliveredDate])
    .filter((date) => date !== null)
    .sort();
  if (dates.length === 0) return null;
  const [first, last] = [dates[0], dates[dates.length - 1]];
  return { first, last, days: daysBetween(first, last) + 1 };
}

export function isPeriodUsable(products: TrackedProduct[], period: Period): boolean {
  return (dateRange(products)?.days ?? 0) <= LONGEST_RANGE[period];
}

export function suggestedPeriod(products: TrackedProduct[]): Period {
  const days = dateRange(products)?.days ?? 0;
  if (days <= 14) return 'Day';
  return days <= 62 ? 'Week' : 'Month';
}

export function buildTrend(
  products: TrackedProduct[],
  locations: TrackingLocation[],
  today: string,
  period: Period
): TrendRow[] {
  const range = dateRange(products);
  if (!range) return [];

  const rows = new Map<string, TrendRow>();
  for (
    let start = periodStart(range.first, period);
    start <= range.last;
    start = nextPeriod(start, period)
  ) {
    const label = period === 'Month' ? formatMonth(start) : formatShortDate(start);
    rows.set(start, { start, label, shipped: 0, delivered: 0, damaged: 0, missing: 0, late: 0 });
  }
  const rowFor = (date: string) => rows.get(periodStart(date, period)) as TrendRow;

  for (const product of products) {
    if (product.deliveredDate) rowFor(product.deliveredDate).delivered += 1;
    if (!product.shippedDate) continue;
    const row = rowFor(product.shippedDate);
    const { condition } = product.events[0];
    row.shipped += 1;
    if (condition === 'Damaged') row.damaged += 1;
    if (condition === 'Missing') row.missing += 1;
    if (deliveryTiming(product, locations, today).late) row.late += 1;
  }
  return [...rows.values()];
}
