import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Mail,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { downloadCsv } from '../../shared/download';
import type { DataQualitySummary } from '../domain/dataQuality';
import type { DataErrorLog, IngestionJob } from '../domain/types';
import { SAMPLE_CSV_CONTENT } from '../sampleData';
import { SIMULATED_EMAIL_PRESETS } from '../sampleData';

interface DataIngestionQualityProps {
  canUpload: boolean;
  jobs: IngestionJob[];
  errorLogs: DataErrorLog[];
  qualitySummary: DataQualitySummary;
  onUploadFile: (file: File) => Promise<void>;
  onParseEmail: (emailBody: string, label: string) => void;
  lastIngestBanner: string | null;
}

export const DataIngestionQuality: React.FC<DataIngestionQualityProps> = ({
  canUpload,
  jobs,
  errorLogs,
  qualitySummary,
  onUploadFile,
  onParseEmail,
  lastIngestBanner,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState(SIMULATED_EMAIL_PRESETS[0].id);
  const [emailText, setEmailText] = useState(SIMULATED_EMAIL_PRESETS[0].body);
  const [isDragging, setIsDragging] = useState(false);

  const handlePresetChange = (id: string) => {
    setSelectedPresetId(id);
    const found = SIMULATED_EMAIL_PRESETS.find((p) => p.id === id);
    if (found) setEmailText(found.body);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await onUploadFile(files[0]);
  };

  return (
    <div className="space-y-5">
      {lastIngestBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs flex items-center gap-2.5 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{lastIngestBanner}</span>
        </div>
      )}

      {/* SO4 Data Quality KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            SO4 Quality Score
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-slate-900">
            {qualitySummary.qualityScorePct}%
          </div>
          <div className="mt-1 text-[11px] text-emerald-700 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Proactive validation active
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Missing Data %
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-amber-600">
            {qualitySummary.avgMissingPct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Threshold ≤ 1.50% across sources
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Data Freshness SLA
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-slate-900">
            {qualitySummary.latestFreshnessMinutes} min
          </div>
          <div className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            Last ERP/MES ingest within SLA
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Rows Validated
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-slate-900">
            {qualitySummary.totalRowsAccepted.toLocaleString()}
            <span className="text-sm text-slate-400 font-normal">
              {' '}
              / {qualitySummary.totalRowsProcessed.toLocaleString()}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {qualitySummary.errorCount} rejected · {qualitySummary.warningCount} warnings
          </div>
        </div>
      </div>

      {/* Ingestion Sources: CSV/Excel + Simulated Email Parser */}
      {canUpload && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* CSV / Excel Upload */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#E1251B]" />
                    CSV / Excel Production Upload
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ingest ERP/SAP or MES exports directly into live dashboard state
                  </p>
                </div>
                <button
                  onClick={() => downloadCsv(SAMPLE_CSV_CONTENT, 'sandisk_kpi_sample_template.csv')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Sample CSV
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  await handleFiles(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-[#E1251B] bg-rose-50/60'
                    : 'border-slate-300 hover:border-[#4A0E17] bg-slate-50/70'
                }`}
              >
                <Upload className="w-8 h-8 mx-auto text-[#4A0E17] mb-2" />
                <div className="text-xs font-bold text-slate-800">
                  Drop `.csv` or `.xlsx` file here, or click to browse
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Required columns: `batch_id`, `plant_id`, `line_id`, `total_units`, `passed_units`, `defect_units`, `fg_blocked_count`
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => handleFiles(e.target.files)}
                  className="hidden"
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
              <span>Schema checks: range bounds, plant codes, null operator alerts</span>
              <span className="font-semibold text-[#4A0E17]">SheetJS Engine</span>
            </div>
          </div>

          {/* Simulated Email Parser */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#E1251B]" />
                    Simulated Email-Based Parser
                  </h2>
                  <p className="text-xs text-slate-500">
                    Extract structured KPIs from fragmented MES/SAP shift emails
                  </p>
                </div>
                <select
                  value={selectedPresetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 font-medium text-slate-700"
                >
                  {SIMULATED_EMAIL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                value={emailText}
                onChange={(e) => setEmailText(e.target.value)}
                rows={6}
                className="w-full text-xs font-mono-num bg-slate-900 text-slate-100 rounded-lg p-3 border border-slate-700 focus:outline-none focus:border-[#E1251B]"
              />
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                Auto-flags missing fields in SO4 error logs
              </span>
              <button
                onClick={() => {
                  const preset = SIMULATED_EMAIL_PRESETS.find((p) => p.id === selectedPresetId);
                  onParseEmail(emailText, preset ? `${preset.id}_parsed.eml` : 'Custom_Shift.eml');
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
              >
                Parse & Ingest Email
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ingestion History + SO4 Error Logs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Ingestion History */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Recent Ingestion Jobs ({jobs.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left font-semibold py-2.5 px-4">Job / Source</th>
                  <th className="text-left font-semibold py-2.5 px-4">File / Feed</th>
                  <th className="text-right font-semibold py-2.5 px-4">Accepted</th>
                  <th className="text-right font-semibold py-2.5 px-4">Missing %</th>
                  <th className="text-left font-semibold py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4">
                      <div className="font-bold font-mono-num text-slate-900">{job.id}</div>
                      <div className="text-[10px] text-slate-500">{job.sourceType}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-800 truncate max-w-44">
                        {job.fileName}
                      </div>
                      <div className="text-[10px] text-slate-400">{job.timestamp}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">
                      {job.rowsAccepted}/{job.rowsProcessed}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">
                      {job.missingDataPct}%
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          job.status === 'VALIDATED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : job.status === 'WARNING'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SO4 Error Logs */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              SO4 Ingestion Validation & Error Logs ({errorLogs.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {errorLogs.map((log) => (
              <div key={log.id} className="p-3.5 text-xs hover:bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {log.severity === 'ERROR' ? (
                      <XCircle className="w-4 h-4 text-[#E1251B] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                    )}
                    <span className="font-bold text-slate-800">
                      {log.jobId} · Row {log.rowNumber} ({log.field})
                    </span>
                  </div>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    {log.timestamp}
                  </span>
                </div>
                <p className="mt-1 text-slate-700 pl-6">{log.message}</p>
                <div className="mt-1.5 ml-6 text-[10px] font-mono-num bg-slate-100 text-slate-600 px-2 py-1 rounded truncate">
                  {log.rawSnippet}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
