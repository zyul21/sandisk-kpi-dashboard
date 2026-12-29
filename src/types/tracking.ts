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
}

export interface TrackedProduct {
  id: string;
  name: string;
  originId: string;
  destinationId: string;
  /** Newest first. The first event is the current state of the product. */
  events: [TrackingEvent, ...TrackingEvent[]];
}

/** One change to one product. Every source (web form, file, and later mobile and AI) sends this. */
export type ProductUpdate = { productId: string } & Omit<TrackingEvent, 'id'>;

export type NewProduct = Pick<TrackedProduct, 'id' | 'name' | 'originId' | 'destinationId'> &
  Omit<TrackingEvent, 'id'>;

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
}

export interface TrackingLocation {
  id: string;
  name: string;
  type: 'Plant' | 'Destination';
  active: boolean;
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
}

export interface ProductImportResult {
  fileName: string;
  added: number;
  updated: number;
  unchanged: number;
  rejected: { row: number; productId: string; reason: string }[];
  /** Set when the file could not be read at all. */
  fileError: string | null;
}
