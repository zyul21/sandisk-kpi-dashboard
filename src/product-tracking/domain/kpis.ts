import { percentOf } from '../../shared/numbers';
import { deliveryTiming, isLateNow } from './lateness';
import { locationName } from './places';
import type { DeliveryStatus, ProductCondition, TrackedProduct, TrackingLocation } from './types';

export interface TrackingKpis {
  total: number;
  units: number;
  byStatus: Record<DeliveryStatus, number>;
  byCondition: Record<ProductCondition, number>;
  unitsByCondition: Record<ProductCondition, number>;
  deliveredGood: number;
  /** Late and still in transit. */
  lateNow: number;
  arrivedLate: number;
  onTimePct: number | null;
  averageDays: number | null;
}

export function computeTrackingKpis(
  products: TrackedProduct[],
  locations: TrackingLocation[],
  today: string
): TrackingKpis {
  const byStatus = { Packed: 0, 'In Transit': 0, Delivered: 0 };
  const byCondition = { Good: 0, Damaged: 0, Missing: 0 };
  const unitsByCondition = { Good: 0, Damaged: 0, Missing: 0 };
  let units = 0;
  let deliveredGood = 0;
  let lateNow = 0;
  let arrivedLate = 0;
  let arrivedWithNormalDays = 0;
  let arrived = 0;
  let arrivedDays = 0;

  for (const product of products) {
    const { status, condition } = product.events[0];
    const { days, normalDays, late } = deliveryTiming(product, locations, today);
    units += product.quantity;
    byStatus[status] += 1;
    byCondition[condition] += 1;
    unitsByCondition[condition] += product.quantity;
    if (status === 'Delivered' && condition === 'Good') deliveredGood += 1;
    if (late && status === 'In Transit') lateNow += 1;
    if (status === 'Delivered' && condition !== 'Missing' && days !== null) {
      arrived += 1;
      arrivedDays += days;
      if (normalDays !== null) arrivedWithNormalDays += 1;
      if (late) arrivedLate += 1;
    }
  }
  return {
    total: products.length,
    units,
    byStatus,
    byCondition,
    unitsByCondition,
    deliveredGood,
    lateNow,
    arrivedLate,
    onTimePct: percentOf(arrivedWithNormalDays - arrivedLate, arrivedWithNormalDays),
    averageDays: arrived === 0 ? null : Math.round((arrivedDays / arrived) * 10) / 10,
  };
}

export interface DestinationSummary {
  id: string;
  name: string;
  normalDays: number | null;
  kpis: TrackingKpis;
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function summariseByDestination(
  products: TrackedProduct[],
  locations: TrackingLocation[],
  today: string
): DestinationSummary[] {
  return [...groupBy(products, (p) => p.destinationId)]
    .map(([id, sent]) => ({
      id,
      name: locationName(locations, id),
      normalDays: locations.find((l) => l.id === id)?.normalDays ?? null,
      kpis: computeTrackingKpis(sent, locations, today),
    }))
    .sort((a, b) => b.kpis.total - a.kpis.total || a.name.localeCompare(b.name));
}

export interface ShipmentSummary {
  shipmentNo: string;
  products: TrackedProduct[];
  damaged: number;
  missing: number;
  lateNow: number;
  /** Products with at least one of these problems. */
  affected: number;
}

/** Shipments where two or more products are damaged, missing or late now, worst first. */
export function findProblemShipments(
  products: TrackedProduct[],
  locations: TrackingLocation[],
  today: string
): ShipmentSummary[] {
  const shipped = products.filter((p) => p.shipmentNo);
  return [...groupBy(shipped, (p) => p.shipmentNo)]
    .map(([shipmentNo, inShipment]) => {
      const has = (condition: ProductCondition) =>
        inShipment.filter((p) => p.events[0].condition === condition).length;
      const late = inShipment.filter((p) => isLateNow(p, locations, today));
      return {
        shipmentNo,
        products: inShipment,
        damaged: has('Damaged'),
        missing: has('Missing'),
        lateNow: late.length,
        affected: inShipment.filter(
          (p) => p.events[0].condition !== 'Good' || late.includes(p)
        ).length,
      };
    })
    .filter((s) => s.affected >= 2)
    .sort(
      (a, b) =>
        b.affected / b.products.length - a.affected / a.products.length ||
        b.affected - a.affected ||
        a.shipmentNo.localeCompare(b.shipmentNo)
    );
}

export const NO_ISSUE_TYPE = 'Type not given';

/** The problem type of a damaged or missing product, or null when the product is good. */
export function issueOf(product: TrackedProduct): string | null {
  return product.events[0].condition === 'Good' ? null : product.issueType || NO_ISSUE_TYPE;
}

/** How often each problem type happened, most common first. */
export function countIssues(products: TrackedProduct[]): { issue: string; count: number }[] {
  const issues = products.map(issueOf).filter((issue) => issue !== null);
  return [...groupBy(issues, (issue) => issue)]
    .map(([issue, all]) => ({ issue, count: all.length }))
    .sort((a, b) => b.count - a.count || a.issue.localeCompare(b.issue));
}
