import type { UserRole } from './kpi';

export type DeliveryStatus = 'Packed' | 'In Transit' | 'Delivered';

export type ProductCondition = 'Good' | 'Damaged' | 'Missing';

/** Where an update came from. 'Mobile' and 'AI' are reserved for the apps that will be linked later. */
export type UpdateSource = 'Web' | 'Upload' | 'Mobile' | 'AI';

export interface TrackingEvent {
  id: string;
  /** ISO date and time. */
  at: string;
  status: DeliveryStatus;
  condition: ProductCondition;
  location: string;
  by: string;
  source: UpdateSource;
  note: string;
  /** Written by the system, for example "Quantity: 30 → 40". */
  changes: string[];
}

/** Facts about one box. A date is text such as "2026-12-20", or null when it has not happened yet. */
export interface DeliveryDetails {
  /** Number of units in the box. */
  quantity: number;
  /** Boxes that travel together share this number. Empty when it is not known. */
  shipmentNo: string;
  shippedDate: string | null;
  deliveredDate: string | null;
  /** What is wrong, for example "Torn box". Empty when the condition is Good or no type was given. */
  issueType: string;
}

/** One box of a product. */
export interface TrackedProduct extends DeliveryDetails {
  id: string;
  name: string;
  originId: string;
  destinationId: string;
  /** Newest first. The first event is the current state of the product. */
  events: [TrackingEvent, ...TrackingEvent[]];
}

/**
 * One change to one product. Every source (web form, file, and later mobile and AI) sends this.
 * Delivery details that are left out stay as they are.
 */
export type ProductUpdate = { productId: string } & Omit<TrackingEvent, 'id' | 'changes'> &
  Partial<DeliveryDetails>;

export type NewProduct = Pick<TrackedProduct, 'id' | 'name' | 'originId' | 'destinationId'> &
  DeliveryDetails &
  Omit<TrackingEvent, 'id' | 'changes'>;

export type ProductAlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'CLOSED';

export interface ProductAlertLogEntry {
  at: string;
  by: string;
  action: string;
  note: string;
}

export interface ProductAlert {
  id: string;
  productId: string;
  type: Exclude<ProductCondition, 'Good'>;
  status: ProductAlertStatus;
  /** Oldest first. The first entry is when the alert was opened. */
  log: [ProductAlertLogEntry, ...ProductAlertLogEntry[]];
}

export interface TrackingState {
  products: TrackedProduct[];
  alerts: ProductAlert[];
}

export interface TrackingTargets {
  minGoodPct: number;
  maxDamagedPct: number;
  maxMissingPct: number;
  minOnTimePct: number;
}

export interface TrackingLocation {
  id: string;
  name: string;
  type: 'Plant' | 'Destination';
  active: boolean;
  /** Days a delivery to this destination should take. Null for plants, or when it is not set. */
  normalDays: number | null;
}

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
  active: boolean;
}

export interface ProductFilters {
  search: string;
  originId: string;
  destinationId: string;
  status: DeliveryStatus | 'ALL';
  condition: ProductCondition | 'ALL';
  issueType: string;
  lateOnly: boolean;
  /** Dates such as "2026-12-20", or empty for no limit. */
  shippedFrom: string;
  shippedTo: string;
}

export interface ProductImportResult {
  fileName: string;
  added: number;
  updated: number;
  unchanged: number;
  rejected: { row: number; productId: string; reason: string }[];
  /** Columns in the file that the system does not use. */
  ignoredColumns: string[];
  /** Set when the file could not be read at all. */
  fileError: string | null;
}
