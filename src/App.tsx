import React, { useMemo, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardOverview } from './components/DashboardOverview';
import { DrillDownAnalytics } from './components/DrillDownAnalytics';
import { DataIngestionQuality } from './components/DataIngestionQuality';
import { AiInsightsChatbot } from './components/AiInsightsChatbot';
import { AutomatedReportsAlerts } from './components/AutomatedReportsAlerts';
import { SystemArchitectureRoi } from './components/SystemArchitectureRoi';
import {
  BASELINE_TREND,
  INITIAL_ALERTS,
  INITIAL_BATCHES,
  INITIAL_ERROR_LOGS,
  INITIAL_FG_UNITS,
  INITIAL_INGESTION_JOBS,
  INITIAL_REPORT_SCHEDULES,
  INITIAL_ROOT_CAUSES,
  LINES,
  PLANTS,
} from './data/mockManufacturingData';
import type {
  DataErrorLog,
  DrillDownSelection,
  FGStatus,
  FGUnit,
  IngestionJob,
  NavTab,
  ProductionBatch,
  ReportSchedule,
  ShiftType,
  ThresholdAlert,
  UserRole,
} from './types/kpi';
import { computeDataQualitySummary, computeKpiSummary } from './utils/kpiCalculations';
import { parseSimulatedEmail, parseSpreadsheetFile } from './utils/ingestionParser';
import { exportExcelKpiReport, exportPdfKpiReport } from './utils/exporters';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [role, setRole] = useState<UserRole>('Engineer');
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');
  const [selectedShift, setSelectedShift] = useState<ShiftType | 'ALL'>('ALL');
  const [lastSynced, setLastSynced] = useState<string>('16:30 MYT');

  const [batches, setBatches] = useState<ProductionBatch[]>(INITIAL_BATCHES);
  const [fgUnits, setFgUnits] = useState<FGUnit[]>(INITIAL_FG_UNITS);
  const [jobs, setJobs] = useState<IngestionJob[]>(INITIAL_INGESTION_JOBS);
  const [errorLogs, setErrorLogs] = useState<DataErrorLog[]>(INITIAL_ERROR_LOGS);
  const [alerts, setAlerts] = useState<ThresholdAlert[]>(INITIAL_ALERTS);
  const [schedules, setSchedules] = useState<ReportSchedule[]>(INITIAL_REPORT_SCHEDULES);
  const [lastIngestBanner, setLastIngestBanner] = useState<string | null>(null);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);

  const [drillSelection, setDrillSelection] = useState<DrillDownSelection>({
    plantId: null,
    lineId: null,
    batchId: null,
    fgId: null,
  });

  // Filtered views based on TopBar plant/shift filters
  const filteredLines = useMemo(
    () =>
      selectedPlantId === 'ALL'
        ? LINES
        : LINES.filter((l) => l.plantId === selectedPlantId),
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
        (a) => selectedPlantId === 'ALL' || a.plantId === selectedPlantId
      ),
    [alerts, selectedPlantId]
  );

  const kpiSummary = useMemo(() => computeKpiSummary(filteredBatches), [filteredBatches]);
  const qualitySummary = useMemo(
    () => computeDataQualitySummary(jobs, errorLogs),
    [jobs, errorLogs]
  );

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'OPEN').length,
    [alerts]
  );

  const qualityIssuesCount = useMemo(
    () => errorLogs.filter((e) => e.severity === 'ERROR').length,
    [errorLogs]
  );

  const scopeLabel = useMemo(() => {
    const plantLabel =
      selectedPlantId === 'ALL'
        ? 'All Plants (3)'
        : PLANTS.find((p) => p.id === selectedPlantId)?.name ?? selectedPlantId;
    return `${plantLabel} · ${selectedShift === 'ALL' ? 'All Shifts' : selectedShift}`;
  }, [selectedPlantId, selectedShift]);

  const handleDrillToLine = (plantId: string, lineId: string) => {
    setDrillSelection({
      plantId,
      lineId,
      batchId: null,
      fgId: null,
    });
    setActiveTab('drilldown');
  };

  const handleInvestigateWithAi = (prompt: string) => {
    setPendingAiPrompt(prompt);
    setActiveTab('ai-rca');
  };

  const handleUpdateFgStatus = (fgId: string, status: FGStatus) => {
    setFgUnits((prev) =>
      prev.map((u) =>
        u.fgId === fgId
          ? {
              ...u,
              status,
              defectCode: status === 'PASSED' ? null : u.defectCode,
              defectCategory: status === 'PASSED' ? null : u.defectCategory,
              blockedReason: status === 'PASSED' ? null : u.blockedReason,
              rootCauseTag: status === 'PASSED' ? 'QA Released' : u.rootCauseTag,
            }
          : u
      )
    );
  };

  const applyIngestionResult = (result: Awaited<ReturnType<typeof parseSpreadsheetFile>>) => {
    setJobs((prev) => [result.job, ...prev]);
    if (result.errors.length > 0) {
      setErrorLogs((prev) => [...result.errors, ...prev]);
    }
    if (result.batches.length > 0) {
      setBatches((prev) => {
        const incomingIds = new Set(result.batches.map((b) => b.id));
        return [...result.batches, ...prev.filter((b) => !incomingIds.has(b.id))];
      });
    }
    if (result.fgUnits.length > 0) {
      setFgUnits((prev) => [...result.fgUnits, ...prev]);
    }
    setLastSynced(new Date().toTimeString().slice(0, 5) + ' MYT');
    setLastIngestBanner(
      `Job ${result.job.id} (${result.job.fileName}): ${result.job.rowsAccepted}/${result.job.rowsProcessed} batches accepted, ${result.job.missingDataPct}% missing fields, ${result.errors.length} SO4 log entries recorded.`
    );
  };

  const handleUploadFile = async (file: File) => {
    const result = await parseSpreadsheetFile(file);
    applyIngestionResult(result);
  };

  const handleParseEmail = (emailBody: string, label: string) => {
    const result = parseSimulatedEmail(emailBody, label);
    applyIngestionResult(result);
  };

  const handleUpdateAlertStatus = (
    alertId: string,
    status: ThresholdAlert['status'],
    auditNote?: string
  ) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status,
              auditNote: auditNote ?? a.auditNote,
            }
          : a
      )
    );
  };

  const handleExportPdf = () => {
    exportPdfKpiReport({
      plants: PLANTS,
      lines: filteredLines,
      batches: filteredBatches,
      alerts: filteredAlerts,
      qualitySummary,
      scopeLabel,
    });
  };

  const handleExportExcel = () => {
    exportExcelKpiReport({
      plants: PLANTS,
      lines: filteredLines,
      batches: filteredBatches,
      fgUnits,
      alerts: filteredAlerts,
      errorLogs,
    });
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        role={role}
        openAlertsCount={openAlertsCount}
        qualityIssuesCount={qualityIssuesCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          role={role}
          onChangeRole={setRole}
          plants={PLANTS}
          selectedPlantId={selectedPlantId}
          onChangePlant={setSelectedPlantId}
          selectedShift={selectedShift}
          onChangeShift={setSelectedShift}
          onExportPdf={handleExportPdf}
          onExportExcel={handleExportExcel}
          lastSynced={lastSynced}
          onResetFilters={() => {
            setSelectedPlantId('ALL');
            setSelectedShift('ALL');
          }}
        />

        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardOverview
              role={role}
              plants={PLANTS}
              lines={filteredLines}
              batches={filteredBatches}
              trendPoints={BASELINE_TREND}
              alerts={filteredAlerts}
              qualitySummary={qualitySummary}
              onDrillToLine={handleDrillToLine}
              onNavigateTab={setActiveTab}
              onAcknowledgeAlert={(id) =>
                handleUpdateAlertStatus(id, 'ACKNOWLEDGED', 'Acknowledged from KPI Overview')
              }
            />
          )}

          {activeTab === 'drilldown' && (
            <DrillDownAnalytics
              plants={PLANTS}
              lines={LINES}
              batches={batches}
              fgUnits={fgUnits}
              selection={drillSelection}
              onChangeSelection={setDrillSelection}
              onInvestigateWithAi={handleInvestigateWithAi}
              onUpdateFgStatus={handleUpdateFgStatus}
            />
          )}

          {activeTab === 'ingestion' && (
            <DataIngestionQuality
              jobs={jobs}
              errorLogs={errorLogs}
              qualitySummary={qualitySummary}
              onUploadFile={handleUploadFile}
              onParseEmail={handleParseEmail}
              lastIngestBanner={lastIngestBanner}
            />
          )}

          {activeTab === 'ai-rca' && (
            <AiInsightsChatbot
              plants={PLANTS}
              lines={LINES}
              batches={batches}
              fgUnits={fgUnits}
              rootCauses={INITIAL_ROOT_CAUSES}
              alerts={alerts}
              initialPrompt={pendingAiPrompt}
              onConsumeInitialPrompt={() => setPendingAiPrompt(null)}
              onDrillDownTarget={(target) => {
                setDrillSelection({
                  plantId: target.plantId ?? null,
                  lineId: target.lineId ?? null,
                  batchId: target.batchId ?? null,
                  fgId: null,
                });
                setActiveTab('drilldown');
              }}
            />
          )}

          {activeTab === 'reports' && (
            <AutomatedReportsAlerts
              kpiSummary={kpiSummary}
              qualitySummary={qualitySummary}
              alerts={filteredAlerts}
              schedules={schedules}
              onExportPdf={handleExportPdf}
              onExportExcel={handleExportExcel}
              onToggleSchedule={(id) =>
                setSchedules((prev) =>
                  prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
                )
              }
              onTriggerScheduleNow={(id) =>
                setSchedules((prev) =>
                  prev.map((s) =>
                    s.id === id
                      ? { ...s, lastGenerated: `${new Date().toISOString().slice(0, 16).replace('T', ' ')} MYT` }
                      : s
                  )
                )
              }
              onUpdateAlertStatus={handleUpdateAlertStatus}
            />
          )}

          {activeTab === 'architecture' && <SystemArchitectureRoi />}
        </main>
      </div>
    </div>
  );
};

export default App;