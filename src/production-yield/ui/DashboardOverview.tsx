import React, { useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  Flame,
  PackageX,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { Plant } from '../../shared/plants';
import type { UserRole } from '../../users/domain/users';
import type { DataQualitySummary } from '../domain/dataQuality';
import {
  buildLineShiftHeatmap,
  computeKpiSummary,
  getBlockedRag,
  getDefectRag,
  getYieldRag,
} from '../domain/kpis';
import type { ProductionBatch, ProductionLine, ThresholdAlert, TrendPoint } from '../domain/types';
import { ragBadgeClasses, ragLabel } from './rag';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
  Legend
);

interface DashboardOverviewProps {
  role: UserRole;
  canAcknowledge: boolean;
  plants: Plant[];
  lines: ProductionLine[];
  batches: ProductionBatch[];
  trendPoints: TrendPoint[];
  alerts: ThresholdAlert[];
  qualitySummary: DataQualitySummary;
  onDrillToLine: (plantId: string, lineId: string) => void;
  onNavigateTab: (page: 'ai-rca' | 'drilldown' | 'ingestion' | 'reports') => void;
  onAcknowledgeAlert: (alertId: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  role,
  canAcknowledge,
  plants,
  lines,
  batches,
  trendPoints,
  alerts,
  qualitySummary,
  onDrillToLine,
  onNavigateTab,
  onAcknowledgeAlert,
}) => {
  const [trendMetric, setTrendMetric] = useState<'yield' | 'defect'>('yield');

  const kpi = useMemo(() => computeKpiSummary(batches), [batches]);
  const yieldRag = getYieldRag(kpi.yieldPct);
  const defectRag = getDefectRag(kpi.defectRate);
  const blockedRag = getBlockedRag(kpi.fgBlockedCount, kpi.batchCount);

  const heatmapCells = useMemo(
    () => buildLineShiftHeatmap(lines, batches),
    [lines, batches]
  );

  // Line chart config (Yield % or Defect Rate with AI t+1..t+3 Forecast)
  const lineChartData = useMemo(() => {
    const labels = trendPoints.map((t) => t.label);
    if (trendMetric === 'yield') {
      return {
        labels,
        datasets: [
          {
            label: 'Actual Yield %',
            data: trendPoints.map((t) => t.actualYield),
            borderColor: '#4A0E17',
            backgroundColor: 'rgba(74, 14, 23, 0.08)',
            borderWidth: 2.5,
            pointRadius: 3.5,
            tension: 0.3,
          },
          {
            label: 'AI Forecast (t+1..t+3)',
            data: trendPoints.map((t) => t.predictedYield),
            borderColor: '#E1251B',
            borderDash: [6, 4],
            borderWidth: 2.5,
            pointRadius: 4,
            tension: 0.3,
          },
          {
            label: 'Confidence Upper',
            data: trendPoints.map((t) => t.upperBound),
            borderColor: 'transparent',
            backgroundColor: 'rgba(225, 37, 27, 0.10)',
            pointRadius: 0,
            fill: '+1',
            tension: 0.3,
          },
          {
            label: 'Confidence Lower',
            data: trendPoints.map((t) => t.lowerBound),
            borderColor: 'transparent',
            pointRadius: 0,
            fill: false,
            tension: 0.3,
          },
        ],
      };
    }

    return {
      labels,
      datasets: [
        {
          label: 'Actual Defect Rate %',
          data: trendPoints.map((t) => t.defectRate),
          borderColor: '#0F172A',
          backgroundColor: 'rgba(15, 23, 42, 0.06)',
          borderWidth: 2.5,
          pointRadius: 3.5,
          tension: 0.3,
        },
        {
          label: 'AI Forecast Defect %',
          data: trendPoints.map((t) => t.predictedDefectRate),
          borderColor: '#E1251B',
          borderDash: [6, 4],
          borderWidth: 2.5,
          pointRadius: 4,
          tension: 0.3,
        },
      ],
    };
  }, [trendPoints, trendMetric]);

  const lineChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top' as const,
          labels: {
            boxWidth: 12,
            font: { size: 11 },
            filter: (item: { text: string }) =>
              !item.text.includes('Confidence'),
          },
        },
      },
      scales: {
        y: {
          grid: { color: '#f1f5f9' },
          ticks: {
            font: { size: 11 },
            callback: (val: string | number) => `${val}%`,
          },
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 10 } },
        },
      },
    }),
    []
  );

  // Bar Chart: FG Blocked & Yield by Production Line
  const lineMetrics = useMemo(() => {
    return lines.map((line) => {
      const s = computeKpiSummary(batches.filter((b) => b.lineId === line.id));
      return {
        line,
        summary: s,
      };
    });
  }, [lines, batches]);

  const barChartData = useMemo(
    () => ({
      labels: lineMetrics.map((m) => `${m.line.plantId.replace('PLT-', '')} · ${m.line.id.slice(-2)}`),
      datasets: [
        {
          label: 'FG Blocked Count',
          data: lineMetrics.map((m) => m.summary.fgBlockedCount),
          backgroundColor: lineMetrics.map((m) =>
            m.summary.fgBlockedCount > 45
              ? '#E1251B'
              : m.summary.fgBlockedCount > 25
              ? '#D97706'
              : '#4A0E17'
          ),
          borderRadius: 6,
        },
      ],
    }),
    [lineMetrics]
  );

  const barChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      onClick: (_event: unknown, elements: { index: number }[]) => {
        if (elements.length > 0) {
          const item = lineMetrics[elements[0].index];
          if (item) {
            onDrillToLine(item.line.plantId, item.line.id);
          }
        }
      },
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          grid: { color: '#f1f5f9' },
          ticks: { font: { size: 11 } },
        },
        x: {
          grid: { display: false },
          ticks: { font: { size: 10 } },
        },
      },
    }),
    [lineMetrics, onDrillToLine]
  );

  const shifts = ['Shift A', 'Shift B', 'Shift C'] as const;

  const getHeatColor = (defectRate: number | null) => {
    if (defectRate === null) return 'bg-slate-100 text-slate-400';
    if (defectRate >= 4.0) return 'bg-red-600 text-white font-semibold';
    if (defectRate >= 3.0) return 'bg-amber-500 text-white font-semibold';
    if (defectRate >= 2.2) return 'bg-amber-100 text-amber-900 font-medium';
    return 'bg-emerald-100 text-emerald-900 font-medium';
  };

  return (
    <div className="space-y-5">
      {/* Role Context Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2.5 text-xs text-slate-600">
          <span className="px-2 py-0.5 rounded-md bg-[#4A0E17] text-white font-semibold">
            {role}
          </span>
          {role === 'Engineer' && (
            <span>
              Operational focus: RAG line monitoring, defect heatmaps, and 1-click drill-down to blocked FG IDs.
            </span>
          )}
          {role === 'Manager' && (
            <span>
              Tactical & Strategic focus: Multi-plant Yield % vs target, Digital Twin (t+1) forecasts, and automated PDF/Excel exports.
            </span>
          )}
          {role === 'System Admin' && (
            <span>
              System focus: data upload health ({qualitySummary.totalRowsAccepted}/{qualitySummary.totalRowsProcessed} rows accepted), users and locations.
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigateTab('ai-rca')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A0E17] hover:text-[#E1251B] cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5" />
            Ask AI Chatbot
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Tier 1: Operational RAG KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Yield % */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Overall Yield %
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${ragBadgeClasses(
                yieldRag
              )}`}
            >
              {ragLabel(yieldRag)}
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-bold font-mono-num text-slate-900">
              {kpi.yieldPct}%
            </div>
            <div className="flex items-center gap-1 text-xs font-medium text-amber-600">
              <TrendingDown className="w-3.5 h-3.5" />
              -0.6% vs target 96.0%
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>{kpi.passedUnits.toLocaleString()} passed / {kpi.totalUnits.toLocaleString()}</span>
            <span className="font-mono-num">OEE {kpi.avgOeePct}%</span>
          </div>
        </div>

        {/* Defect Rate */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Defect Rate
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${ragBadgeClasses(
                defectRag
              )}`}
            >
              {ragLabel(defectRag)}
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-bold font-mono-num text-slate-900">
              {kpi.defectRate}%
            </div>
            <div className="flex items-center gap-1 text-xs font-medium text-red-600">
              <TrendingUp className="w-3.5 h-3.5" />
              Hotspot: Line 3 (5.55%)
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>{kpi.defectUnits.toLocaleString()} defective units</span>
            <button
              onClick={() => onDrillToLine('PLT-BK', 'LN-BK-03')}
              className="text-[#E1251B] font-semibold hover:underline cursor-pointer"
            >
              Inspect Line 3 →
            </button>
          </div>
        </div>

        {/* FG Blocked Count */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              FG Blocked Count
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${ragBadgeClasses(
                blockedRag
              )}`}
            >
              {ragLabel(blockedRag)}
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-bold font-mono-num text-slate-900">
              {kpi.fgBlockedCount}
            </div>
            <div className="flex items-center gap-1 text-xs font-medium text-slate-600">
              <PackageX className="w-3.5 h-3.5 text-[#E1251B]" />
              Across {kpi.batchCount} batches
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>AI Risk Score: {kpi.avgRiskScore}/100</span>
            <button
              onClick={() => onNavigateTab('drilldown')}
              className="text-[#4A0E17] font-semibold hover:underline cursor-pointer"
            >
              Drill Down FG IDs →
            </button>
          </div>
        </div>

        {/* SO4 Data Quality Panel Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Data Quality (SO4)
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
              {qualitySummary.latestFreshnessMinutes <= 15 ? 'Fresh SLA' : 'Synced'}
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-3xl font-bold font-mono-num text-slate-900">
              {qualitySummary.qualityScorePct}%
            </div>
            <div className="flex items-center gap-1 text-xs font-medium text-slate-600">
              <Database className="w-3.5 h-3.5 text-[#4A0E17]" />
              {qualitySummary.avgMissingPct}% missing
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {qualitySummary.errorCount} errors · {qualitySummary.warningCount} warns
            </span>
            <button
              onClick={() => onNavigateTab('ingestion')}
              className="text-[#4A0E17] font-semibold hover:underline cursor-pointer"
            >
              View Logs →
            </button>
          </div>
        </div>
      </div>

      {/* Tier 2 & 3: Tactical & Strategic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Line Chart: Trend + AI Predictive Forecast */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#E1251B]" />
                Strategic Trend & Digital Twin (t+1..t+3) Forecast
              </h2>
              <p className="text-xs text-slate-500">
                Historical telemetry merged with regression & time-series prediction horizon
              </p>
            </div>
            <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 self-start">
              <button
                onClick={() => setTrendMetric('yield')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  trendMetric === 'yield'
                    ? 'bg-[#4A0E17] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Yield %
              </button>
              <button
                onClick={() => setTrendMetric('defect')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  trendMetric === 'defect'
                    ? 'bg-[#4A0E17] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Defect Rate %
              </button>
            </div>
          </div>
          <div className="h-64">
            <Line data={lineChartData} options={lineChartOptions} />
          </div>
        </div>

        {/* Bar Chart: FG Blocked by Line (Click to drill down) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                FG Blocked Count by Line
              </h2>
              <p className="text-xs text-slate-500">
                Click any bar to drill down into batches & FG IDs
              </p>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-rose-50 text-[#4A0E17] border border-rose-200">
              Interactive
            </span>
          </div>
          <div className="h-64">
            <Bar data={barChartData} options={barChartOptions} />
          </div>
        </div>
      </div>

      {/* Heatmap + Threshold Breach Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Line x Shift Defect Heatmap */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#E1251B]" />
                Production Line × Shift Defect Heatmap
              </h2>
              <p className="text-xs text-slate-500">
                Click any cell to inspect batches and blocked FG units for that line
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[10px] text-slate-500">
              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">&lt;2.2%</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">2.2–3.0%</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white">3.0–4.0%</span>
              <span className="px-1.5 py-0.5 rounded bg-red-600 text-white">&ge;4.0%</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-1.5">
              <thead>
                <tr className="text-slate-500 text-[11px]">
                  <th className="text-left font-semibold py-1 px-2">Plant / Line</th>
                  {shifts.map((sh) => (
                    <th key={sh} className="text-center font-semibold py-1 px-2">
                      {sh}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const plant = plants.find((p) => p.id === line.plantId);
                  return (
                    <tr key={line.id}>
                      <td className="py-1 px-2 font-medium text-slate-700 whitespace-nowrap">
                        <span className="text-[10px] font-bold text-slate-400 mr-1.5">
                          {plant?.id.replace('PLT-', '')}
                        </span>
                        {line.name}
                      </td>
                      {shifts.map((shift) => {
                        const cell = heatmapCells.find(
                          (c) => c.lineId === line.id && c.shift === shift
                        );
                        const val = cell?.defectRate ?? null;
                        return (
                          <td key={shift} className="p-0">
                            <button
                              onClick={() => onDrillToLine(line.plantId, line.id)}
                              className={`w-full py-2 px-2 rounded-lg text-center transition-transform hover:scale-[1.02] cursor-pointer ${getHeatColor(
                                val
                              )}`}
                            >
                              {val !== null ? (
                                <span className="font-mono-num">
                                  {val}%{' '}
                                  <span className="opacity-75 text-[10px]">
                                    ({cell?.fgBlocked} FG)
                                  </span>
                                </span>
                              ) : (
                                '—'
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Threshold Breach Alerts & AI Corrective Actions */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E1251B]" />
                Threshold Breaches & AI Actions
              </h2>
              <p className="text-xs text-slate-500">
                Sample alerts. The mobile app (Samini) is not linked yet
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('reports')}
              className="text-xs font-semibold text-[#4A0E17] hover:underline cursor-pointer"
            >
              Manage All
            </button>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-84 pr-1">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-3 rounded-lg border ${
                  alert.severity === 'CRITICAL'
                    ? 'bg-red-50/60 border-red-200'
                    : 'bg-amber-50/60 border-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        alert.severity === 'CRITICAL'
                          ? 'bg-[#E1251B] text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {alert.severity}
                    </span>
                    <span className="text-xs font-bold text-slate-800">
                      {alert.lineId} · {alert.metric}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-num font-semibold text-slate-700">
                    {alert.currentValue} (limit {alert.thresholdValue})
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-slate-700 leading-relaxed">
                  <strong className="text-[#4A0E17]">AI Fix:</strong> {alert.aiRecommendation}
                </p>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[10px] text-slate-500">
                    <span>Risk {alert.riskScore}/100</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onDrillToLine(alert.plantId, alert.lineId)}
                      className="text-[11px] font-semibold text-[#4A0E17] hover:underline cursor-pointer"
                    >
                      Drill Down
                    </button>
                    {alert.status === 'OPEN' && canAcknowledge ? (
                      <button
                        onClick={() => onAcknowledgeAlert(alert.id)}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                          alert.status === 'OPEN' ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {alert.status !== 'OPEN' && <CheckCircle2 className="w-3 h-3" />}
                        {alert.status}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
