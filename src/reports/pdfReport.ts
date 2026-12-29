import jsPDF from 'jspdf';
import autoTable, { type CellInput, type UserOptions } from 'jspdf-autotable';
import { computeTrackingKpis, summariseByDestination } from '../product-tracking/domain/kpis';
import { deliveryTiming, isLateNow } from '../product-tracking/domain/lateness';
import { locationName } from '../product-tracking/domain/places';
import { PRODUCT_CONDITIONS } from '../product-tracking/domain/product';
import { type TargetCheck, checkTargets } from '../product-tracking/domain/targets';
import type { DataQualitySummary } from '../production-yield/domain/dataQuality';
import { computeKpiSummary } from '../production-yield/domain/kpis';
import type {
  ProductionBatch,
  ProductionLine,
  ThresholdAlert,
} from '../production-yield/domain/types';
import { formatDate, formatDateTime } from '../shared/dates';
import { percentOf } from '../shared/numbers';
import type { Plant } from '../shared/plants';
import { SAMPLE_DATA_NOTICE, type TrackingReportData, fileDate } from './reportData';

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
      .filter((a) => a.status !== 'CLOSED')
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
