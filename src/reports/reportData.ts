import type {
  ProductAlert,
  TrackedProduct,
  TrackingLocation,
  TrackingTargets,
} from '../product-tracking/domain/types';

export interface TrackingReportData {
  products: TrackedProduct[];
  alerts: ProductAlert[];
  locations: TrackingLocation[];
  targets: TrackingTargets;
  today: string;
}

export const SAMPLE_DATA_NOTICE = 'Prototype with sample data. AI and mobile are not linked yet.';

/** Today's local date for file names, for example 2026-12-29. */
export const fileDate = () => new Date().toLocaleDateString('en-CA');
