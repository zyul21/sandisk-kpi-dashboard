import React, { useCallback, useEffect, useState } from 'react';
import { NO_PRODUCT_FILTERS } from '../product-tracking/domain/search';
import { normaliseProductId } from '../product-tracking/domain/product';
import type { ProductFilters } from '../product-tracking/domain/types';
import { ProductAlerts } from '../product-tracking/ui/ProductAlerts';
import { ProductKpiDashboard, type ShippedRange } from '../product-tracking/ui/ProductKpiDashboard';
import { ProductTracking } from '../product-tracking/ui/ProductTracking';
import { ProductUpload } from '../product-tracking/ui/ProductUpload';
import { useProductTracking, type NewProductInput } from '../product-tracking/useProductTracking';
import type { DrillDownSelection } from '../production-yield/domain/types';
import { BASELINE_TREND, INITIAL_ROOT_CAUSES, LINES } from '../production-yield/sampleData';
import { AiInsightsChatbot } from '../production-yield/ui/AiInsightsChatbot';
import { DashboardOverview } from '../production-yield/ui/DashboardOverview';
import { DataIngestionQuality } from '../production-yield/ui/DataIngestionQuality';
import { DrillDownAnalytics } from '../production-yield/ui/DrillDownAnalytics';
import { useProductionYield } from '../production-yield/useProductionYield';
import { exportExcelKpiReport } from '../reports/excelReport';
import { exportPdfKpiReport } from '../reports/pdfReport';
import { AutomatedReportsAlerts } from '../reports/ui/AutomatedReportsAlerts';
import { useReportSchedules } from '../reports/useReportSchedules';
import { PLANTS } from '../shared/plants';
import { can, type Permission } from '../users/domain/users';
import { useUsers } from '../users/useUsers';
import { HOME_TAB, canOpenTab, type NavTab } from './navigation';
import { Sidebar } from './Sidebar';
import { SystemArchitectureRoi } from './SystemArchitectureRoi';
import { TopBar } from './TopBar';
import { UsersAndLocations } from './UsersAndLocations';

/** Puts the business areas together: which page is open, and what each page shows. */
export const App: React.FC = () => {
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const markAsSaved = () => setLastSynced(new Date().toTimeString().slice(0, 5));

  const { users, currentUser, switchUser, addUser, changeUser } = useUsers();
  const tracking = useProductTracking(currentUser, markAsSaved);
  const production = useProductionYield(currentUser, markAsSaved);
  const reports = useReportSchedules(currentUser);
  const role = currentUser.role;
  const allowed = (permission: Permission) => can(role, permission);

  const [activeTab, setActiveTab] = useState<NavTab>(HOME_TAB[role]);
  const [shippedRange, setShippedRange] = useState<ShippedRange>({ shippedFrom: '', shippedTo: '' });
  const [productFilters, setProductFilters] = useState<ProductFilters>(NO_PRODUCT_FILTERS);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);
  const [drillSelection, setDrillSelection] = useState<DrillDownSelection>({
    plantId: null,
    lineId: null,
    batchId: null,
    fgId: null,
  });

  // Open every page at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  const openAlertsCount =
    production.alerts.filter((a) => a.status === 'OPEN').length +
    tracking.alerts.filter((a) => a.status === 'OPEN').length;
  const qualityIssuesCount = production.errorLogs.filter((e) => e.severity === 'ERROR').length;

  const handleSwitchUser = (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    switchUser(user.id);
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

  const handleAddProduct = (input: NewProductInput) => {
    const problem = tracking.addProduct(input);
    if (!problem) handleOpenProduct(normaliseProductId(input.id));
    return problem;
  };

  const productionReport = {
    plants: PLANTS,
    lines: production.filteredLines,
    batches: production.filteredBatches,
    alerts: production.filteredAlerts,
    scopeLabel: production.scopeLabel,
    tracking,
  };
  const handleExportPdf = () =>
    exportPdfKpiReport({ ...productionReport, qualitySummary: production.qualitySummary });
  const handleExportExcel = () =>
    exportExcelKpiReport({
      ...productionReport,
      fgUnits: production.fgUnits,
      errorLogs: production.errorLogs,
    });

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
          selectedPlantId={production.selectedPlantId}
          onChangePlant={production.setSelectedPlantId}
          selectedShift={production.selectedShift}
          onChangeShift={production.setSelectedShift}
          onExportPdf={handleExportPdf}
          onExportExcel={handleExportExcel}
          lastSynced={lastSynced}
          onResetFilters={() => {
            production.setSelectedPlantId('ALL');
            production.setSelectedShift('ALL');
          }}
        />

        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          {activeTab === 'tracking-kpi' && (
            <ProductKpiDashboard
              products={tracking.products}
              locations={tracking.locations}
              today={tracking.today}
              range={shippedRange}
              onChangeRange={setShippedRange}
              targets={tracking.targets}
              canSetTargets={allowed('setTargets')}
              canUpload={allowed('uploadFiles')}
              onSaveTargets={tracking.saveTargets}
              onShowProducts={handleShowProducts}
              onOpenProduct={handleOpenProduct}
              onGoToUpload={() => setActiveTab('ingestion')}
            />
          )}

          {activeTab === 'products' && (
            <ProductTracking
              products={tracking.products}
              locations={tracking.locations}
              today={tracking.today}
              filters={productFilters}
              onChangeFilters={setProductFilters}
              selectedProductId={selectedProductId}
              onSelectProduct={setSelectedProductId}
              canUpdate={allowed('updateProducts')}
              onAddProduct={handleAddProduct}
              onUpdateProduct={tracking.updateProduct}
            />
          )}

          {activeTab === 'users' && canOpenTab(role, 'users') && (
            <UsersAndLocations
              users={users}
              currentUserId={currentUser.id}
              locations={tracking.locations}
              onAddUser={addUser}
              onChangeUser={changeUser}
              onAddLocation={tracking.addPlace}
              onToggleLocation={tracking.togglePlace}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardOverview
              role={role}
              canAcknowledge={allowed('acknowledgeAlerts')}
              plants={PLANTS}
              lines={production.filteredLines}
              batches={production.filteredBatches}
              trendPoints={BASELINE_TREND}
              alerts={production.filteredAlerts}
              qualitySummary={production.qualitySummary}
              onDrillToLine={(plantId, lineId) => {
                setDrillSelection({ plantId, lineId, batchId: null, fgId: null });
                setActiveTab('drilldown');
              }}
              onNavigateTab={setActiveTab}
              onAcknowledgeAlert={(id) =>
                production.moveAlert(id, 'ACKNOWLEDGED', 'Acknowledged from KPI Overview')
              }
            />
          )}

          {activeTab === 'drilldown' && (
            <DrillDownAnalytics
              plants={PLANTS}
              lines={LINES}
              batches={production.batches}
              fgUnits={production.fgUnits}
              selection={drillSelection}
              onChangeSelection={setDrillSelection}
              onInvestigateWithAi={(prompt) => {
                setPendingAiPrompt(prompt);
                setActiveTab('ai-rca');
              }}
              onUpdateFgStatus={production.changeFgStatus}
              canReleaseFgUnits={allowed('releaseFgUnits')}
            />
          )}

          {activeTab === 'ingestion' && (
            <div className="space-y-5">
              <ProductUpload
                canUpload={allowed('uploadFiles')}
                lastResult={tracking.lastUpload}
                onUploadFile={tracking.uploadFile}
                onShowDashboard={() => setActiveTab('tracking-kpi')}
              />
              <DataIngestionQuality
                canUpload={allowed('uploadFiles')}
                jobs={production.jobs}
                errorLogs={production.errorLogs}
                qualitySummary={production.qualitySummary}
                onUploadFile={production.uploadFile}
                onParseEmail={production.readEmail}
                lastIngestBanner={production.lastIngestBanner}
              />
            </div>
          )}

          {activeTab === 'ai-rca' && (
            <AiInsightsChatbot
              plants={PLANTS}
              lines={LINES}
              batches={production.batches}
              fgUnits={production.fgUnits}
              rootCauses={INITIAL_ROOT_CAUSES}
              alerts={production.alerts}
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
                  locations={tracking.locations}
                  targetChecks={tracking.targetChecks}
                  lateNowCount={tracking.kpis.lateNow}
                  canAcknowledge={allowed('acknowledgeAlerts')}
                  canClose={allowed('closeAlerts')}
                  onUpdateAlert={tracking.moveAlert}
                  onOpenProduct={handleOpenProduct}
                  onShowLateNow={() => handleShowProducts({ status: 'In Transit', lateOnly: true })}
                />
              }
              canAcknowledge={allowed('acknowledgeAlerts')}
              canClose={allowed('closeAlerts')}
              canManageSchedules={allowed('manageSchedules')}
              kpiSummary={production.kpiSummary}
              qualitySummary={production.qualitySummary}
              alerts={production.filteredAlerts}
              schedules={reports.schedules}
              onExportPdf={handleExportPdf}
              onExportExcel={handleExportExcel}
              onToggleSchedule={reports.toggle}
              onTriggerScheduleNow={reports.markAsRun}
              onUpdateAlertStatus={production.moveAlert}
            />
          )}

          {activeTab === 'architecture' && <SystemArchitectureRoi />}
        </main>
      </div>
    </div>
  );
};
