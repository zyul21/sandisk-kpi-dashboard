import { daysBetween } from '../../shared/dates';
import type { TrackedProduct, TrackingLocation } from './types';

export interface DeliveryTiming {
  /** Days from shipped to delivered, or to today when it has not arrived. Null when still packed. */
  days: number | null;
  normalDays: number | null;
  /** Took, or is taking, longer than normal. Missing products are counted as Missing, not as late. */
  late: boolean;
}

export function deliveryTiming(
  product: TrackedProduct,
  locations: TrackingLocation[],
  today: string
): DeliveryTiming {
  const normalDays = locations.find((l) => l.id === product.destinationId)?.normalDays ?? null;
  const days = product.shippedDate
    ? daysBetween(product.shippedDate, product.deliveredDate ?? today)
    : null;
  const late =
    days !== null &&
    normalDays !== null &&
    days > normalDays &&
    product.events[0].condition !== 'Missing';
  return { days, normalDays, late };
}

/** True when a product is late and has not arrived yet. */
export function isLateNow(
  product: TrackedProduct,
  locations: TrackingLocation[],
  today: string
): boolean {
  return !product.deliveredDate && deliveryTiming(product, locations, today).late;
}
