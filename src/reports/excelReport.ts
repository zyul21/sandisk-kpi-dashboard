import * as XLSX from 'xlsx';
import { computeTrackingKpis, summariseByDestination } from '../product-tracking/domain/kpis';
import { deliveryTiming } from '../product-tracking/domain/lateness';
import { locationName } from '../product-tracking/domain/places';
import { PRODUCT_CONDITIONS } from '../product-tracking/domain/product';
import { checkTargets } from '../product-tracking/domain/targets';
import { computeKpiSummary } from '../production-yield/domain/kpis';
import type {
  DataErrorLog,
  FGUnit,
  ProductionBatch,
  ProductionLine,
  ThresholdAlert,
} from '../production-yield/domain/types';
import { formatDateTime } from '../shared/dates';
import type { Plant } from '../shared/plants';
import { SAMPLE_DATA_NOTICE, type TrackingReportData, fileDate } from './reportData';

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
