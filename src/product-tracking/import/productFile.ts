import * as XLSX from 'xlsx';
import { simplifyName } from '../../shared/text';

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
