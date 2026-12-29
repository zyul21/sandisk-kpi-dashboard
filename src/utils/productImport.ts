import * as XLSX from 'xlsx';
import type {
  DeliveryStatus,
  ProductCondition,
  ProductImportResult,
  TrackingLocation,
  TrackingState,
} from '../types/tracking';
import {
  DELIVERY_STATUSES,
  PRODUCT_CONDITIONS,
  addProduct,
  applyProductUpdate,
  defaultLocation,
  locationName,
  normaliseProductId,
  validateNewProduct,
  validateUpdate,
} from './productTracking';

type Row = Record<string, string>;

const REQUIRED_COLUMNS = [
  'product_id',
  'product_name',
  'sent_from',
  'sent_to',
  'status',
  'condition',
] as const;

export const PRODUCT_CSV_TEMPLATE = `product_id,product_name,sent_from,sent_to,status,condition,location,checked_by,note
PRD-0101,WD_BLACK SN850X 2TB,Batu Kawan Fab 1,Singapore,Packed,Good,,Aina Sofea,
PRD-0102,SanDisk Extreme PRO 4TB,Penang Assembly & Test,Tokyo,In Transit,Good,Penang Airport cargo area,Farid Hakim,
PRD-0103,SanDisk Ultra NVMe 1TB,Johor Packaging Plant,Kuala Lumpur,Delivered,Damaged,,Tan Mei Ling,Box is torn on one side
`;

/** "In Transit", "in transit" and "in_transit" all count as the same text. */
const simplify = (text: string) => text.trim().toLowerCase().replace(/[\s_-]+/g, ' ');

/** Reads the first sheet of a CSV or Excel file. Throws a readable error if it cannot be used. */
export async function readProductRows(file: File): Promise<Row[]> {
  let raw: Record<string, unknown>[];
  try {
    const workbook = file.name.toLowerCase().endsWith('.csv')
      ? XLSX.read(await file.text(), { type: 'string', raw: true })
      : XLSX.read(await file.arrayBuffer(), { type: 'array' });
    raw = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
      defval: '',
      raw: false,
      blankrows: true,
    });
  } catch {
    throw new Error('The file could not be read. It may be damaged or not a CSV or Excel file.');
  }

  const rows = raw.map((r) =>
    Object.fromEntries(
      Object.entries(r).map(([key, value]) => [simplify(key).replaceAll(' ', '_'), String(value).trim()])
    )
  );
  if (!rows.some((r) => Object.values(r).some(Boolean))) {
    throw new Error('The file has no product rows.');
  }
  const missing = REQUIRED_COLUMNS.filter((column) => !(column in rows[0]));
  if (missing.length > 0) {
    throw new Error(`The file is missing these columns: ${missing.join(', ')}.`);
  }
  return rows;
}

/** Adds new products and updates existing ones. Rows with a problem are skipped and reported. */
export function importProducts(
  state: TrackingState,
  rows: Row[],
  locations: TrackingLocation[],
  upload: { fileName: string; by: string; at: string }
): { state: TrackingState; result: ProductImportResult } {
  const result: ProductImportResult = {
    fileName: upload.fileName,
    added: 0,
    updated: 0,
    unchanged: 0,
    rejected: [],
    fileError: null,
  };
  const seen = new Set<string>();
  let next = state;

  rows.forEach((row, index) => {
    if (!Object.values(row).some(Boolean)) return;
    const productId = normaliseProductId(row.product_id);
    const reject = (reason: string) =>
      result.rejected.push({ row: index + 2, productId: productId || '(blank)', reason });

    if (!productId) return reject('Product ID is blank.');
    if (seen.has(productId)) return reject('This product ID is repeated in the file.');
    seen.add(productId);

    const status = DELIVERY_STATUSES.find((s) => simplify(s) === simplify(row.status));
    const condition = PRODUCT_CONDITIONS.find((c) => simplify(c) === simplify(row.condition));
    if (!status) return reject(`Status must be ${listOf(DELIVERY_STATUSES)}.`);
    if (!condition) return reject(`Condition must be ${listOf(PRODUCT_CONDITIONS)}.`);

    const findLocation = (type: TrackingLocation['type'], text: string) =>
      locations.find(
        (l) => l.type === type && [l.id, l.name].some((name) => simplify(name) === simplify(text))
      );
    const origin = findLocation('Plant', row.sent_from);
    const destination = findLocation('Destination', row.sent_to);
    if (!origin) return reject(`"${row.sent_from}" is not a known plant (sent_from).`);
    if (!destination) return reject(`"${row.sent_to}" is not a known destination (sent_to).`);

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
      location,
      by: row.checked_by || upload.by,
      source: 'Upload' as const,
      note: row.note ?? '',
    };

    if (!existing) {
      const product = {
        id: productId,
        name: row.product_name,
        originId: origin.id,
        destinationId: destination.id,
        ...details,
      };
      const problem = validateNewProduct(next.products, locations, product);
      if (problem) return reject(problem);
      next = addProduct(next, product);
      result.added += 1;
      return;
    }

    if (existing.originId !== origin.id || existing.destinationId !== destination.id) {
      return reject(
        `This product is already recorded from ${locationName(locations, existing.originId)} to ${locationName(locations, existing.destinationId)}.`
      );
    }
    const latest = existing.events[0];
    if (
      latest.status === status &&
      latest.condition === condition &&
      latest.location === location &&
      (!details.note || latest.note === details.note)
    ) {
      result.unchanged += 1;
      return;
    }
    const problem = validateUpdate(latest, details);
    if (problem) return reject(problem);
    next = applyProductUpdate(next, { productId, ...details });
    result.updated += 1;
  });

  return { state: next, result };
}

function listOf(values: (DeliveryStatus | ProductCondition)[]): string {
  return `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`;
}
