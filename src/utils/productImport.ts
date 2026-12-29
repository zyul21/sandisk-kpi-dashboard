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
  ISSUE_TYPES,
  PRODUCT_CONDITIONS,
  addProduct,
  applyProductUpdate,
  defaultLocation,
  locationName,
  normaliseProductId,
  simplifyName,
  statusFromDates,
  validateDates,
  validateNewProduct,
  validateUpdate,
} from './productTracking';
import { malaysianDate, parseDate } from './dates';

interface Row {
  /** The row number the user sees in Excel. */
  number: number;
  values: Record<Column, string>;
}

export interface ProductFile {
  rows: Row[];
  ignoredColumns: string[];
}

/** The columns the system reads, and other names that people often use for them. */
const COLUMNS = {
  product_id: ['id', 'product_no', 'product_number', 'box_id'],
  product_name: ['product', 'name'],
  quantity: ['qty', 'units'],
  sent_from: ['origin', 'from', 'plant'],
  sent_to: ['destination', 'to'],
  shipped_date: ['ship_date', 'shipping_date', 'shipment_date', 'date_shipped'],
  delivered_date: ['delivery_date', 'date_delivered'],
  condition: ['product_condition'],
  status: ['delivery_status'],
  shipment_no: ['shipment', 'shipment_id', 'shipment_number'],
  issue_type: ['issue', 'problem', 'problem_type', 'damage_type'],
  location: ['current_location'],
  checked_by: ['inspector', 'inspected_by'],
  note: ['notes', 'remark', 'remarks', 'comment'],
} satisfies Record<string, string[]>;

type Column = keyof typeof COLUMNS;

const COLUMN_NAMES = Object.keys(COLUMNS) as Column[];

export const REQUIRED_COLUMNS: Column[] = [
  'product_id',
  'product_name',
  'quantity',
  'sent_from',
  'sent_to',
  'shipped_date',
  'delivered_date',
  'condition',
];
export const OPTIONAL_COLUMNS = COLUMN_NAMES.filter((c) => !REQUIRED_COLUMNS.includes(c));

export const PRODUCT_CSV_TEMPLATE = `product_id,product_name,quantity,shipment_no,sent_from,sent_to,shipped_date,delivered_date,condition,issue_type,location,checked_by,note
PRD-0101,WD_BLACK SN850X 2TB,30,SHP-0101,Batu Kawan Fab 1,Singapore,,,Good,,,Aina Sofea,
PRD-0102,SanDisk Extreme PRO 4TB,20,SHP-0102,Penang Assembly & Test,Tokyo,2026-12-28,,Good,,Penang Airport cargo area,Farid Hakim,
PRD-0103,SanDisk Ultra NVMe 1TB,50,SHP-0103,Johor Packaging Plant,Kuala Lumpur,2026-12-21,2026-12-22,Damaged,Torn box,,Tan Mei Ling,Box is torn on one side
`;

/**
 * Excel shows numbers in many ways. This gives dates as 2026-12-20 whatever their format is, and
 * keeps every digit of long numbers such as barcodes, which Excel can show as 6.19E+11.
 */
function makeCellsReadable(sheet: XLSX.WorkSheet, date1904: boolean): void {
  for (const cell of Object.values(sheet) as XLSX.CellObject[]) {
    if (cell?.t !== 'n') continue;
    if (!cell.z || cell.z === 'General') {
      cell.w = String(cell.v);
    } else if (XLSX.SSF.is_date(String(cell.z))) {
      const { y, m, d } = XLSX.SSF.parse_date_code(cell.v as number, { date1904 });
      cell.w = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
}

/** Reads the first sheet of a CSV or Excel file. Throws a readable error if it cannot be used. */
export async function readProductFile(file: File): Promise<ProductFile> {
  let raw: Record<string, unknown>[];
  try {
    const workbook = file.name.toLowerCase().endsWith('.csv')
      ? XLSX.read(await file.text(), { type: 'string', raw: true })
      : XLSX.read(await file.arrayBuffer(), { type: 'array', cellNF: true });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    makeCellsReadable(sheet, workbook.Workbook?.WBProps?.date1904 ?? false);
    raw = XLSX.utils.sheet_to_json(sheet, {
      defval: '',
      raw: false,
      blankrows: true,
    });
  } catch {
    throw new Error('The file could not be read. It may be damaged or not a CSV or Excel file.');
  }
  if (!raw.some((r) => Object.values(r).some((value) => String(value).trim()))) {
    throw new Error('The file has no product rows.');
  }

  // Columns without a heading get a name that starts with __EMPTY.
  const headings = Object.keys(raw[0]).filter((heading) => !heading.startsWith('__EMPTY'));
  const headingOf = new Map<Column, string>();
  for (const column of COLUMN_NAMES) {
    for (const name of [column, ...COLUMNS[column]]) {
      const heading = headings.find((h) => simplifyName(h) === simplifyName(name));
      if (heading === undefined) continue;
      headingOf.set(column, heading);
      break;
    }
  }
  const missing = REQUIRED_COLUMNS.filter((column) => !headingOf.has(column));
  if (missing.length > 0) {
    throw new Error(`The file is missing these columns: ${missing.join(', ')}.`);
  }

  const used = new Set(headingOf.values());
  return {
    ignoredColumns: headings.filter((heading) => !used.has(heading)),
    rows: raw.map((r, index) => ({
      // SheetJS keeps the sheet row, counted from 0, in this hidden property.
      number: ((r as { __rowNum__?: number }).__rowNum__ ?? index + 1) + 1,
      values: Object.fromEntries(
        COLUMN_NAMES.map((column) => {
          const heading = headingOf.get(column);
          return [column, heading === undefined ? '' : String(r[heading]).trim()];
        })
      ) as Row['values'],
    })),
  };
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
    const dateProblem = validateDates(dates, today);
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
      if (!origin.active || !destination.active) {
        const [place, column] = origin.active ? [destination, 'sent_to'] : [origin, 'sent_from'];
        return reject(
          `${place.name} is switched off, so it cannot be used for new products (${column}).`
        );
      }
      const product = {
        id: productId,
        name: row.product_name,
        originId: origin.id,
        destinationId: destination.id,
        shipmentNo: row.shipment_no,
        issueType,
        ...details,
      };
      const problem = validateNewProduct(next.products, locations, product, today);
      if (problem) return reject(problem);
      next = addProduct(next, product);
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
    const problem = validateUpdate(latest, details, today);
    if (problem) return reject(problem);
    next = applyProductUpdate(next, {
      productId,
      ...details,
      // An empty cell keeps what is already recorded.
      shipmentNo: row.shipment_no || undefined,
      issueType: issueType || undefined,
    });
    result.updated += 1;
  });

  return { state: next, result };
}

function listOf(values: (DeliveryStatus | ProductCondition)[]): string {
  return `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`;
}
