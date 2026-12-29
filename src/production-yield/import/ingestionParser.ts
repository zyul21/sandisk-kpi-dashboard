import * as XLSX from 'xlsx';
import type {
  DataErrorLog,
  FGUnit,
  IngestionJob,
  ProductionBatch,
  ShiftType,
} from '../domain/types';

export interface IngestionParseResult {
  job: IngestionJob;
  batches: ProductionBatch[];
  fgUnits: FGUnit[];
  errors: DataErrorLog[];
}

const VALID_PLANTS = new Set(['PLT-BK', 'PLT-PG', 'PLT-JB']);
const VALID_SHIFTS = new Set<ShiftType>(['Shift A', 'Shift B', 'Shift C']);

function formatTimestampNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function buildFgSamplesForBatch(batch: ProductionBatch): FGUnit[] {
  const units: FGUnit[] = [];
  const total = 6;
  const blocked = Math.min(3, Math.max(1, Math.round((batch.fgBlockedCount / Math.max(1, batch.totalUnits)) * 30)));
  for (let i = 0; i < total; i++) {
    const status = i < blocked ? 'BLOCKED' : i === blocked ? 'HOLD' : 'PASSED';
    units.push({
      fgId: `FG-${batch.id.slice(-4)}-${i + 1}`,
      batchId: batch.id,
      lineId: batch.lineId,
      plantId: batch.plantId,
      productSku: batch.productFamily,
      status,
      defectCode: status === 'PASSED' ? null : 'DEF-ING-01',
      defectCategory: status === 'PASSED' ? null : 'Ingested Lot Anomaly',
      blockedReason:
        status === 'PASSED' ? null : `Flagged from ingested batch ${batch.id} (${batch.calibrationStatus})`,
      rootCauseTag: status === 'PASSED' ? null : 'Automated CSV/Email Validation',
      machineId: `${batch.lineId}-M01`,
      shift: batch.shift,
      timestamp: batch.startTime,
    });
  }
  return units;
}

export async function parseSpreadsheetFile(file: File): Promise<IngestionParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const nowStr = formatTimestampNow();
  const jobId = `JOB-${Math.floor(9100 + Math.random() * 899)}`;
  const sourceType = file.name.toLowerCase().endsWith('.csv') ? 'CSV' : 'EXCEL';

  const batches: ProductionBatch[] = [];
  const fgUnits: FGUnit[] = [];
  const errors: DataErrorLog[] = [];
  let missingFieldsCount = 0;
  let totalFieldsChecked = 0;

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const batchId = String(raw.batch_id ?? raw.BatchID ?? '').trim();
    const plantId = String(raw.plant_id ?? raw.PlantID ?? '').trim();
    const lineId = String(raw.line_id ?? raw.LineID ?? '').trim();
    const productFamily = String(raw.product_family ?? raw.Product ?? 'WD_BLACK SN850X 2TB').trim();
    const rawShift = String(raw.shift ?? 'Shift A').trim() as ShiftType;
    const shift: ShiftType = VALID_SHIFTS.has(rawShift) ? rawShift : 'Shift A';
    const operator = String(raw.operator ?? '').trim();
    const totalUnits = Number(raw.total_units ?? 0);
    const passedUnits = Number(raw.passed_units ?? 0);
    const defectUnits = Number(raw.defect_units ?? 0);
    const fgBlockedCount = Number(raw.fg_blocked_count ?? 0);
    const calRaw = String(raw.calibration_status ?? 'Calibrated').trim();
    const calibrationStatus =
      calRaw === 'Drift Detected' || calRaw === 'Maintenance Due' ? calRaw : 'Calibrated';

    totalFieldsChecked += 6;
    if (!operator) {
      missingFieldsCount += 1;
      errors.push({
        id: `ERR-${jobId}-${rowNum}`,
        jobId,
        rowNumber: rowNum,
        field: 'operator',
        severity: 'WARNING',
        message: 'Missing operator ID; defaulted to "UNASSIGNED_OP" by SO4 validator',
        rawSnippet: JSON.stringify(raw).slice(0, 90),
        timestamp: nowStr,
      });
    }

    if (!batchId || !VALID_PLANTS.has(plantId) || !lineId || Number.isNaN(totalUnits) || totalUnits <= 0) {
      missingFieldsCount += 1;
      errors.push({
        id: `ERR-${jobId}-${rowNum}-CRIT`,
        jobId,
        rowNumber: rowNum,
        field: !VALID_PLANTS.has(plantId) ? 'plant_id' : 'batch_id/total_units',
        severity: 'ERROR',
        message: `Row rejected: invalid plant_id ("${plantId}") or missing batch/unit count`,
        rawSnippet: JSON.stringify(raw).slice(0, 90),
        timestamp: nowStr,
      });
      return;
    }

    if (passedUnits > totalUnits || passedUnits < 0) {
      errors.push({
        id: `ERR-${jobId}-${rowNum}-RNG`,
        jobId,
        rowNumber: rowNum,
        field: 'passed_units',
        severity: 'ERROR',
        message: `Yield out-of-bounds: passed_units (${passedUnits}) exceeds total_units (${totalUnits})`,
        rawSnippet: JSON.stringify(raw).slice(0, 90),
        timestamp: nowStr,
      });
      return;
    }

    const yieldPct = Number(((passedUnits / totalUnits) * 100).toFixed(2));
    const defectRate = Number(((defectUnits / totalUnits) * 100).toFixed(2));
    const riskScore = Math.min(98, Math.max(10, Math.round(defectRate * 16 + (fgBlockedCount > 30 ? 15 : 0))));

    const batch: ProductionBatch = {
      id: batchId,
      plantId,
      lineId,
      productFamily,
      shift,
      operator: operator || 'UNASSIGNED_OP',
      startTime: nowStr.slice(0, 16),
      totalUnits,
      passedUnits,
      defectUnits,
      fgBlockedCount,
      yieldPct,
      defectRate,
      oeePct: Number(Math.max(70, Math.min(95, yieldPct - 7.5)).toFixed(1)),
      riskScore,
      calibrationStatus,
    };

    batches.push(batch);
    fgUnits.push(...buildFgSamplesForBatch(batch));
  });

  const missingDataPct =
    totalFieldsChecked > 0 ? Number(((missingFieldsCount / totalFieldsChecked) * 100).toFixed(2)) : 0;
  const hasErrors = errors.some((e) => e.severity === 'ERROR');
  const job: IngestionJob = {
    id: jobId,
    sourceType,
    fileName: file.name,
    timestamp: nowStr,
    rowsProcessed: rows.length,
    rowsAccepted: batches.length,
    missingDataPct,
    freshnessMinutes: 0,
    status: batches.length === 0 ? 'FAILED' : hasErrors || errors.length > 0 ? 'WARNING' : 'VALIDATED',
  };

  return { job, batches, fgUnits, errors };
}

export function parseSimulatedEmail(emailBody: string, label = 'MES_Shift_Report.eml'): IngestionParseResult {
  const nowStr = formatTimestampNow();
  const jobId = `JOB-${Math.floor(9100 + Math.random() * 899)}`;

  const extract = (key: string): string => {
    const regex = new RegExp(`${key}\\s*:\\s*([^|\\n\\r]+)`, 'i');
    const match = emailBody.match(regex);
    return match ? match[1].trim() : '';
  };

  const plantId = extract('Plant') || 'PLT-BK';
  const lineId = extract('Line') || 'LN-BK-03';
  const batchId = extract('Batch') || `B-EML-${Math.floor(100 + Math.random() * 899)}`;
  const productFamily = extract('Product') || 'WD_BLACK SN850X 2TB';
  const rawShift = (extract('Shift') || 'Shift C') as ShiftType;
  const shift: ShiftType = VALID_SHIFTS.has(rawShift) ? rawShift : 'Shift C';
  const operator = extract('Operator');
  const totalUnits = Number(extract('TotalUnits') || 0);
  const passedUnits = Number(extract('PassedUnits') || 0);
  const defectUnits = Number(extract('DefectUnits') || 0);
  const fgBlockedCount = Number(extract('FGBlocked') || 0);
  const calRaw = extract('Calibration');
  const calibrationStatus =
    calRaw === 'Drift Detected' || calRaw === 'Maintenance Due' ? calRaw : 'Calibrated';

  const errors: DataErrorLog[] = [];
  let missingCount = 0;

  if (!operator) {
    missingCount += 1;
    errors.push({
      id: `ERR-${jobId}-OP`,
      jobId,
      rowNumber: 1,
      field: 'Operator',
      severity: 'WARNING',
      message: 'Email parser detected empty Operator field; tagged as EMAIL_UNASSIGNED',
      rawSnippet: emailBody.slice(0, 95),
      timestamp: nowStr,
    });
  }

  const batches: ProductionBatch[] = [];
  const fgUnits: FGUnit[] = [];

  if (!VALID_PLANTS.has(plantId) || totalUnits <= 0 || passedUnits > totalUnits) {
    errors.push({
      id: `ERR-${jobId}-PARSE`,
      jobId,
      rowNumber: 1,
      field: 'TotalUnits / Plant',
      severity: 'ERROR',
      message: 'Failed to validate numeric totals or plant code in simulated email body',
      rawSnippet: emailBody.slice(0, 95),
      timestamp: nowStr,
    });
  } else {
    const yieldPct = Number(((passedUnits / totalUnits) * 100).toFixed(2));
    const defectRate = Number(((defectUnits / totalUnits) * 100).toFixed(2));
    const batch: ProductionBatch = {
      id: batchId,
      plantId,
      lineId,
      productFamily,
      shift,
      operator: operator || 'EMAIL_UNASSIGNED',
      startTime: nowStr.slice(0, 16),
      totalUnits,
      passedUnits,
      defectUnits,
      fgBlockedCount,
      yieldPct,
      defectRate,
      oeePct: Number(Math.max(70, Math.min(95, yieldPct - 6.8)).toFixed(1)),
      riskScore: Math.min(98, Math.max(12, Math.round(defectRate * 15 + (fgBlockedCount > 25 ? 12 : 0)))),
      calibrationStatus,
    };
    batches.push(batch);
    fgUnits.push(...buildFgSamplesForBatch(batch));
  }

  const missingDataPct = Number(((missingCount / 8) * 100).toFixed(2));
  const job: IngestionJob = {
    id: jobId,
    sourceType: 'EMAIL',
    fileName: label,
    timestamp: nowStr,
    rowsProcessed: 1,
    rowsAccepted: batches.length,
    missingDataPct,
    freshnessMinutes: 0,
    status: batches.length === 0 ? 'FAILED' : errors.length > 0 ? 'WARNING' : 'VALIDATED',
  };

  return { job, batches, fgUnits, errors };
}
