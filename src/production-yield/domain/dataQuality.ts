import type { DataErrorLog, IngestionJob } from './types';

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
