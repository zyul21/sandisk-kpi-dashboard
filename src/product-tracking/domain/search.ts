import { issueOf } from './kpis';
import { deliveryTiming } from './lateness';
import type { ProductFilters, TrackedProduct, TrackingLocation } from './types';

export const NO_PRODUCT_FILTERS: ProductFilters = {
  search: '',
  originId: 'ALL',
  destinationId: 'ALL',
  status: 'ALL',
  condition: 'ALL',
  issueType: 'ALL',
  lateOnly: false,
  shippedFrom: '',
  shippedTo: '',
};

export function filterProducts(
  products: TrackedProduct[],
  filters: ProductFilters,
  locations: TrackingLocation[],
  today: string
): TrackedProduct[] {
  const search = filters.search.trim().toLowerCase();
  return products.filter((p) => {
    const { status, condition, location, by } = p.events[0];
    return (
      (filters.originId === 'ALL' || p.originId === filters.originId) &&
      (filters.destinationId === 'ALL' || p.destinationId === filters.destinationId) &&
      (filters.status === 'ALL' || status === filters.status) &&
      (filters.condition === 'ALL' || condition === filters.condition) &&
      (filters.issueType === 'ALL' || issueOf(p) === filters.issueType) &&
      (!filters.lateOnly || deliveryTiming(p, locations, today).late) &&
      (!filters.shippedFrom || (p.shippedDate !== null && p.shippedDate >= filters.shippedFrom)) &&
      (!filters.shippedTo || (p.shippedDate !== null && p.shippedDate <= filters.shippedTo)) &&
      (!search ||
        [p.id, p.name, p.shipmentNo, location, by].some((text) => text.toLowerCase().includes(search)))
    );
  });
}
