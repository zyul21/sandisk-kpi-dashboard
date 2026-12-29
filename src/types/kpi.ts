export type UserRole = 'System Admin' | 'Manager' | 'Engineer';

export type NavTab =
  | 'tracking-kpi'
  | 'products'
  | 'dashboard'
  | 'drilldown'
  | 'ingestion'
  | 'ai-rca'
  | 'reports'
  | 'users'
  | 'architecture';

export type ShiftType = 'Shift A' | 'Shift B' | 'Shift C';

export type FGStatus = 'PASSED' | 'BLOCKED' | 'HOLD';

export type RagStatus = 'GREEN' | 'AMBER' | 'RED';

export interface FGUnit {
  fgId: string;
  batchId: string;
  lineId: string;
  plantId: string;
  productSku: string;
  status: FGStatus;
  defectCode: string | null;
  defectCategory: string | null;
  blockedReason: string | null;
  rootCauseTag: string | null;
  machineId: string;
  shift: ShiftType;
  timestamp: string;
}

export interface ProductionBatch {
  id: string;
  lineId: string;
  plantId: string;
  productFamily: string;
  shift: ShiftType;
  operator: string;
  startTime: string;
  totalUnits: number;
  passedUnits: number;
  defectUnits: number;
  fgBlockedCount: number;
  yieldPct: number;
  defectRate: number;
  oeePct: number;
  riskScore: number;
  calibrationStatus: 'Calibrated' | 'Drift Detected' | 'Maintenance Due';
}

export interface ProductionLine {
  id: string;
  plantId: string;
  name: string;
  processType: string;
  machineCount: number;
  targetYieldPct: number;
  maxDefectRatePct: number;
  maxFgBlocked: number;
}

export interface Plant {
  id: string;
  name: string;
  location: string;
  erpCode: string;
  mesSystem: string;
  shiftCount: number;
}

export interface TrendPoint {
  label: string;
  actualYield: number | null;
  predictedYield: number | null;
  lowerBound: number | null;
  upperBound: number | null;
  defectRate: number | null;
  predictedDefectRate: number | null;
  fgBlocked: number | null;
  isForecast?: boolean;
}

export interface IngestionJob {
  id: string;
  sourceType: 'CSV' | 'EXCEL' | 'EMAIL' | 'ERP_MES';
  fileName: string;
  timestamp: string;
  rowsProcessed: number;
  rowsAccepted: number;
  missingDataPct: number;
  freshnessMinutes: number;
  status: 'VALIDATED' | 'WARNING' | 'FAILED';
}

export interface DataErrorLog {
  id: string;
  jobId: string;
  rowNumber: number;
  field: string;
  severity: 'ERROR' | 'WARNING';
  message: string;
  rawSnippet: string;
  timestamp: string;
}

export interface ThresholdAlert {
  id: string;
  plantId: string;
  lineId: string;
  batchId?: string;
  metric: 'Yield %' | 'Defect Rate' | 'FG Blocked Count' | 'Data Quality';
  currentValue: string;
  thresholdValue: string;
  severity: 'CRITICAL' | 'WARNING';
  riskScore: number;
  timestamp: string;
  mobileSynced: boolean;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  aiRecommendation: string;
  auditNote?: string;
}

export interface RootCauseItem {
  id: string;
  rank: number;
  title: string;
  category: string;
  affectedLines: string[];
  confidencePct: number;
  fgBlockedImpact: number;
  yieldImpactPct: number;
  recommendedAction: string;
  modelSource: string;
}

export interface ReportSchedule {
  id: string;
  name: string;
  frequency: 'Daily' | 'Weekly';
  format: 'PDF' | 'Excel';
  recipients: string;
  nextRun: string;
  lastGenerated: string;
  validatedAgainstLive: boolean;
  enabled: boolean;
}

export interface DrillDownSelection {
  plantId: string | null;
  lineId: string | null;
  batchId: string | null;
  fgId: string | null;
}