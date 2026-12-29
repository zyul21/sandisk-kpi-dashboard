import { malaysianDate, parseDate } from '../../shared/dates';
import { listOf, simplifyName } from '../../shared/text';
import { checkDates, statusFromDates } from '../domain/deliveryDates';
import { defaultLocation, locationName } from '../domain/places';
import {
  DELIVERY_STATUSES,
  ISSUE_TYPES,
  PRODUCT_CONDITIONS,
  normaliseProductId,
  recordUpdate,
  registerProduct,
} from '../domain/product';
import type { TrackingLocation, TrackingState } from '../domain/types';
import type { ProductFile } from './productFile';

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

/** Reads "50" or "1,020". Returns null when it is not a whole number of 1 or more. */
function parseQuantity(text: string): number | null {
  const digits = /^\d{1,3}(,\d{3})+$/.test(text) ? text.replaceAll(',', '') : text;
  const quantity = Number(digits);
  return digits !== '' && Number.isInteger(quantity) && quantity >= 1 ? quantity : null;
}

/** Adds new products and updates existing ones. Rows with a problem are skipped and reported. */
export function importProducts(
  state: TrackingState,
  { rows, ignoredColumns }: ProductFile,
  locations: TrackingLocation[],
  upload: { fileName: string; by: string; at: string }
): { state: TrackingState; result: ProductImportResult } {
  const result: ProductImportResult = {
    fileName: upload.fileName,
    added: 0,
    updated: 0,
    unchanged: 0,
    rejected: [],
    ignoredColumns,
    fileError: null,
  };
  const today = malaysianDate(upload.at);
  const seen = new Set<string>();
  let next = state;

  rows.forEach(({ number, values: row }) => {
    if (!Object.values(row).some(Boolean)) return;
    const productId = normaliseProductId(row.product_id);
    const reject = (reason: string) =>
      result.rejected.push({ row: number, productId: productId || '(blank)', reason });

    if (!productId) return reject('Product ID is blank.');
    if (seen.has(productId)) return reject('This product ID is repeated in the file.');
    seen.add(productId);

    const condition = PRODUCT_CONDITIONS.find((c) => simplifyName(c) === simplifyName(row.condition));
    if (!condition) return reject(`Condition must be ${listOf(PRODUCT_CONDITIONS)}.`);
    const quantity = parseQuantity(row.quantity);
    if (quantity === null) return reject('Quantity must be a whole number, 1 or more.');

    const wrongDate = (['shipped_date', 'delivered_date'] as const).find(
      (column) => row[column] && !parseDate(row[column])
    );
    if (wrongDate) {
      return reject(
        `"${row[wrongDate]}" is not a date (${wrongDate}). Use 2026-12-20 or 20/12/2026, day first.`
      );
    }
    const dates = {
      shippedDate: parseDate(row.shipped_date),
      deliveredDate: parseDate(row.delivered_date),
    };
    const dateProblem = checkDates(dates, today);
    if (dateProblem) return reject(dateProblem);

    // The dates decide the status. A status column is only used to find mistakes.
    const status = statusFromDates(dates);
    if (row.status) {
      const written = DELIVERY_STATUSES.find((s) => simplifyName(s) === simplifyName(row.status));
      if (!written) return reject(`Status must be ${listOf(DELIVERY_STATUSES)}.`);
      if (written !== status) {
        return reject(`The status is ${written}, but the dates mean ${status}.`);
      }
    }

    const findLocation = (type: TrackingLocation['type'], text: string) =>
      locations.find(
        (l) => l.type === type && [l.id, l.name].some((name) => simplifyName(name) === simplifyName(text))
      );
    const origin = findLocation('Plant', row.sent_from);
    const destination = findLocation('Destination', row.sent_to);
    if (!origin) return reject(`"${row.sent_from}" is not a known plant (sent_from).`);
    if (!destination) return reject(`"${row.sent_to}" is not a known destination (sent_to).`);

    const issueType =
      ISSUE_TYPES.find((type) => simplifyName(type) === simplifyName(row.issue_type)) ??
      row.issue_type;
    const existing = next.products.find((p) => p.id === productId);
    const current = existing?.events[0];
    const location =
      row.location ||
      (current?.status === status
        ? current.location
        : defaultLocation(status, origin.name, destination.name));
    const details = {
      at: upload.at,
      status,
      condition,
      quantity,
      ...dates,
      location,
      by: row.checked_by || upload.by,
      source: 'Upload' as const,
      note: row.note,
    };

    if (!existing) {
      const product = {
        id: productId,
        name: row.product_name,
        originId: origin.id,
        destinationId: destination.id,
        shipmentNo: row.shipment_no,
        issueType,
        ...details,
      };
      const added = registerProduct(next, locations, product);
      if (!added.ok) return reject(added.problem);
      next = added.value;
      result.added += 1;
      return;
    }

    if (row.product_name && simplifyName(row.product_name) !== simplifyName(existing.name)) {
      return reject(`This product ID already belongs to ${existing.name}.`);
    }
    if (existing.originId !== origin.id || existing.destinationId !== destination.id) {
      return reject(
        `This product is already recorded from ${locationName(locations, existing.originId)} to ${locationName(locations, existing.destinationId)}.`
      );
    }
    const latest = existing.events[0];
    const isSame =
      latest.status === status &&
      latest.condition === condition &&
      latest.location === location &&
      existing.quantity === quantity &&
      existing.shippedDate === dates.shippedDate &&
      existing.deliveredDate === dates.deliveredDate &&
      (!row.shipment_no || existing.shipmentNo === row.shipment_no) &&
      (!issueType || condition === 'Good' || existing.issueType === issueType) &&
      (!row.note || latest.note === row.note);
    if (isSame) {
      result.unchanged += 1;
      return;
    }
    const updated = recordUpdate(next, {
      productId,
      ...details,
      // An empty cell keeps what is already recorded.
      shipmentNo: row.shipment_no || undefined,
      issueType: issueType || undefined,
    });
    if (!updated.ok) return reject(updated.problem);
    next = updated.value;
    result.updated += 1;
  });

  return { state: next, result };
}
