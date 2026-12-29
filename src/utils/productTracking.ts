import type {
  DeliveryDetails,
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
import { daysBetween, formatDate, malaysianDate } from './dates';

export const DELIVERY_STATUSES: DeliveryStatus[] = ['Packed', 'In Transit', 'Delivered'];
export const PRODUCT_CONDITIONS: ProductCondition[] = ['Good', 'Damaged', 'Missing'];

/** Suggested problem types. A file can also use its own words. */
export const ISSUE_TYPES = ['Torn box', 'Crushed box', 'Wet box', 'Broken seal', 'Lost', 'Other'];

export const DEFAULT_TARGETS: TrackingTargets = {
  minGoodPct: 90,
  maxDamagedPct: 5,
  maxMissingPct: 2,
  minOnTimePct: 90,
};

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

const PRODUCT_ID_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,29}$/;

export function normaliseProductId(id: string): string {
  return id.trim().toUpperCase();
}

/** Makes names easy to compare: "In Transit", "in transit" and "in_transit" become the same text. */
export function simplifyName(text: string): string {
  return text.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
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
export function validateDates(
  { shippedDate, deliveredDate }: DeliveryDates,
  today: string
): string | null {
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

/** Returns the reason an update is not allowed, or null when it is fine. */
export function validateUpdate(
  current: TrackingEvent,
  next: Pick<TrackingEvent, 'status' | 'condition' | 'location' | 'note'> & DeliveryDates,
  today: string
): string | null {
  const dateProblem = validateDates(next, today);
  if (dateProblem) return dateProblem;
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
    | 'id'
    | 'name'
    | 'quantity'
    | 'originId'
    | 'destinationId'
    | 'shippedDate'
    | 'deliveredDate'
    | 'condition'
    | 'location'
    | 'note'
  >,
  today: string
): string | null {
  const id = normaliseProductId(product.id);
  if (!PRODUCT_ID_PATTERN.test(id)) {
    return 'Product ID must be 3 to 30 letters, numbers, dashes or underscores.';
  }
  if (products.some((p) => p.id === id)) return `Product ID ${id} already exists.`;
  if (!product.name.trim()) return 'Enter the product name.';
  if (!Number.isInteger(product.quantity) || product.quantity < 1) {
    return 'Quantity must be a whole number, 1 or more.';
  }
  const usable = (locationId: string, type: TrackingLocation['type']) =>
    locations.some((l) => l.id === locationId && l.type === type && l.active);
  if (!usable(product.originId, 'Plant')) return 'Choose where the product is sent from.';
  if (!usable(product.destinationId, 'Destination')) return 'Choose where the product is sent to.';
  const dateProblem = validateDates(product, today);
  if (dateProblem) return dateProblem;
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

const showDate = (date: string | null) => (date ? formatDate(date) : 'none');

/** Describes the delivery details that are different, for the product's history. */
function describeChanges(before: DeliveryDetails, after: DeliveryDetails): string[] {
  const lines: [label: string, from: string, to: string][] = [
    ['Quantity', String(before.quantity), String(after.quantity)],
    ['Shipment', before.shipmentNo || 'none', after.shipmentNo || 'none'],
    ['Shipped date', showDate(before.shippedDate), showDate(after.shippedDate)],
    ['Delivered date', showDate(before.deliveredDate), showDate(after.deliveredDate)],
    ['Problem', before.issueType || 'none', after.issueType || 'none'],
  ];
  return lines.filter(([, from, to]) => from !== to).map(([label, from, to]) => `${label}: ${from} → ${to}`);
}

/** Adds one update to a product's history. Check it with validateUpdate first. */
export function applyProductUpdate(state: TrackingState, update: ProductUpdate): TrackingState {
  const product = state.products.find((p) => p.id === update.productId);
  if (!product) return state;

  const { productId, status, condition } = update;
  const previous = product.events[0];
  const details: DeliveryDetails = {
    quantity: update.quantity ?? product.quantity,
    shipmentNo: update.shipmentNo?.trim() ?? product.shipmentNo,
    issueType:
      condition === 'Good'
        ? ''
        : update.issueType?.trim() ??
          (condition === previous.condition ? product.issueType : ''),
    ...datesForStatus(
      status,
      {
        shippedDate: update.shippedDate ?? product.shippedDate,
        deliveredDate: update.deliveredDate ?? product.deliveredDate,
      },
      malaysianDate(update.at)
    ),
  };
  const event: TrackingEvent = {
    id: `${productId}-${product.events.length + 1}`,
    at: update.at,
    status,
    condition,
    location: update.location.trim(),
    by: update.by,
    source: update.source,
    note: update.note.trim(),
    changes: describeChanges(product, details),
  };
  return {
    products: state.products.map((p) =>
      p.id === productId ? { ...p, ...details, events: [event, ...p.events] } : p
    ),
    alerts: alertsAfterChange(state.alerts, productId, previous.condition, event),
  };
}

/** Adds a product with its first history entry. Check it with validateNewProduct first. */
export function addProduct(state: TrackingState, input: NewProduct): TrackingState {
  const productId = normaliseProductId(input.id);
  if (state.products.some((p) => p.id === productId)) return state;

  const { status, condition } = input;
  const event: TrackingEvent = {
    id: `${productId}-1`,
    at: input.at,
    status,
    condition,
    location: input.location.trim(),
    by: input.by,
    source: input.source,
    note: input.note.trim(),
    changes: [],
  };
  const product: TrackedProduct = {
    id: productId,
    name: input.name.trim(),
    quantity: input.quantity,
    shipmentNo: input.shipmentNo.trim(),
    originId: input.originId,
    destinationId: input.destinationId,
    ...datesForStatus(status, input, malaysianDate(input.at)),
    issueType: condition === 'Good' ? '' : input.issueType.trim(),
    events: [event],
  };
  return {
    products: [product, ...state.products],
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

/** Percentage with one decimal, or null when there is nothing to measure. */
export function percentOf(count: number, total: number): number | null {
  return total === 0 ? null : Math.round((count / total) * 1000) / 10;
}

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

export interface DestinationSummary {
  id: string;
  name: string;
  normalDays: number | null;
  kpis: TrackingKpis;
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
