import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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

export function downloadSampleCsvTemplate(): void {
  const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'sandisk_kpi_sample_template.csv';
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
}): void {
  const { plants, lines, batches, fgUnits, alerts, errorLogs } = params;
  const overall = computeKpiSummary(batches);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary
  const summaryRows = [
    { Metric: 'Generated Timestamp', Value: new Date().toLocaleString() },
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

  // Sheet 2: Plant & Line Breakdown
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
      Yield_Pct: s.yieldPct,
      Target_Yield_Pct: line.targetYieldPct,
      Defect_Rate_Pct: s.defectRate,
      FG_Blocked: s.fgBlockedCount,
      Avg_Risk_Score: s.avgRiskScore,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lineRows), 'Plant_Line_KPIs');

  // Sheet 3: Batch Details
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

  // Sheet 4: Blocked/Hold FG Units
  const blockedFgRows = fgUnits
    .filter((u) => u.status !== 'PASSED')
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

  // Sheet 5: SO4 Data Quality Logs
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

  XLSX.writeFile(wb, `SanDisk_KPI_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportPdfKpiReport(params: {
  plants: Plant[];
  lines: ProductionLine[];
  batches: ProductionBatch[];
  alerts: ThresholdAlert[];
  qualitySummary: DataQualitySummary;
  scopeLabel: string;
}): void {
  const { plants, lines, batches, alerts, qualitySummary, scopeLabel } = params;
  const overall = computeKpiSummary(batches);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // SanDisk Maroon Header Banner
  doc.setFillColor(74, 14, 23);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('SanDisk Centralized Manufacturing KPI Report', 14, 13);
  doc.setFontSize(9.5);
  doc.text(
    `Scope: ${scopeLabel}   |   Generated: ${new Date().toLocaleString()}   |   SWE4949A Automated Report`,
    14,
    21
  );

  // Executive KPI Summary Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text('1. Executive KPI Summary (Validated Against Live Dashboard)', 14, 38);

  autoTable(doc, {
    startY: 42,
    head: [['Yield %', 'Defect Rate %', 'FG Blocked Count', 'Avg OEE %', 'Total Units', 'Data Quality Score']],
    body: [
      [
        `${overall.yieldPct}%`,
        `${overall.defectRate}%`,
        `${overall.fgBlockedCount}`,
        `${overall.avgOeePct}%`,
        overall.totalUnits.toLocaleString(),
        `${qualitySummary.qualityScorePct}% (${qualitySummary.avgMissingPct}% missing)`,
      ],
    ],
    headStyles: { fillColor: [74, 14, 23], textColor: 255 },
    styles: { fontSize: 9, halign: 'center' },
  });

  // Plant & Line Breakdown
  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.text('2. Line-Level Performance & Threshold Status', 14, afterSummaryY);

  const lineBody = lines.map((line) => {
    const plantName = plants.find((p) => p.id === line.plantId)?.name ?? line.plantId;
    const s = computeKpiSummary(batches.filter((b) => b.lineId === line.id));
    return [
      plantName,
      line.name,
      `${s.batchCount}`,
      `${s.yieldPct}%`,
      `${s.defectRate}%`,
      `${s.fgBlockedCount}`,
      `${s.avgRiskScore}/100`,
    ];
  });

  autoTable(doc, {
    startY: afterSummaryY + 4,
    head: [['Plant', 'Line', 'Batches', 'Yield %', 'Defect Rate', 'FG Blocked', 'AI Risk']],
    body: lineBody,
    headStyles: { fillColor: [184, 84, 80], textColor: 255 },
    styles: { fontSize: 8.5 },
  });

  // Active Alerts & AI Corrective Actions
  const afterLinesY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.text('3. Active Threshold Breaches & AI Corrective Recommendations', 14, afterLinesY);

  autoTable(doc, {
    startY: afterLinesY + 4,
    head: [['Severity', 'Line / Batch', 'Metric', 'Value vs Limit', 'AI Recommended Action']],
    body: alerts.slice(0, 6).map((a) => [
      a.severity,
      `${a.lineId}${a.batchId ? ` / ${a.batchId}` : ''}`,
      a.metric,
      `${a.currentValue} (${a.thresholdValue})`,
      a.aiRecommendation,
    ]),
    headStyles: { fillColor: [74, 14, 23], textColor: 255 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    columnStyles: { 4: { cellWidth: 72 } },
  });

  doc.save(`SanDisk_KPI_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}