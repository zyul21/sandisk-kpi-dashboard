import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Send,
  Smartphone,
} from 'lucide-react';
import type { DataQualitySummary } from '../../production-yield/domain/dataQuality';
import type { KpiSummary } from '../../production-yield/domain/kpis';
import type { ThresholdAlert } from '../../production-yield/domain/types';
import type { AlertStep } from '../../shared/alertSteps';
import type { ReportSchedule } from '../schedules';

interface AutomatedReportsAlertsProps {
  /** The product alerts panel, shown above the reports. */
  productAlerts: React.ReactNode;
  canAcknowledge: boolean;
  canClose: boolean;
  canManageSchedules: boolean;
  kpiSummary: KpiSummary;
  qualitySummary: DataQualitySummary;
  alerts: ThresholdAlert[];
  schedules: ReportSchedule[];
  onExportPdf: () => void;
  onExportExcel: () => void;
  onToggleSchedule: (scheduleId: string) => void;
  onTriggerScheduleNow: (scheduleId: string) => void;
  /** Returns the reason it was refused, or null when it was saved. */
  onUpdateAlertStatus: (alertId: string, next: AlertStep, note: string) => string | null;
}

export const AutomatedReportsAlerts: React.FC<AutomatedReportsAlertsProps> = ({
  productAlerts,
  canAcknowledge,
  canClose,
  canManageSchedules,
  kpiSummary,
  qualitySummary,
  alerts,
  schedules,
  onExportPdf,
  onExportExcel,
  onToggleSchedule,
  onTriggerScheduleNow,
  onUpdateAlertStatus,
}) => {
  const [auditNotes, setAuditNotes] = useState<Record<string, string>>({});
  const [refused, setRefused] = useState<{ alertId: string; problem: string } | null>(null);
  const [dispatchBanner, setDispatchBanner] = useState<string | null>(null);

  const handleAlertStep = (alertId: string, next: AlertStep, note: string) => {
    const problem = onUpdateAlertStatus(alertId, next, note);
    setRefused(problem ? { alertId, problem } : null);
  };

  const handleRunNow = (sch: ReportSchedule) => {
    onTriggerScheduleNow(sch.id);
    if (sch.format === 'PDF') onExportPdf();
    else onExportExcel();
    setDispatchBanner(
      `Downloaded "${sch.name}" (${sch.format}). It was not emailed, because email sending is not connected yet.`
    );
  };

  return (
    <div className="space-y-5">
      {dispatchBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs flex items-center gap-2.5 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{dispatchBanner}</span>
        </div>
      )}

      {productAlerts}

      {/* One-Click Export & Live Validation Bar (Slide 17 & 28) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              One-Click Automated PDF & Excel Report Generator
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Reports include all tracked products and the production numbers on screen: Yield{' '}
            <span className="font-mono-num font-semibold text-slate-800">
              {kpiSummary.yieldPct}%
            </span>
            , Defect Rate{' '}
            <span className="font-mono-num font-semibold text-slate-800">
              {kpiSummary.defectRate}%
            </span>
            , FG Blocked{' '}
            <span className="font-mono-num font-semibold text-slate-800">
              {kpiSummary.fgBlockedCount}
            </span>
            , SO4 Quality{' '}
            <span className="font-mono-num font-semibold text-slate-800">
              {qualitySummary.qualityScorePct}%
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#E1251B]" />
            Download PDF Summary
          </button>
          <button
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Excel Workbook
          </button>
        </div>
      </div>

      {/* Scheduled Report Pipelines (Sprint 5) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#E1251B]" />
            <h3 className="text-sm font-bold text-slate-900">
              Scheduled Daily / Weekly Report Automation
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Automatic sending is not connected yet. Use Run & Export Now
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {schedules.map((sch) => (
            <div
              key={sch.id}
              className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:bg-slate-50/70"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {sch.format === 'PDF' ? (
                    <FileText className="w-4 h-4 text-[#E1251B]" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  )}
                  <span className="text-xs font-bold text-slate-900">{sch.name}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {sch.frequency} · {sch.format}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Recipients: {sch.recipients}
                </div>
                <div className="text-[10px] font-mono-num text-slate-400">
                  Last run: {sch.lastGenerated} · Planned: {sch.nextRun}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sch.enabled}
                    disabled={!canManageSchedules}
                    onChange={() => onToggleSchedule(sch.id)}
                    className="accent-[#4A0E17] w-3.5 h-3.5 cursor-pointer"
                  />
                  Enabled
                </label>
                <button
                  onClick={() => handleRunNow(sch)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Run & Export Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Threshold Breach Alert Center + Audit Trail (Slide 8 & 10) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#E1251B]" />
            <h3 className="text-sm font-bold text-slate-900">
              Production Alerts & Audit Trail
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <Smartphone className="w-3.5 h-3.5" />
            Mobile app (Samini): not linked yet
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {alerts.map((alert) => (
            <div key={alert.id} className="p-4 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      alert.severity === 'CRITICAL'
                        ? 'bg-[#E1251B] text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {alert.plantId} / {alert.lineId}
                    {alert.batchId ? ` · ${alert.batchId}` : ''}
                  </span>
                  <span className="text-xs text-slate-600">
                    ({alert.metric}:{' '}
                    <strong className="font-mono-num text-slate-900">
                      {alert.currentValue}
                    </strong>{' '}
                    vs {alert.thresholdValue})
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-mono-num font-semibold text-slate-600">
                    AI Risk: {alert.riskScore}/100
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold border text-[10px] ${
                      alert.status === 'CLOSED'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : alert.status === 'ACKNOWLEDGED'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    {alert.status}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E1251B] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-[#4A0E17]">
                    AI Corrective Action Recommendation:{' '}
                  </span>
                  {alert.aiRecommendation}
                </div>
              </div>

              {alert.auditNote && (
                <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-1.5">
                  <strong>Audit Trail:</strong> {alert.auditNote}
                </div>
              )}

              {((canAcknowledge && alert.status === 'OPEN') ||
                (canClose && alert.status !== 'CLOSED')) && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={auditNotes[alert.id] ?? ''}
                    onChange={(e) =>
                      setAuditNotes((prev) => ({ ...prev, [alert.id]: e.target.value }))
                    }
                    placeholder="Log corrective action / maintenance ticket for audit trail..."
                    className="flex-1 text-xs px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#4A0E17]"
                  />
                  <div className="flex items-center gap-2">
                    {canAcknowledge && alert.status === 'OPEN' && (
                      <button
                        onClick={() =>
                          handleAlertStep(
                            alert.id,
                            'ACKNOWLEDGED',
                            auditNotes[alert.id] || 'Acknowledged via Web KPI Hub'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                    {canClose && (
                      <button
                        onClick={() =>
                          handleAlertStep(alert.id, 'CLOSED', auditNotes[alert.id] ?? '')
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Close alert
                      </button>
                    )}
                  </div>
                </div>
              )}
              {refused?.alertId === alert.id && !auditNotes[alert.id]?.trim() && (
                <p role="alert" className="text-xs text-red-700">
                  {refused.problem}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
