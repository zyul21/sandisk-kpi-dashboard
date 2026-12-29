import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardOverview } from './components/DashboardOverview';
import { DrillDownAnalytics } from './components/DrillDownAnalytics';
import { DataIngestionQuality } from './components/DataIngestionQuality';
import { AiInsightsChatbot } from './components/AiInsightsChatbot';
import { AutomatedReportsAlerts } from './components/AutomatedReportsAlerts';
import { SystemArchitectureRoi } from './components/SystemArchitectureRoi';
import { ProductKpiDashboard, type ShippedRange } from './components/ProductKpiDashboard';
import type { NormalDays } from './components/KpiTargetsPanel';
import {
  ProductTracking,
  type NewProductInput,
  type ProductUpdateInput,
} from './components/ProductTracking';
import { ProductAlerts } from './components/ProductAlerts';
import { ProductUpload } from './components/ProductUpload';
import { UsersAndLocations } from './components/UsersAndLocations';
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
import { INITIAL_LOCATIONS, INITIAL_USERS, NO_TRACKING } from './data/mockTrackingData';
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
import type {
  AppUser,
  ProductFilters,
  ProductImportResult,
  TrackingLocation,
  TrackingState,
  TrackingTargets,
} from './types/tracking';
import { computeDataQualitySummary, computeKpiSummary } from './utils/kpiCalculations';
import { parseSimulatedEmail, parseSpreadsheetFile } from './utils/ingestionParser';
import { exportExcelKpiReport, exportPdfKpiReport } from './utils/exporters';
import { HOME_TAB, can, canOpenTab, type Permission } from './utils/permissions';
import {
  DEFAULT_TARGETS,
  NO_PRODUCT_FILTERS,
  addProduct,
  applyProductUpdate,
  checkTargets,
  computeTrackingKpis,
  updateProductAlert,
} from './utils/productTracking';
import { importProducts, readProductFile } from './utils/productImport';
import { malaysianDate } from './utils/dates';

/** Until there is a login page, the app opens as the sample Manager. */
const FIRST_USER = INITIAL_USERS.find((u) => u.role === 'Manager') ?? INITIAL_USERS[0];

const timeNow = () => new Date().toTimeString().slice(0, 5);

export const App: React.FC = () => {
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [currentUserId, setCurrentUserId] = useState(FIRST_USER.id);
  const currentUser = users.find((u) => u.id === currentUserId) ?? FIRST_USER;
  const role = currentUser.role;
  const allowed = (permission: Permission) => can(role, permission);

  const [activeTab, setActiveTab] = useState<NavTab>(HOME_TAB[FIRST_USER.role]);
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');
  const [selectedShift, setSelectedShift] = useState<ShiftType | 'ALL'>('ALL');
  const [lastSynced, setLastSynced] = useState<string | null>(null);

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

  // Product tracking
  const [tracking, setTracking] = useState<TrackingState>(NO_TRACKING);
  const [locations, setLocations] = useState<TrackingLocation[]>(INITIAL_LOCATIONS);
  const [targets, setTargets] = useState<TrackingTargets>(DEFAULT_TARGETS);
  const [shippedRange, setShippedRange] = useState<ShippedRange>({ shippedFrom: '', shippedTo: '' });
  const [productFilters, setProductFilters] = useState<ProductFilters>(NO_PRODUCT_FILTERS);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [lastProductUpload, setLastProductUpload] = useState<ProductImportResult | null>(null);

  // Open every page at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  // An upload waits for the file to be read, so it needs the newest data when it finishes.
  const trackingRef = useRef(tracking);
  useEffect(() => {
    trackingRef.current = tracking;
  }, [tracking]);

  const today = malaysianDate();
  const trackingKpis = useMemo(
    () => computeTrackingKpis(tracking.products, locations, today),
    [tracking.products, locations, today]
  );
  const targetChecks = useMemo(() => checkTargets(trackingKpis, targets), [trackingKpis, targets]);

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

  const openAlertsCount = useMemo(
    () =>
      alerts.filter((a) => a.status === 'OPEN').length +
      tracking.alerts.filter((a) => a.status === 'OPEN').length,
    [alerts, tracking.alerts]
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

  const handleSwitchUser = (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    setCurrentUserId(user.id);
    setActiveTab(HOME_TAB[user.role]);
  };

  const handleShowProducts = useCallback((filters: Partial<ProductFilters>) => {
    setProductFilters({ ...NO_PRODUCT_FILTERS, ...filters });
    setSelectedProductId(null);
    setActiveTab('products');
  }, []);

  const handleOpenProduct = (productId: string) => {
    setProductFilters(NO_PRODUCT_FILTERS);
    setSelectedProductId(productId);
    setActiveTab('products');
  };

  // The mobile app and the AI can use applyProductUpdate in the same way, with their own source.
  const handleUpdateProduct = (input: ProductUpdateInput) => {
    if (!allowed('updateProducts')) return;
    const update = {
      ...input,
      at: new Date().toISOString(),
      by: currentUser.name,
      source: 'Web' as const,
    };
    setTracking((prev) => applyProductUpdate(prev, update));
    setLastSynced(timeNow());
  };

  const handleAddProduct = (input: NewProductInput) => {
    if (!allowed('updateProducts')) return;
    const product = {
      ...input,
      at: new Date().toISOString(),
      by: currentUser.name,
      source: 'Web' as const,
    };
    setTracking((prev) => addProduct(prev, product));
    setProductFilters(NO_PRODUCT_FILTERS);
    setSelectedProductId(product.id);
    setLastSynced(timeNow());
  };

  const handleUploadProducts = async (file: File) => {
    if (!allowed('uploadFiles')) return;
    try {
      const productFile = await readProductFile(file);
      const { state, result } = importProducts(trackingRef.current, productFile, locations, {
        fileName: file.name,
        by: currentUser.name,
        at: new Date().toISOString(),
      });
      setTracking(state);
      setLastProductUpload(result);
      if (result.added + result.updated > 0) setLastSynced(timeNow());
    } catch (error) {
      setLastProductUpload({
        fileName: file.name,
        added: 0,
        updated: 0,
        unchanged: 0,
        rejected: [],
        ignoredColumns: [],
        fileError: error instanceof Error ? error.message : 'The file could not be read.',
      });
    }
  };

  const handleUpdateProductAlert = (
    alertId: string,
    status: 'ACKNOWLEDGED' | 'CLOSED',
    note: string
  ) => {
    if (!allowed(status === 'CLOSED' ? 'closeAlerts' : 'acknowledgeAlerts')) return;
    const entry = { at: new Date().toISOString(), by: currentUser.name, note };
    setTracking((prev) => updateProductAlert(prev, alertId, status, entry));
  };

  const handleAddUser = (name: string, newRole: UserRole) =>
    setUsers((prev) => [
      ...prev,
      { id: `USR-${String(prev.length + 1).padStart(2, '0')}`, name, role: newRole, active: true },
    ]);

  const handleAddLocation = (name: string, type: TrackingLocation['type']) =>
    setLocations((prev) => [
      ...prev,
      { id: `${type === 'Plant' ? 'PLT' : 'DST'}-${prev.length + 1}`, name, type, active: true, normalDays: null },
    ]);

  const handleSaveTargets = (next: TrackingTargets, normalDays: NormalDays) => {
    if (!allowed('setTargets')) return;
    setTargets(next);
    setLocations((prev) =>
      prev.map((l) => (l.id in normalDays ? { ...l, normalDays: normalDays[l.id] } : l))
    );
  };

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
    if (!allowed('releaseFgUnits')) return;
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
    setLastSynced(timeNow());
    setLastIngestBanner(
      `Job ${result.job.id} (${result.job.fileName}): ${result.job.rowsAccepted}/${result.job.rowsProcessed} batches accepted, ${result.job.missingDataPct}% missing fields, ${result.errors.length} SO4 log entries recorded.`
    );
  };

  const handleUploadFile = async (file: File) => {
    if (!allowed('uploadFiles')) return;
    const result = await parseSpreadsheetFile(file);
    applyIngestionResult(result);
  };

  const handleParseEmail = (emailBody: string, label: string) => {
    if (!allowed('uploadFiles')) return;
    const result = parseSimulatedEmail(emailBody, label);
    applyIngestionResult(result);
  };

  const handleUpdateAlertStatus = (
    alertId: string,
    status: ThresholdAlert['status'],
    auditNote?: string
  ) => {
    if (!allowed(status === 'RESOLVED' ? 'closeAlerts' : 'acknowledgeAlerts')) return;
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

  const trackingReport = { ...tracking, locations, targets, today };

  const handleExportPdf = () => {
    exportPdfKpiReport({
      plants: PLANTS,
      lines: filteredLines,
      batches: filteredBatches,
      alerts: filteredAlerts,
      qualitySummary,
      scopeLabel,
      tracking: trackingReport,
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
      scopeLabel,
      tracking: trackingReport,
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
          users={users.filter((u) => u.active)}
          currentUserId={currentUser.id}
          onSwitchUser={handleSwitchUser}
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
          {activeTab === 'tracking-kpi' && (
            <ProductKpiDashboard
              products={tracking.products}
              locations={locations}
              today={today}
              range={shippedRange}
              onChangeRange={setShippedRange}
              targets={targets}
              canSetTargets={allowed('setTargets')}
              canUpload={allowed('uploadFiles')}
              onSaveTargets={handleSaveTargets}
              onShowProducts={handleShowProducts}
              onOpenProduct={handleOpenProduct}
              onGoToUpload={() => setActiveTab('ingestion')}
            />
          )}

          {activeTab === 'products' && (
            <ProductTracking
              products={tracking.products}
              locations={locations}
              today={today}
              filters={productFilters}
              onChangeFilters={setProductFilters}
              selectedProductId={selectedProductId}
              onSelectProduct={setSelectedProductId}
              canUpdate={allowed('updateProducts')}
              onAddProduct={handleAddProduct}
              onUpdateProduct={handleUpdateProduct}
            />
          )}

          {activeTab === 'users' && canOpenTab(role, 'users') && (
            <UsersAndLocations
              users={users}
              currentUserId={currentUser.id}
              locations={locations}
              onAddUser={handleAddUser}
              onChangeUser={(userId, patch) =>
                setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...patch } : u)))
              }
              onAddLocation={handleAddLocation}
              onToggleLocation={(id) =>
                setLocations((prev) =>
                  prev.map((l) => (l.id === id ? { ...l, active: !l.active } : l))
                )
              }
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardOverview
              role={role}
              canAcknowledge={allowed('acknowledgeAlerts')}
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
              canReleaseFgUnits={allowed('releaseFgUnits')}
            />
          )}

          {activeTab === 'ingestion' && (
            <div className="space-y-5">
              <ProductUpload
                canUpload={allowed('uploadFiles')}
                lastResult={lastProductUpload}
                onUploadFile={handleUploadProducts}
                onShowDashboard={() => setActiveTab('tracking-kpi')}
              />
              <DataIngestionQuality
                canUpload={allowed('uploadFiles')}
                jobs={jobs}
                errorLogs={errorLogs}
                qualitySummary={qualitySummary}
                onUploadFile={handleUploadFile}
                onParseEmail={handleParseEmail}
                lastIngestBanner={lastIngestBanner}
              />
            </div>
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
              productAlerts={
                <ProductAlerts
                  alerts={tracking.alerts}
                  products={tracking.products}
                  locations={locations}
                  targetChecks={targetChecks}
                  lateNowCount={trackingKpis.lateNow}
                  canAcknowledge={allowed('acknowledgeAlerts')}
                  canClose={allowed('closeAlerts')}
                  onUpdateAlert={handleUpdateProductAlert}
                  onOpenProduct={handleOpenProduct}
                  onShowLateNow={() =>
                    handleShowProducts({ status: 'In Transit', lateOnly: true })
                  }
                />
              }
              canAcknowledge={allowed('acknowledgeAlerts')}
              canClose={allowed('closeAlerts')}
              canManageSchedules={allowed('manageSchedules')}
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
                      ? { ...s, lastGenerated: `${new Date().toLocaleDateString('en-CA')} ${timeNow()}` }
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