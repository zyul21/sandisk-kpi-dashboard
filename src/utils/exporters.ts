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
  formatDateTime,
  locationName,
  percentOf,
  summariseByDestination,
} from './productTracking';
import { PRODUCT_CSV_TEMPLATE } from './productImport';

export interface TrackingReportData {
  products: TrackedProduct[];
  alerts: ProductAlert[];
  locations: TrackingLocation[];
  targets: TrackingTargets;
}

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
    { Metric: 'Generated Timestamp', Value: new Date().toLocaleString() },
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
  const { products, alerts, locations, targets } = tracking;
  const kpis = computeTrackingKpis(products);
  const nameOf = (id: string) => locationName(locations, id);
  const append = (rows: Record<string, string | number>[], sheetName: string) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), sheetName);

  append(
    [
      { Metric: 'Total Products', Value: kpis.total },
      { Metric: 'Packed', Value: kpis.byStatus.Packed },
      { Metric: 'In Transit', Value: kpis.byStatus['In Transit'] },
      { Metric: 'Delivered', Value: kpis.byStatus.Delivered },
      ...checkTargets(kpis, targets).flatMap((c) => [
        { Metric: c.condition, Value: kpis.byCondition[c.condition] },
        { Metric: `${c.condition} %`, Value: c.actualPct ?? 'No data' },
        {
          Metric: `${c.condition} % ${c.condition === 'Good' ? 'target (at least)' : 'limit (no more than)'}`,
          Value: c.limitPct,
        },
      ]),
      { Metric: 'Open Product Alerts', Value: alerts.filter((a) => a.status !== 'CLOSED').length },
    ],
    'Tracking_Summary'
  );

  append(
    products.map((p) => ({
      Product_ID: p.id,
      Product_Name: p.name,
      Sent_From: nameOf(p.originId),
      Sent_To: nameOf(p.destinationId),
      Status: p.events[0].status,
      Condition: p.events[0].condition,
      Current_Location: p.events[0].location,
      Last_Checked: formatDateTime(p.events[0].at),
      Checked_By: p.events[0].by,
      Note: p.events[0].note,
    })),
    'Products'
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

/** The standard PDF fonts only have Western European letters, so other symbols are replaced. */
function pdfText(text: string): string {
  return text
    .replaceAll('≤', '<=')
    .replaceAll('≥', '>=')
    .replaceAll('→', '->')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\n\x20-\x7E\xA0-\xFF]/gu, '?');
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
    doc.text(title, 14, y);
    autoTable(doc, {
      startY: y + 4,
      head: [head],
      body: body.length > 0 ? body : [[{ content: 'Nothing to report.', colSpan: head.length }]],
      headStyles: { fillColor: [74, 14, 23], textColor: 255 },
      ...options,
      styles: { fontSize: 8.5, ...options.styles },
      didParseCell: ({ cell }) => {
        cell.text = cell.text.map(pdfText);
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
  doc.text(`Generated: ${new Date().toLocaleString()}   |   SWE4949A`, 14, 21);

  // Product tracking
  const { products, locations, targets } = tracking;
  const kpis = computeTrackingKpis(products);
  const checks = checkTargets(kpis, targets);
  const nameOf = (id: string) => locationName(locations, id);
  const withPct = (count: number, total: number) => {
    const pct = percentOf(count, total);
    return pct === null ? `${count}` : `${count} (${pct}%)`;
  };

  addSection(
    '1. Product Tracking Summary',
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
        { content: 'Target or limit', colSpan: 4 },
        ...checks.map(
          (c) =>
            `${c.condition === 'Good' ? '≥' : '≤'} ${c.limitPct}%${
              c.actualPct === null ? '' : c.met ? ' (met)' : ' (not met)'
            }`
        ),
      ],
    ],
    { styles: { halign: 'center' } }
  );

  addSection(
    '2. Product Condition by Destination',
    ['Destination', 'Total', 'Delivered', ...PRODUCT_CONDITIONS],
    summariseByDestination(products, locations).map((d) => [
      d.name,
      `${d.kpis.total}`,
      `${d.kpis.byStatus.Delivered}`,
      ...PRODUCT_CONDITIONS.map((c) => `${d.kpis.byCondition[c]}`),
    ])
  );

  addSection(
    '3. Open Product Alerts',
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
    `4. Production KPI Summary (${pdfText(scopeLabel)})`,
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
    '5. Production Line Performance',
    ['Plant', 'Line', 'Batches', 'Yield %', 'Defect Rate', 'FG Blocked', 'AI Risk'],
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
    '6. Active Production Alerts',
    ['Severity', 'Line / Batch', 'Metric', 'Value vs Limit', 'Recommended Action'],
    alerts
      .filter(
        (a) =>
          a.status !== 'RESOLVED' && (!a.batchId || batches.some((b) => b.id === a.batchId))
      )
      .map((a) => [
        a.severity,
        `${a.lineId}${a.batchId ? ` / ${a.batchId}` : ''}`,
        a.metric,
        `${a.currentValue} (${a.thresholdValue})`,
        a.aiRecommendation,
      ]),
    { columnStyles: { 4: { cellWidth: 72 } } }
  );

  doc.save(`SanDisk_KPI_Report_${fileDate()}.pdf`);
}
