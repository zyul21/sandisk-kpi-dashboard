import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable, { type CellInput, type UserOptions } from 'jspdf-autotable';
import type {
  DataErrorLog,
  FGUnit,
  Plant,
  ProductionBatch,
  ProductionLine,
  ThresholdAlert,
} from '../types/kpi';
import { computeKpiSummary, type DataQualitySummary } from './kpiCalculations';
import { SAMPLE_CSV_CONTENT } from '../data/mockManufacturingData';
import type {
  ProductAlert,
  TrackedProduct,
  TrackingLocation,
  TrackingTargets,
} from '../types/tracking';
import {
  PRODUCT_CONDITIONS,
  checkTargets,
  computeTrackingKpis,
  deliveryTiming,
  formatDateTime,
  isLateNow,
  locationName,
  percentOf,
  summariseByDestination,
  type TargetCheck,
} from './productTracking';
import { formatDate } from './dates';
import { PRODUCT_CSV_TEMPLATE } from './productImport';

export interface TrackingReportData {
  products: TrackedProduct[];
  alerts: ProductAlert[];
  locations: TrackingLocation[];
  targets: TrackingTargets;
  today: string;
}

const SAMPLE_DATA_NOTICE = 'Prototype with sample data. AI and mobile are not linked yet.';

/** Today's local date for file names, for example 2026-12-29. */
const fileDate = () => new Date().toLocaleDateString('en-CA');

export function downloadSampleCsvTemplate(): void {
  downloadCsv(SAMPLE_CSV_CONTENT, 'sandisk_kpi_sample_template.csv');
}

export function downloadProductCsvTemplate(): void {
  downloadCsv(PRODUCT_CSV_TEMPLATE, 'product_tracking_sample.csv');
}

function downloadCsv(content: string, fileName: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExcelKpiReport(params: {
  plants: Plant[];
  lines: ProductionLine[];
  batches: ProductionBatch[];
  fgUnits: FGUnit[];
  alerts: ThresholdAlert[];
  errorLogs: DataErrorLog[];
  scopeLabel: string;
  tracking: TrackingReportData;
}): void {
  const { plants, lines, batches, fgUnits, alerts, errorLogs, scopeLabel, tracking } = params;
  const overall = computeKpiSummary(batches);

  const wb = XLSX.utils.book_new();
  appendTrackingSheets(wb, tracking);

  // Production summary
  const summaryRows = [
    { Metric: 'Notice', Value: SAMPLE_DATA_NOTICE },
    { Metric: 'Generated Timestamp', Value: formatDateTime(new Date().toISOString()) },
    { Metric: 'Production Scope', Value: scopeLabel },
    { Metric: 'Active Batches', Value: overall.batchCount },
    { Metric: 'Total Units Produced', Value: overall.totalUnits },
    { Metric: 'Passed Units', Value: overall.passedUnits },
    { Metric: 'Yield %', Value: `${overall.yieldPct}%` },
    { Metric: 'Defect Rate %', Value: `${overall.defectRate}%` },
    { Metric: 'FG Blocked Count', Value: overall.fgBlockedCount },
    { Metric: 'Average OEE %', Value: `${overall.avgOeePct}%` },
    { Metric: 'Open Alerts', Value: alerts.filter((a) => a.status === 'OPEN').length },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'KPI_Summary');

  // Plant & Line Breakdown
  const lineRows = lines.map((line) => {
    const plant = plants.find((p) => p.id === line.plantId);
    const lineBatches = batches.filter((b) => b.lineId === line.id);
    const s = computeKpiSummary(lineBatches);
    return {
      Plant_ID: line.plantId,
      Plant_Name: plant?.name ?? line.plantId,
      Line_ID: line.id,
      Line_Name: line.name,
      Batches: s.batchCount,
      Total_Units: s.totalUnits,
      Yield_Pct: s.batchCount > 0 ? s.yieldPct : 'No data',
      Target_Yield_Pct: line.targetYieldPct,
      Defect_Rate_Pct: s.batchCount > 0 ? s.defectRate : 'No data',
      FG_Blocked: s.batchCount > 0 ? s.fgBlockedCount : 'No data',
      Avg_Risk_Score: s.batchCount > 0 ? s.avgRiskScore : 'No data',
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lineRows), 'Plant_Line_KPIs');

  // Batch Details
  const batchRows = batches.map((b) => ({
    Batch_ID: b.id,
    Plant_ID: b.plantId,
    Line_ID: b.lineId,
    Product: b.productFamily,
    Shift: b.shift,
    Operator: b.operator,
    Total_Units: b.totalUnits,
    Passed_Units: b.passedUnits,
    Defect_Units: b.defectUnits,
    FG_Blocked: b.fgBlockedCount,
    Yield_Pct: b.yieldPct,
    Defect_Rate_Pct: b.defectRate,
    Risk_Score: b.riskScore,
    Calibration: b.calibrationStatus,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(batchRows), 'Batch_Records');

  // Blocked/Hold FG Units of the exported batches
  const exportedBatchIds = new Set(batches.map((b) => b.id));
  const blockedFgRows = fgUnits
    .filter((u) => u.status !== 'PASSED' && exportedBatchIds.has(u.batchId))
    .map((u) => ({
      FG_ID: u.fgId,
      Batch_ID: u.batchId,
      Line_ID: u.lineId,
      Plant_ID: u.plantId,
      SKU: u.productSku,
      Status: u.status,
      Defect_Code: u.defectCode ?? '',
      Root_Cause: u.rootCauseTag ?? '',
      Reason: u.blockedReason ?? '',
    }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(blockedFgRows), 'Blocked_FG_Units');

  // SO4 Data Quality Logs
  const qualityRows = errorLogs.map((e) => ({
    Log_ID: e.id,
    Job_ID: e.jobId,
    Row: e.rowNumber,
    Field: e.field,
    Severity: e.severity,
    Message: e.message,
    Timestamp: e.timestamp,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(qualityRows), 'SO4_Quality_Logs');

  XLSX.writeFile(wb, `SanDisk_KPI_Report_${fileDate()}.xlsx`);
}

function appendTrackingSheets(wb: XLSX.WorkBook, tracking: TrackingReportData): void {
  const { products, alerts, locations, targets, today } = tracking;
  const kpis = computeTrackingKpis(products, locations, today);
  const nameOf = (id: string) => locationName(locations, id);
  const append = (rows: Record<string, string | number>[], sheetName: string) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), sheetName);

  append(
    [
      { Metric: 'Notice', Value: SAMPLE_DATA_NOTICE },
      { Metric: 'Total Products', Value: kpis.total },
      { Metric: 'Packed', Value: kpis.byStatus.Packed },
      { Metric: 'In Transit', Value: kpis.byStatus['In Transit'] },
      { Metric: 'Delivered', Value: kpis.byStatus.Delivered },
      { Metric: 'Total Units', Value: kpis.units },
      ...PRODUCT_CONDITIONS.flatMap((c) => [
        { Metric: c, Value: kpis.byCondition[c] },
        { Metric: `${c} Units`, Value: kpis.unitsByCondition[c] },
      ]),
      ...checkTargets(kpis, targets).flatMap((c) => [
        { Metric: `${c.measure} %`, Value: c.actualPct ?? 'No data' },
        {
          Metric: `${c.measure} % ${c.atLeast ? 'target (at least)' : 'limit (no more than)'}`,
          Value: c.limitPct,
        },
      ]),
      { Metric: 'Average Delivery Days', Value: kpis.averageDays ?? 'No data' },
      { Metric: 'Arrived Late', Value: kpis.arrivedLate },
      { Metric: 'Late Now (still in transit)', Value: kpis.lateNow },
      { Metric: 'Open Product Alerts', Value: alerts.filter((a) => a.status !== 'CLOSED').length },
    ],
    'Tracking_Summary'
  );

  append(
    products.map((p) => {
      const { days, normalDays, late } = deliveryTiming(p, locations, today);
      return {
        Product_ID: p.id,
        Product_Name: p.name,
        Quantity: p.quantity,
        Shipment_No: p.shipmentNo,
        Sent_From: nameOf(p.originId),
        Sent_To: nameOf(p.destinationId),
        Shipped_Date: p.shippedDate ?? '',
        Delivered_Date: p.deliveredDate ?? '',
        Days: days ?? '',
        Normal_Days: normalDays ?? '',
        Late: late ? 'Yes' : 'No',
        Status: p.events[0].status,
        Condition: p.events[0].condition,
        Problem_Type: p.issueType,
        Current_Location: p.events[0].location,
        Last_Checked: formatDateTime(p.events[0].at),
        Checked_By: p.events[0].by,
        Note: p.events[0].note,
      };
    }),
    'Products'
  );

  append(
    summariseByDestination(products, locations, today).map((d) => ({
      Destination: d.name,
      Total: d.kpis.total,
      Units: d.kpis.units,
      Delivered: d.kpis.byStatus.Delivered,
      Good: d.kpis.byCondition.Good,
      Damaged: d.kpis.byCondition.Damaged,
      Missing: d.kpis.byCondition.Missing,
      On_Time_Pct: d.kpis.onTimePct ?? 'No data',
      Average_Days: d.kpis.averageDays ?? 'No data',
      Normal_Days: d.normalDays ?? 'Not set',
      Arrived_Late: d.kpis.arrivedLate,
      Late_Now: d.kpis.lateNow,
    })),
    'Destinations'
  );

  append(
    products.flatMap((p) =>
      p.events.toReversed().map((e) => ({
        Product_ID: p.id,
        Date_Time: formatDateTime(e.at),
        Status: e.status,
        Condition: e.condition,
        Location: e.location,
        Checked_By: e.by,
        Source: e.source,
        Changes: e.changes.join('; '),
        Note: e.note,
      }))
    ),
    'Movement_History'
  );

  append(
    alerts.flatMap((a) =>
      a.log.map((entry) => ({
        Alert_ID: a.id,
        Product_ID: a.productId,
        Type: a.type,
        Alert_Status: a.status,
        Date_Time: formatDateTime(entry.at),
        Action: entry.action,
        By: entry.by,
        Note: entry.note,
      }))
    ),
    'Product_Alerts'
  );
}

/** Symbols outside basic Western text that the standard PDF font can still print. */
const EXTRA_PDF_SYMBOLS = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';

/** The standard PDF font has no other symbols or scripts, so those are replaced. */
function pdfText(text: string): string {
  const readable = text
    .replaceAll('≤', '<=')
    .replaceAll('≥', '>=')
    .replaceAll('→', '->')
    .replace(/[\t\u2009\u202F]/g, ' ');
  return Array.from(readable, (char) =>
    /[\n\x20-\x7E\xA0-\xFF]/.test(char) || EXTRA_PDF_SYMBOLS.includes(char) ? char : '?'
  ).join('');
}

export function exportPdfKpiReport(params: {
  plants: Plant[];
  lines: ProductionLine[];
  batches: ProductionBatch[];
  alerts: ThresholdAlert[];
  qualitySummary: DataQualitySummary;
  scopeLabel: string;
  tracking: TrackingReportData;
}): void {
  const { plants, lines, batches, alerts, qualitySummary, scopeLabel, tracking } = params;
  const overall = computeKpiSummary(batches);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = 38;
  let hasReplacedText = false;
  let sectionNumber = 0;

  /** Adds a numbered heading and a table, and starts a new page when there is little room left. */
  const addSection = (
    title: string,
    head: string[],
    body: CellInput[][],
    options: Pick<UserOptions, 'styles' | 'columnStyles'> = {}
  ) => {
    if (y > 255) {
      doc.addPage();
      y = 20;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    sectionNumber += 1;
    doc.text(`${sectionNumber}. ${title}`, 14, y);
    autoTable(doc, {
      startY: y + 4,
      head: [head],
      body: body.length > 0 ? body : [[{ content: 'Nothing to report.', colSpan: head.length }]],
      headStyles: { fillColor: [74, 14, 23], textColor: 255 },
      ...options,
      styles: { fontSize: 8.5, ...options.styles },
      didParseCell: ({ cell }) => {
        const printed = cell.text.map(pdfText);
        hasReplacedText ||= printed.join('').split('?').length > cell.text.join('').split('?').length;
        cell.text = printed;
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  };

  // SanDisk Maroon Header Banner
  doc.setFillColor(74, 14, 23);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('SanDisk Centralized KPI Report', 14, 13);
  doc.setFontSize(9.5);
  doc.text(
    `Generated: ${formatDateTime(new Date().toISOString())}   |   ${SAMPLE_DATA_NOTICE}`,
    14,
    21
  );

  // Product tracking
  const { products, locations, targets, today } = tracking;
  const kpis = computeTrackingKpis(products, locations, today);
  const targetText = (measure: TargetCheck['measure']) => {
    const check = checkTargets(kpis, targets).find((c) => c.measure === measure) as TargetCheck;
    const result = check.actualPct === null ? '' : check.met ? ' (met)' : ' (not met)';
    return `${check.atLeast ? '≥' : '≤'} ${check.limitPct}%${result}`;
  };
  const nameOf = (id: string) => locationName(locations, id);
  const withPct = (count: number, total: number) => {
    const pct = percentOf(count, total);
    return pct === null ? `${count}` : `${count} (${pct}%)`;
  };

  addSection(
    'Product Tracking Summary',
    ['Total', 'Packed', 'In Transit', 'Delivered', ...PRODUCT_CONDITIONS],
    [
      [
        `${kpis.total}`,
        `${kpis.byStatus.Packed}`,
        `${kpis.byStatus['In Transit']}`,
        `${kpis.byStatus.Delivered}`,
        ...PRODUCT_CONDITIONS.map((c) => withPct(kpis.byCondition[c], kpis.total)),
      ],
      [
        `${kpis.units.toLocaleString()} units`,
        '',
        '',
        '',
        ...PRODUCT_CONDITIONS.map((c) => `${kpis.unitsByCondition[c].toLocaleString()} units`),
      ],
      [{ content: 'Target or limit', colSpan: 4 }, ...PRODUCT_CONDITIONS.map(targetText)],
    ],
    { styles: { halign: 'center' } }
  );

  addSection(
    'Delivery Time',
    ['On Time', 'On-Time Target', 'Average Days', 'Arrived Late', 'Late Now (in transit)'],
    [
      [
        kpis.onTimePct === null ? 'No data' : `${kpis.onTimePct}%`,
        targetText('On time'),
        `${kpis.averageDays ?? 'No data'}`,
        `${kpis.arrivedLate}`,
        `${kpis.lateNow}`,
      ],
    ],
    { styles: { halign: 'center' } }
  );

  addSection(
    'Results by Destination',
    [
      'Destination',
      'Total',
      'Delivered',
      ...PRODUCT_CONDITIONS,
      'On Time',
      'Avg Days',
      'Normal Days',
      'Late',
    ],
    summariseByDestination(products, locations, today).map((d) => [
      d.name,
      `${d.kpis.total}`,
      `${d.kpis.byStatus.Delivered}`,
      ...PRODUCT_CONDITIONS.map((c) => `${d.kpis.byCondition[c]}`),
      d.kpis.onTimePct === null ? '-' : `${d.kpis.onTimePct}%`,
      `${d.kpis.averageDays ?? '-'}`,
      `${d.normalDays ?? '-'}`,
      `${d.kpis.arrivedLate + d.kpis.lateNow}`,
    ])
  );

  addSection(
    'Late Products Still in Transit',
    ['Product', 'Shipment', 'Units', 'Route', 'Shipped', 'Days (Normal)', 'Last Seen'],
    products
      .filter((p) => isLateNow(p, locations, today))
      .map((p) => {
        const { days, normalDays } = deliveryTiming(p, locations, today);
        return [
          p.id,
          p.shipmentNo || '-',
          p.quantity.toLocaleString(),
          `${nameOf(p.originId)} → ${nameOf(p.destinationId)}`,
          p.shippedDate ? formatDate(p.shippedDate) : '-',
          `${days} (${normalDays})`,
          p.events[0].location,
        ];
      })
  );

  addSection(
    'Open Product Alerts',
    ['Product', 'Type', 'Route', 'Alert Status', 'Last Entry'],
    tracking.alerts
      .filter((a) => a.status !== 'CLOSED')
      .map((a) => {
        const product = products.find((p) => p.id === a.productId);
        const last = a.log[a.log.length - 1];
        return [
          a.productId,
          a.type,
          product ? `${nameOf(product.originId)} → ${nameOf(product.destinationId)}` : '',
          a.status,
          `${formatDateTime(last.at)}, ${last.by}: ${last.action}${last.note ? `. ${last.note}` : ''}`,
        ];
      }),
    { columnStyles: { 4: { cellWidth: 72 } } }
  );

  // Factory production
  addSection(
    `Production KPI Summary (${pdfText(scopeLabel)})`,
    ['Yield %', 'Defect Rate %', 'FG Blocked Count', 'Avg OEE %', 'Total Units', 'Data Quality Score'],
    [
      [
        `${overall.yieldPct}%`,
        `${overall.defectRate}%`,
        `${overall.fgBlockedCount}`,
        `${overall.avgOeePct}%`,
        overall.totalUnits.toLocaleString(),
        `${qualitySummary.qualityScorePct}% (${qualitySummary.avgMissingPct}% missing)`,
      ],
    ],
    { styles: { halign: 'center' } }
  );

  addSection(
    'Production Line Performance',
    ['Plant', 'Line', 'Batches', 'Yield %', 'Defect Rate', 'FG Blocked', 'Risk Score'],
    lines.map((line) => {
      const plantName = plants.find((p) => p.id === line.plantId)?.name ?? line.plantId;
      const s = computeKpiSummary(batches.filter((b) => b.lineId === line.id));
      if (s.batchCount === 0) return [plantName, line.name, '0', '-', '-', '-', '-'];
      return [
        plantName,
        line.name,
        `${s.batchCount}`,
        `${s.yieldPct}%`,
        `${s.defectRate}%`,
        `${s.fgBlockedCount}`,
        `${s.avgRiskScore}/100`,
      ];
    })
  );

  addSection(
    'Active Production Alerts',
    ['Severity', 'Line / Batch', 'Metric', 'Value vs Limit', 'Recommended Action'],
    alerts
      .filter((a) => a.status !== 'RESOLVED')
      .map((a) => [
        a.severity,
        `${a.lineId}${a.batchId ? ` / ${a.batchId}` : ''}`,
        a.metric,
        `${a.currentValue} (${a.thresholdValue})`,
        a.aiRecommendation,
      ]),
    { columnStyles: { 4: { cellWidth: 72 } } }
  );

  if (hasReplacedText) {
    if (y > 285) {
      doc.addPage();
      y = 20;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    doc.text(
      'Some characters cannot be shown in this PDF and appear as "?". The Excel report shows them in full.',
      14,
      y
    );
  }

  doc.save(`SanDisk_KPI_Report_${fileDate()}.pdf`);
}
