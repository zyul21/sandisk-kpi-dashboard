import { useMemo, useState } from 'react';
import type { AlertStep } from '../shared/alertSteps';
import { PLANTS } from '../shared/plants';
import { type AppUser, can, checkPermission } from '../users/domain/users';
import { moveAlert } from './domain/alerts';
import { computeDataQualitySummary } from './domain/dataQuality';
import { changeFgStatus } from './domain/fgUnits';
import { computeKpiSummary } from './domain/kpis';
import type {
  DataErrorLog,
  FGStatus,
  FGUnit,
  IngestionJob,
  ProductionBatch,
  ShiftType,
  ThresholdAlert,
} from './domain/types';
import {
  type IngestionParseResult,
  parseSimulatedEmail,
  parseSpreadsheetFile,
} from './import/ingestionParser';
import {
  INITIAL_ALERTS,
  INITIAL_BATCHES,
  INITIAL_ERROR_LOGS,
  INITIAL_FG_UNITS,
  INITIAL_INGESTION_JOBS,
  LINES,
} from './sampleData';

/** Holds the factory production data, its plant and shift filters, and what a user can do with it. */
export function useProductionYield(user: AppUser, onSaved: () => void) {
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');
  const [selectedShift, setSelectedShift] = useState<ShiftType | 'ALL'>('ALL');
  const [batches, setBatches] = useState<ProductionBatch[]>(INITIAL_BATCHES);
  const [fgUnits, setFgUnits] = useState<FGUnit[]>(INITIAL_FG_UNITS);
  const [jobs, setJobs] = useState<IngestionJob[]>(INITIAL_INGESTION_JOBS);
  const [errorLogs, setErrorLogs] = useState<DataErrorLog[]>(INITIAL_ERROR_LOGS);
  const [alerts, setAlerts] = useState<ThresholdAlert[]>(INITIAL_ALERTS);
  const [lastIngestBanner, setLastIngestBanner] = useState<string | null>(null);

  const filteredLines = useMemo(
    () => LINES.filter((l) => selectedPlantId === 'ALL' || l.plantId === selectedPlantId),
    [selectedPlantId]
  );
  const filteredBatches = useMemo(
    () =>
      batches.filter(
        (b) =>
          (selectedPlantId === 'ALL' || b.plantId === selectedPlantId) &&
          (selectedShift === 'ALL' || b.shift === selectedShift)
      ),
    [batches, selectedPlantId, selectedShift]
  );
  const filteredAlerts = useMemo(
    () =>
      alerts.filter(
        (a) =>
          (selectedPlantId === 'ALL' || a.plantId === selectedPlantId) &&
          (!a.batchId || filteredBatches.some((b) => b.id === a.batchId))
      ),
    [alerts, selectedPlantId, filteredBatches]
  );
  const kpiSummary = useMemo(() => computeKpiSummary(filteredBatches), [filteredBatches]);
  const qualitySummary = useMemo(
    () => computeDataQualitySummary(jobs, errorLogs),
    [jobs, errorLogs]
  );

  const plantLabel =
    selectedPlantId === 'ALL'
      ? 'All Plants (3)'
      : PLANTS.find((p) => p.id === selectedPlantId)?.name ?? selectedPlantId;

  const saveIngestion = ({ job, batches: newBatches, fgUnits: newUnits, errors }: IngestionParseResult) => {
    setJobs((prev) => [job, ...prev]);
    setErrorLogs((prev) => [...errors, ...prev]);
    setBatches((prev) => {
      const incomingIds = new Set(newBatches.map((b) => b.id));
      return [...newBatches, ...prev.filter((b) => !incomingIds.has(b.id))];
    });
    setFgUnits((prev) => [...newUnits, ...prev]);
    setLastIngestBanner(
      `Job ${job.id} (${job.fileName}): ${job.rowsAccepted}/${job.rowsProcessed} batches accepted, ${job.missingDataPct}% missing fields, ${errors.length} SO4 log entries recorded.`
    );
    onSaved();
  };

  return {
    selectedPlantId,
    setSelectedPlantId,
    selectedShift,
    setSelectedShift,
    scopeLabel: `${plantLabel} · ${selectedShift === 'ALL' ? 'All Shifts' : selectedShift}`,
    batches,
    fgUnits,
    jobs,
    errorLogs,
    alerts,
    filteredLines,
    filteredBatches,
    filteredAlerts,
    kpiSummary,
    qualitySummary,
    lastIngestBanner,

    uploadFile: async (file: File) => {
      if (can(user.role, 'uploadFiles')) saveIngestion(await parseSpreadsheetFile(file));
    },

    readEmail: (emailBody: string, label: string) => {
      if (can(user.role, 'uploadFiles')) saveIngestion(parseSimulatedEmail(emailBody, label));
    },

    changeFgStatus: (fgId: string, status: FGStatus) => {
      if (!can(user.role, 'releaseFgUnits')) return;
      setFgUnits((prev) => changeFgStatus(prev, fgId, status));
    },

    /** Returns the reason it was refused, or null when it was saved. */
    moveAlert: (alertId: string, next: AlertStep, note: string): string | null => {
      const permission = next === 'CLOSED' ? 'closeAlerts' : 'acknowledgeAlerts';
      const refused = checkPermission(user.role, permission);
      if (refused) return refused;
      const result = moveAlert(alerts, alertId, next, note);
      if (!result.ok) return result.problem;
      setAlerts(result.value);
      return null;
    },
  };
}
