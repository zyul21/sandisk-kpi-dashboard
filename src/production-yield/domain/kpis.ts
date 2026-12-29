import type { ProductionBatch, ProductionLine, RagStatus, ShiftType } from './types';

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
