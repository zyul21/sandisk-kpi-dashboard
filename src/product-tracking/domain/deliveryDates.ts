import { formatDate, parseDate } from '../../shared/dates';
import type { DeliveryDetails, DeliveryStatus } from './types';

type DeliveryDates = Pick<DeliveryDetails, 'shippedDate' | 'deliveredDate'>;

export function statusFromDates({ shippedDate, deliveredDate }: DeliveryDates): DeliveryStatus {
  if (deliveredDate) return 'Delivered';
  return shippedDate ? 'In Transit' : 'Packed';
}

/** Makes the dates agree with the status. A date that is needed but not known becomes today. */
export function datesForStatus(
  status: DeliveryStatus,
  { shippedDate, deliveredDate }: DeliveryDates,
  today: string
): DeliveryDates {
  if (status === 'Packed') return { shippedDate: null, deliveredDate: null };
  if (status === 'In Transit') return { shippedDate: shippedDate ?? today, deliveredDate: null };
  return {
    shippedDate: shippedDate ?? deliveredDate ?? today,
    deliveredDate: deliveredDate ?? today,
  };
}

/** Returns what is wrong with the two dates, or null when they are fine. */
export function checkDates(
  { shippedDate, deliveredDate }: DeliveryDates,
  today: string
): string | null {
  const wrong = [shippedDate, deliveredDate].find((date) => date && parseDate(date) !== date);
  if (wrong) return `"${wrong}" is not a date such as 2026-12-20.`;
  if (deliveredDate && !shippedDate) return 'There is a delivered date but no shipped date.';
  if (shippedDate && deliveredDate && deliveredDate < shippedDate) {
    return `The delivered date (${formatDate(deliveredDate)}) is before the shipped date (${formatDate(shippedDate)}).`;
  }
  if (shippedDate && shippedDate > today) {
    return `The shipped date (${formatDate(shippedDate)}) is in the future.`;
  }
  if (deliveredDate && deliveredDate > today) {
    return `The delivered date (${formatDate(deliveredDate)}) is in the future.`;
  }
  return null;
}
