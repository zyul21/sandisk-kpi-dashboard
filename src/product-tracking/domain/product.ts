import { formatDate, malaysianDate } from '../../shared/dates';
import { nextNumber } from '../../shared/ids';
import { type Result, accept, refuse } from '../../shared/result';
import { listOf } from '../../shared/text';
import { alertsAfterChange } from './alerts';
import { checkDates, datesForStatus } from './deliveryDates';
import type {
  DeliveryDetails,
  DeliveryStatus,
  NewProduct,
  ProductCondition,
  ProductUpdate,
  TrackedProduct,
  TrackingEvent,
  TrackingLocation,
  TrackingState,
} from './types';

export const DELIVERY_STATUSES: DeliveryStatus[] = ['Packed', 'In Transit', 'Delivered'];

export const PRODUCT_CONDITIONS: ProductCondition[] = ['Good', 'Damaged', 'Missing'];

/** A place to start: nothing is tracked yet. */
export const NO_TRACKING: TrackingState = { products: [], alerts: [] };

/** Suggested problem types. A file can also use its own words. */
export const ISSUE_TYPES = ['Torn box', 'Crushed box', 'Wet box', 'Broken seal', 'Lost', 'Other'];

const PRODUCT_ID_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,29}$/;

export function normaliseProductId(id: string): string {
  return id.trim().toUpperCase();
}

/** Returns what is wrong with facts that every source has to give correctly, or null. */
function checkFacts({
  status,
  condition,
  quantity,
}: Pick<TrackingEvent, 'status' | 'condition'> & Pick<DeliveryDetails, 'quantity'>): string | null {
  if (!DELIVERY_STATUSES.includes(status)) return `Status must be ${listOf(DELIVERY_STATUSES)}.`;
  if (!PRODUCT_CONDITIONS.includes(condition)) {
    return `Condition must be ${listOf(PRODUCT_CONDITIONS)}.`;
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return 'Quantity must be a whole number, 1 or more.';
  }
  return null;
}

/** Returns the reason an update is not allowed, or null when it is fine. */
function checkUpdate(
  current: TrackingEvent,
  next: Pick<TrackingEvent, 'status' | 'condition' | 'location' | 'note'> & DeliveryDetails,
  today: string
): string | null {
  const problem = checkFacts(next) ?? checkDates(next, today);
  if (problem) return problem;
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
function checkNewProduct(
  products: TrackedProduct[],
  locations: TrackingLocation[],
  product: NewProduct,
  today: string
): string | null {
  const id = normaliseProductId(product.id);
  if (!PRODUCT_ID_PATTERN.test(id)) {
    return 'Product ID must be 3 to 30 letters, numbers, dashes or underscores.';
  }
  if (products.some((p) => p.id === id)) return `Product ID ${id} already exists.`;
  if (!product.name.trim()) return 'Enter the product name.';
  const factProblem = checkFacts(product);
  if (factProblem) return factProblem;

  const origin = locations.find((l) => l.id === product.originId && l.type === 'Plant');
  const destination = locations.find(
    (l) => l.id === product.destinationId && l.type === 'Destination'
  );
  if (!origin) return 'Choose where the product is sent from.';
  if (!destination) return 'Choose where the product is sent to.';
  const switchedOff = [origin, destination].find((place) => !place.active);
  if (switchedOff) {
    return `${switchedOff.name} is switched off, so it cannot be used for new products.`;
  }

  const dateProblem = checkDates(product, today);
  if (dateProblem) return dateProblem;
  if (!product.location.trim()) return 'Enter the current location.';
  if (product.condition !== 'Good' && !product.note.trim()) {
    return `Add a note to explain why the product is ${product.condition.toLowerCase()}.`;
  }
  return null;
}

export function nextProductId(products: TrackedProduct[]): string {
  const n = nextNumber(products.map((p) => p.id), 'PRD-');
  return `PRD-${String(n).padStart(4, '0')}`;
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

/**
 * Adds one update to a product's history, or refuses it. The web form, a file, and later the
 * mobile app and the AI all have to use this, so they all follow the same rules.
 */
export function recordUpdate(state: TrackingState, update: ProductUpdate): Result<TrackingState> {
  const { status, condition } = update;
  const productId = normaliseProductId(update.productId);
  const product = state.products.find((p) => p.id === productId);
  if (!product) return refuse(`Product ${productId} is not recorded.`);

  const today = malaysianDate(update.at);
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
      today
    ),
  };
  const problem = checkUpdate(previous, { ...update, ...details }, today);
  if (problem) return refuse(problem);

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
  return accept({
    products: state.products.map((p) =>
      p.id === productId ? { ...p, ...details, events: [event, ...p.events] } : p
    ),
    alerts: alertsAfterChange(state.alerts, productId, previous.condition, event),
  });
}

/** Adds a new product with its first history entry, or refuses it. */
export function registerProduct(
  state: TrackingState,
  locations: TrackingLocation[],
  input: NewProduct
): Result<TrackingState> {
  const today = malaysianDate(input.at);
  const problem = checkNewProduct(state.products, locations, input, today);
  if (problem) return refuse(problem);

  const productId = normaliseProductId(input.id);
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
    ...datesForStatus(status, input, today),
    issueType: condition === 'Good' ? '' : input.issueType.trim(),
    events: [event],
  };
  return accept({
    products: [product, ...state.products],
    alerts: alertsAfterChange(state.alerts, productId, 'Good', event),
  });
}
