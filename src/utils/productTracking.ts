import type {
  DeliveryStatus,
  NewProduct,
  ProductAlert,
  ProductAlertLogEntry,
  ProductCondition,
  ProductFilters,
  ProductUpdate,
  TrackedProduct,
  TrackingEvent,
  TrackingLocation,
  TrackingState,
  TrackingTargets,
} from '../types/tracking';

export const DELIVERY_STATUSES: DeliveryStatus[] = ['Packed', 'In Transit', 'Delivered'];
export const PRODUCT_CONDITIONS: ProductCondition[] = ['Good', 'Damaged', 'Missing'];

export const DEFAULT_TARGETS: TrackingTargets = {
  minGoodPct: 90,
  maxDamagedPct: 5,
  maxMissingPct: 2,
};

export const NO_PRODUCT_FILTERS: ProductFilters = {
  search: '',
  originId: 'ALL',
  destinationId: 'ALL',
  status: 'ALL',
  condition: 'ALL',
};

const PRODUCT_ID_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,29}$/;

export function normaliseProductId(id: string): string {
  return id.trim().toUpperCase();
}

export function locationName(locations: TrackingLocation[], id: string): string {
  return locations.find((l) => l.id === id)?.name ?? id;
}

/** The place to suggest when a status is chosen, before the user types a more exact one. */
export function defaultLocation(
  status: DeliveryStatus,
  originName: string,
  destinationName: string
): string {
  if (status === 'Packed') return originName;
  if (status === 'Delivered') return destinationName;
  return `On the way to ${destinationName}`;
}

/** Returns the reason an update is not allowed, or null when it is fine. */
export function validateUpdate(
  current: TrackingEvent,
  next: Pick<TrackingEvent, 'status' | 'condition' | 'location' | 'note'>
): string | null {
  if (!next.location.trim()) return 'Enter the current location.';
  if (next.condition !== current.condition && !next.note.trim()) {
    return `Add a note to explain why the condition changed from ${current.condition} to ${next.condition}.`;
  }
  const movedBack =
    DELIVERY_STATUSES.indexOf(next.status) < DELIVERY_STATUSES.indexOf(current.status);
  if (movedBack && !next.note.trim()) {
    return `Add a note to explain why the status went back from ${current.status} to ${next.status}.`;
  }
  return null;
}

/** Returns the reason a new product cannot be added, or null when it is fine. */
export function validateNewProduct(
  products: TrackedProduct[],
  locations: TrackingLocation[],
  product: Pick<
    NewProduct,
    'id' | 'name' | 'originId' | 'destinationId' | 'condition' | 'location' | 'note'
  >
): string | null {
  const id = normaliseProductId(product.id);
  if (!PRODUCT_ID_PATTERN.test(id)) {
    return 'Product ID must be 3 to 30 letters, numbers, dashes or underscores.';
  }
  if (products.some((p) => p.id === id)) return `Product ID ${id} already exists.`;
  if (!product.name.trim()) return 'Enter the product name.';
  const usable = (locationId: string, type: TrackingLocation['type']) =>
    locations.some((l) => l.id === locationId && l.type === type && l.active);
  if (!usable(product.originId, 'Plant')) return 'Choose where the product is sent from.';
  if (!usable(product.destinationId, 'Destination')) return 'Choose where the product is sent to.';
  if (!product.location.trim()) return 'Enter the current location.';
  if (product.condition !== 'Good' && !product.note.trim()) {
    return `Add a note to explain why the product is ${product.condition.toLowerCase()}.`;
  }
  return null;
}

function nextNumber(ids: string[], prefix: string): number {
  return ids.reduce((max, id) => {
    const n = id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN;
    return Number.isInteger(n) && n > max ? n : max;
  }, 0) + 1;
}

export function nextProductId(products: TrackedProduct[]): string {
  const n = nextNumber(products.map((p) => p.id), 'PRD-');
  return `PRD-${String(n).padStart(4, '0')}`;
}

/** Opens an alert when a product becomes Damaged or Missing, and logs later condition changes on it. */
function alertsAfterChange(
  alerts: ProductAlert[],
  productId: string,
  previous: ProductCondition,
  event: TrackingEvent
): ProductAlert[] {
  const { condition } = event;
  if (condition === previous) return alerts;

  const updated = alerts.map((alert): ProductAlert =>
    alert.productId === productId && alert.status !== 'CLOSED'
      ? {
          ...alert,
          log: [
            ...alert.log,
            {
              at: event.at,
              by: event.by,
              action: `Condition changed from ${previous} to ${condition}`,
              note: event.note,
            },
          ],
        }
      : alert
  );

  if (condition === 'Good') return updated;
  const alreadyOpen = alerts.some(
    (a) => a.productId === productId && a.type === condition && a.status !== 'CLOSED'
  );
  if (alreadyOpen) return updated;

  const n = nextNumber(alerts.map((a) => a.id), 'PAL-');
  const opened: ProductAlert = {
    id: `PAL-${String(n).padStart(4, '0')}`,
    productId,
    type: condition,
    status: 'OPEN',
    log: [
      { at: event.at, by: event.by, action: `Marked as ${condition}`, note: event.note },
    ],
  };
  return [opened, ...updated];
}

/** Adds one update to a product's history. Check it with validateUpdate first. */
export function applyProductUpdate(state: TrackingState, update: ProductUpdate): TrackingState {
  const product = state.products.find((p) => p.id === update.productId);
  if (!product) return state;

  const { productId, ...details } = update;
  const event: TrackingEvent = {
    ...details,
    id: `${productId}-${product.events.length + 1}`,
    location: details.location.trim(),
    note: details.note.trim(),
  };
  return {
    products: state.products.map((p) =>
      p.id === productId ? { ...p, events: [event, ...p.events] } : p
    ),
    alerts: alertsAfterChange(state.alerts, productId, product.events[0].condition, event),
  };
}

/** Adds a product with its first history entry. Check it with validateNewProduct first. */
export function addProduct(state: TrackingState, input: NewProduct): TrackingState {
  const { id, name, originId, destinationId, ...details } = input;
  const productId = normaliseProductId(id);
  if (state.products.some((p) => p.id === productId)) return state;

  const event: TrackingEvent = {
    ...details,
    id: `${productId}-1`,
    location: details.location.trim(),
    note: details.note.trim(),
  };
  return {
    products: [
      { id: productId, name: name.trim(), originId, destinationId, events: [event] },
      ...state.products,
    ],
    alerts: alertsAfterChange(state.alerts, productId, 'Good', event),
  };
}

export function updateProductAlert(
  state: TrackingState,
  alertId: string,
  status: Exclude<ProductAlert['status'], 'OPEN'>,
  entry: Omit<ProductAlertLogEntry, 'action'>
): TrackingState {
  return {
    ...state,
    alerts: state.alerts.map((alert): ProductAlert =>
      alert.id === alertId && alert.status !== 'CLOSED' && alert.status !== status
        ? {
            ...alert,
            status,
            log: [
              ...alert.log,
              {
                ...entry,
                note: entry.note.trim(),
                action: status === 'CLOSED' ? 'Closed' : 'Acknowledged',
              },
            ],
          }
        : alert
    ),
  };
}

export interface TrackingKpis {
  total: number;
  byStatus: Record<DeliveryStatus, number>;
  byCondition: Record<ProductCondition, number>;
  deliveredGood: number;
}

export function computeTrackingKpis(products: TrackedProduct[]): TrackingKpis {
  const kpis: TrackingKpis = {
    total: products.length,
    byStatus: { Packed: 0, 'In Transit': 0, Delivered: 0 },
    byCondition: { Good: 0, Damaged: 0, Missing: 0 },
    deliveredGood: 0,
  };
  for (const product of products) {
    const { status, condition } = product.events[0];
    kpis.byStatus[status] += 1;
    kpis.byCondition[condition] += 1;
    if (status === 'Delivered' && condition === 'Good') kpis.deliveredGood += 1;
  }
  return kpis;
}

/** Percentage with one decimal, or null when there is nothing to measure. */
export function percentOf(count: number, total: number): number | null {
  return total === 0 ? null : Math.round((count / total) * 1000) / 10;
}

export interface TargetCheck {
  condition: ProductCondition;
  actualPct: number | null;
  limitPct: number;
  met: boolean;
}

/** Compares the share of each condition with the manager's targets. */
export function checkTargets(kpis: TrackingKpis, targets: TrackingTargets): TargetCheck[] {
  const check = (condition: ProductCondition, limitPct: number): TargetCheck => {
    const actualPct = percentOf(kpis.byCondition[condition], kpis.total);
    const exact = kpis.total === 0 ? null : (kpis.byCondition[condition] / kpis.total) * 100;
    const met =
      exact === null || (condition === 'Good' ? exact >= limitPct : exact <= limitPct);
    return { condition, actualPct, limitPct, met };
  };
  return [
    check('Good', targets.minGoodPct),
    check('Damaged', targets.maxDamagedPct),
    check('Missing', targets.maxMissingPct),
  ];
}

export function summariseByDestination(
  products: TrackedProduct[],
  locations: TrackingLocation[]
): { id: string; name: string; kpis: TrackingKpis }[] {
  const ids = [...new Set(products.map((p) => p.destinationId))];
  return ids
    .map((id) => ({
      id,
      name: locationName(locations, id),
      kpis: computeTrackingKpis(products.filter((p) => p.destinationId === id)),
    }))
    .sort((a, b) => b.kpis.total - a.kpis.total || a.name.localeCompare(b.name));
}

export function filterProducts(
  products: TrackedProduct[],
  filters: ProductFilters
): TrackedProduct[] {
  const search = filters.search.trim().toLowerCase();
  return products.filter((p) => {
    const { status, condition, location, by } = p.events[0];
    return (
      (filters.originId === 'ALL' || p.originId === filters.originId) &&
      (filters.destinationId === 'ALL' || p.destinationId === filters.destinationId) &&
      (filters.status === 'ALL' || status === filters.status) &&
      (filters.condition === 'ALL' || condition === filters.condition) &&
      (!search ||
        [p.id, p.name, location, by].some((text) => text.toLowerCase().includes(search)))
    );
  });
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kuala_Lumpur',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Shows a stored date in Malaysian time, for example "29 Dec 2026, 14:05". */
export function formatDateTime(iso: string): string {
  return DATE_FORMAT.format(new Date(iso));
}
