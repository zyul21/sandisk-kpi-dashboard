import type {
  DataErrorLog,
  FGUnit,
  IngestionJob,
  Plant,
  ProductionBatch,
  ProductionLine,
  RagStatus,
  RootCauseItem,
  ShiftType,
  ThresholdAlert,
} from '../types/kpi';

export interface KpiSummary {
  totalUnits: number;
  passedUnits: number;
  defectUnits: number;
  fgBlockedCount: number;
  yieldPct: number;
  defectRate: number;
  avgOeePct: number;
  avgRiskScore: number;
  batchCount: number;
}

export function computeKpiSummary(batches: ProductionBatch[]): KpiSummary {
  if (batches.length === 0) {
    return {
      totalUnits: 0,
      passedUnits: 0,
      defectUnits: 0,
      fgBlockedCount: 0,
      yieldPct: 0,
      defectRate: 0,
      avgOeePct: 0,
      avgRiskScore: 0,
      batchCount: 0,
    };
  }

  const totalUnits = batches.reduce((sum, b) => sum + b.totalUnits, 0);
  const passedUnits = batches.reduce((sum, b) => sum + b.passedUnits, 0);
  const defectUnits = batches.reduce((sum, b) => sum + b.defectUnits, 0);
  const fgBlockedCount = batches.reduce((sum, b) => sum + b.fgBlockedCount, 0);
  const avgOeePct = batches.reduce((sum, b) => sum + b.oeePct, 0) / batches.length;
  const avgRiskScore = batches.reduce((sum, b) => sum + b.riskScore, 0) / batches.length;

  const yieldPct = totalUnits > 0 ? (passedUnits / totalUnits) * 100 : 0;
  const defectRate = totalUnits > 0 ? (defectUnits / totalUnits) * 100 : 0;

  return {
    totalUnits,
    passedUnits,
    defectUnits,
    fgBlockedCount,
    yieldPct: Number(yieldPct.toFixed(2)),
    defectRate: Number(defectRate.toFixed(2)),
    avgOeePct: Number(avgOeePct.toFixed(1)),
    avgRiskScore: Math.round(avgRiskScore),
    batchCount: batches.length,
  };
}

export function getYieldRag(yieldPct: number): RagStatus {
  if (yieldPct >= 96.0) return 'GREEN';
  if (yieldPct >= 94.0) return 'AMBER';
  return 'RED';
}

export function getDefectRag(defectRate: number): RagStatus {
  if (defectRate <= 2.2) return 'GREEN';
  if (defectRate <= 3.0) return 'AMBER';
  return 'RED';
}

export function getBlockedRag(fgBlockedCount: number, batchCount = 1): RagStatus {
  const avgPerBatch = batchCount > 0 ? fgBlockedCount / batchCount : fgBlockedCount;
  if (avgPerBatch <= 20) return 'GREEN';
  if (avgPerBatch <= 30) return 'AMBER';
  return 'RED';
}

export function ragBadgeClasses(rag: RagStatus): string {
  switch (rag) {
    case 'GREEN':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'AMBER':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'RED':
      return 'bg-red-50 text-red-700 border-red-200';
  }
}

export function ragLabel(rag: RagStatus): string {
  switch (rag) {
    case 'GREEN':
      return 'On Target';
    case 'AMBER':
      return 'Watchlist';
    case 'RED':
      return 'Breach';
  }
}

export interface HeatmapCell {
  lineId: string;
  lineName: string;
  plantId: string;
  shift: ShiftType;
  defectRate: number | null;
  fgBlocked: number;
}

export function buildLineShiftHeatmap(
  lines: ProductionLine[],
  batches: ProductionBatch[]
): HeatmapCell[] {
  const shifts: ShiftType[] = ['Shift A', 'Shift B', 'Shift C'];
  const cells: HeatmapCell[] = [];

  for (const line of lines) {
    for (const shift of shifts) {
      const matching = batches.filter((b) => b.lineId === line.id && b.shift === shift);
      if (matching.length === 0) {
        cells.push({
          lineId: line.id,
          lineName: line.name,
          plantId: line.plantId,
          shift,
          defectRate: null,
          fgBlocked: 0,
        });
      } else {
        const summary = computeKpiSummary(matching);
        cells.push({
          lineId: line.id,
          lineName: line.name,
          plantId: line.plantId,
          shift,
          defectRate: summary.defectRate,
          fgBlocked: summary.fgBlockedCount,
        });
      }
    }
  }
  return cells;
}

export interface DataQualitySummary {
  avgMissingPct: number;
  latestFreshnessMinutes: number;
  totalRowsProcessed: number;
  totalRowsAccepted: number;
  qualityScorePct: number;
  errorCount: number;
  warningCount: number;
}

export function computeDataQualitySummary(
  jobs: IngestionJob[],
  errors: DataErrorLog[]
): DataQualitySummary {
  const totalRowsProcessed = jobs.reduce((s, j) => s + j.rowsProcessed, 0);
  const totalRowsAccepted = jobs.reduce((s, j) => s + j.rowsAccepted, 0);
  const avgMissingPct =
    jobs.length > 0
      ? Number((jobs.reduce((s, j) => s + j.missingDataPct, 0) / jobs.length).toFixed(2))
      : 0;
  const latestFreshnessMinutes =
    jobs.length > 0 ? Math.min(...jobs.map((j) => j.freshnessMinutes)) : 0;

  const acceptanceRatio = totalRowsProcessed > 0 ? (totalRowsAccepted / totalRowsProcessed) * 100 : 100;
  const qualityScorePct = Number(Math.max(0, acceptanceRatio - avgMissingPct * 0.5).toFixed(1));

  return {
    avgMissingPct,
    latestFreshnessMinutes,
    totalRowsProcessed,
    totalRowsAccepted,
    qualityScorePct,
    errorCount: errors.filter((e) => e.severity === 'ERROR').length,
    warningCount: errors.filter((e) => e.severity === 'WARNING').length,
  };
}

export interface WhatIfParams {
  thermalDriftC: number; // -5 to +15 C
  lineSpeedPct: number; // 80 to 120 %
  humidityRh: number; // 30 to 55 %
}

export interface WhatIfResult {
  projectedYieldPct: number;
  projectedDefectRate: number;
  projectedOeePct: number;
  projectedFgBlocked: number;
  riskScore: number;
}

export function simulateWhatIf(
  baseline: KpiSummary,
  params: WhatIfParams
): WhatIfResult {
  // Decision Intelligence / Monte Carlo deterministic response surface
  const thermalPenalty = Math.max(0, params.thermalDriftC) * 0.28 + Math.max(0, -params.thermalDriftC) * 0.08;
  const speedPenalty = Math.max(0, params.lineSpeedPct - 100) * 0.14;
  const humidityPenalty = params.humidityRh < 40 ? (40 - params.humidityRh) * 0.22 : 0;

  const totalYieldDelta = -(thermalPenalty + speedPenalty + humidityPenalty) + 1.4;
  const projectedYieldPct = Number(
    Math.min(99.2, Math.max(82.0, baseline.yieldPct + totalYieldDelta)).toFixed(2)
  );
  const projectedDefectRate = Number(
    Math.max(0.5, baseline.defectRate - totalYieldDelta * 0.68).toFixed(2)
  );
  const oeeGain = (params.lineSpeedPct - 100) * 0.25 - (thermalPenalty + humidityPenalty) * 1.1;
  const projectedOeePct = Number(
    Math.min(97.0, Math.max(60.0, baseline.avgOeePct + oeeGain)).toFixed(1)
  );
  const blockFactor = projectedDefectRate / Math.max(0.5, baseline.defectRate);
  const projectedFgBlocked = Math.max(12, Math.round(baseline.fgBlockedCount * blockFactor));
  const riskScore = Math.min(
    99,
    Math.max(8, Math.round(projectedDefectRate * 15 + (45 - Math.min(45, params.humidityRh)) * 1.2))
  );

  return {
    projectedYieldPct,
    projectedDefectRate,
    projectedOeePct,
    projectedFgBlocked,
    riskScore,
  };
}

export interface ChatbotResponse {
  answer: string;
  rankedCauses: string[];
  recommendedAction: string;
  drillDownTarget?: {
    plantId?: string;
    lineId?: string;
    batchId?: string;
    label: string;
  };
}

export function answerNlpQuery(
  query: string,
  context: {
    plants: Plant[];
    lines: ProductionLine[];
    batches: ProductionBatch[];
    fgUnits: FGUnit[];
    rootCauses: RootCauseItem[];
    alerts: ThresholdAlert[];
  }
): ChatbotResponse {
  const q = query.toLowerCase();

  // Query 1: Line 3 / Defect spike (Slide 17 canonical example)
  if (q.includes('line 3') || q.includes('ln-bk-03') || q.includes('defect')) {
    const line3Batches = context.batches.filter(
      (b) => b.lineId === 'LN-BK-03' || b.lineId.endsWith('03')
    );
    const bkLine3 = context.batches.filter((b) => b.lineId === 'LN-BK-03');
    const summary = computeKpiSummary(bkLine3.length ? bkLine3 : line3Batches);

    return {
      answer: `Line 3 (LN-BK-03 · SMT Reflow at Batu Kawan Fab 1) currently shows a ${summary.defectRate}% Defect Rate and ${summary.fgBlockedCount} FG Blocked units across ${summary.batchCount} batches (Yield ${summary.yieldPct}%). AI historical correlation flags thermal reflow excursion as the primary driver.`,
      rankedCauses: [
        `#1 Reflow Oven Zone-4 Thermal Drift (RF-OVEN-04) — 91% confidence (+2.8% defect contribution)`,
        `#2 Cleanroom Ionizer Humidity Drop (<38% RH) — 83% confidence (ECC/ESD parity holds)`,
        `#3 Shift A/B Continuous Run Without Coupon Calibration — 71% confidence`,
      ],
      recommendedAction:
        'Recalibrate RF-OVEN-04 Zone-4 PID (-6°C offset), restore Bay 3 humidity to 45% RH, and inspect blocked SN850X units in batch B-2611-BK3A.',
      drillDownTarget: {
        plantId: 'PLT-BK',
        lineId: 'LN-BK-03',
        batchId: 'B-2611-BK3A',
        label: 'Drill down to Batu Kawan → Line 3 → B-2611-BK3A',
      },
    };
  }

  // Query 2: Blocked FG units / Penang
  if (q.includes('block') || q.includes('fg') || q.includes('penang') || q.includes('hold')) {
    const isPenang = q.includes('penang');
    const filteredUnits = context.fgUnits.filter(
      (u) => u.status !== 'PASSED' && (!isPenang || u.plantId === 'PLT-PG')
    );
    const blockedOnly = filteredUnits.filter((u) => u.status === 'BLOCKED');
    const sampleIds = blockedOnly
      .slice(0, 4)
      .map((u) => `${u.fgId} (${u.defectCode ?? 'PENDING'})`)
      .join(', ');

    return {
      answer: `Found ${blockedOnly.length} sampled BLOCKED FG records (${filteredUnits.length} total BLOCKED/HOLD) ${
        isPenang ? 'in Penang Assembly & Test (PLT-PG)' : 'across all active plants'
      }. Top flagged units: ${sampleIds || 'None'}.`,
      rankedCauses: context.rootCauses
        .slice(0, 3)
        .map((r) => `#${r.rank} ${r.title} (${r.confidencePct}% confidence · ${r.fgBlockedImpact} FG units impacted)`),
      recommendedAction: isPenang
        ? 'Inspect Burn-In Line 2 (LN-PG-02) batch B-2611-PG2B and verify eMES-AT2 defect codes.'
        : 'Prioritize Batu Kawan Line 3 (88 blocked units) and Penang Line 2 (32 blocked units).',
      drillDownTarget: isPenang
        ? {
            plantId: 'PLT-PG',
            lineId: 'LN-PG-02',
            batchId: 'B-2611-PG2B',
            label: 'Inspect Penang Line 2 FG Units',
          }
        : {
            plantId: 'PLT-BK',
            lineId: 'LN-BK-03',
            label: 'Inspect Highest-Blocked Line (LN-BK-03)',
          },
    };
  }

  // Query 3: Predict / Yield / Forecast / Next shift
  if (q.includes('predict') || q.includes('forecast') || q.includes('yield') || q.includes('next')) {
    const overall = computeKpiSummary(context.batches);
    return {
      answer: `Current plant-wide Yield is ${overall.yieldPct}% (target ≥96.0%). Danial's Time-Series & Regression model predicts a dip to 94.2% at t+1 (Nov 26) and 93.7% at t+2 if LN-BK-03 thermal drift continues uncorrected.`,
      rankedCauses: [
        `t+1 Forecast Risk: 89/100 on LN-BK-03 (predicted +43 FG blocked units)`,
        `t+1 Watchlist: LN-PG-02 Burn-In Test showing 3.2% defect rate trend`,
        `MPC Corrective Vector: Restoring RF-OVEN-04 recovers +1.9% yield within 1 shift`,
      ],
      recommendedAction:
        'Apply MPC thermal offset on LN-BK-03 now and schedule preventive collet swap on LN-BK-02 before Shift B.',
      drillDownTarget: {
        plantId: 'PLT-BK',
        lineId: 'LN-BK-02',
        label: 'Inspect Watchlist Line 2 (LN-BK-02)',
      },
    };
  }

  // Fallback intelligent summary
  const summary = computeKpiSummary(context.batches);
  const openCritical = context.alerts.filter((a) => a.status === 'OPEN' && a.severity === 'CRITICAL').length;
  return {
    answer: `Live SanDisk KPI Summary across ${summary.batchCount} batches: Yield ${summary.yieldPct}%, Defect Rate ${summary.defectRate}%, FG Blocked ${summary.fgBlockedCount} units, with ${openCritical} open critical threshold breaches.`,
    rankedCauses: context.rootCauses
      .slice(0, 3)
      .map((r) => `#${r.rank} ${r.title} — ${r.confidencePct}% confidence`),
    recommendedAction:
      'Ask about "Line 3 defect rate", "blocked FG units in Penang", or "predict yield drop next shift" for targeted drill-down.',
    drillDownTarget: {
      plantId: 'PLT-BK',
      lineId: 'LN-BK-03',
      label: 'Jump to Batu Kawan Fab 1 · Line 3',
    },
  };
}