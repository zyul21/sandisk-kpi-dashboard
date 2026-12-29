import React from 'react';
import {
  Check,
  Cpu,
  Database,
  Layers,
  Minus,
  Server,
  Smartphone,
  TrendingUp,
  X,
} from 'lucide-react';

const COMPARISON_ROWS = [
  { feature: 'Real-time machine telemetry', powerBi: 'X', sandmerit: 'X', tanand: '/', proposed: '/' },
  { feature: 'AI yield drop prediction', powerBi: 'X', sandmerit: 'X', tanand: 'X', proposed: '/' },
  { feature: 'NLP chatbot for RCA queries', powerBi: '-', sandmerit: 'X', tanand: 'X', proposed: '/' },
  { feature: 'Multi-level drill-down (Plant → FG ID)', powerBi: '-', sandmerit: 'X', tanand: 'X', proposed: '/' },
  { feature: 'Automated PDF/Excel reporting', powerBi: '-', sandmerit: '-', tanand: 'X', proposed: '/' },
  { feature: 'Data quality monitoring panel (SO4)', powerBi: 'X', sandmerit: 'X', tanand: 'X', proposed: '/' },
  { feature: 'Semiconductor-specific KPI logic', powerBi: 'X', sandmerit: 'X', tanand: '-', proposed: '/' },
  { feature: 'IT/OT convergence support (SoS)', powerBi: 'X', sandmerit: 'X', tanand: '-', proposed: '/' },
];

const ROI_ROWS = [
  {
    kpi: 'Time to generate weekly report',
    before: '3–4 hours manual',
    after: '5 minutes automated',
    improvement: '95% reduction',
  },
  {
    kpi: 'KPI data refresh rate',
    before: 'Daily / manual',
    after: 'Real-time',
    improvement: 'Immediate visibility',
  },
  {
    kpi: 'Human data entry errors',
    before: 'Present (43.4% manual recording)',
    after: 'Minimized via automated ingestion',
    improvement: '50% error reduction',
  },
  {
    kpi: 'Time to drill down to root cause',
    before: 'Hours (manual investigation)',
    after: 'Minutes (drill-down + AI chatbot)',
    improvement: '80% faster RCA',
  },
  {
    kpi: 'Data quality issue detection',
    before: 'Reactive (found late)',
    after: 'Proactive (flagged instantly by SO4)',
    improvement: 'Real-time detection',
  },
];

const SPRINTS = [
  { id: 'Sprint 1', title: 'Requirements & Planning', desc: 'SanDisk case study, ERP/SCM review, Figma wireframes & API contracts' },
  { id: 'Sprint 2', title: 'Data Ingestion Module', desc: 'CSV/Excel schema, simulated email parser, SO4 missing-data checks' },
  { id: 'Sprint 3', title: 'KPI Dashboard & Visualization', desc: 'Yield %, Defect Rate, FG Blocked cards, line/bar/heatmap charts' },
  { id: 'Sprint 4', title: 'Drill-Down Analytics', desc: '4-level Plant → Line → Batch → FG ID hierarchy & filters' },
  { id: 'Sprint 5', title: 'Reporting & Data Quality', desc: 'Scheduled PDF/Excel templates, SO4 error logs & live validation' },
  { id: 'Sprint 6', title: 'Integration, Testing & Finalisation', desc: 'Shared REST APIs with AI & Mobile, usability & FYP prep' },
];

function renderSymbol(sym: string, highlight = false) {
  if (sym === '/') {
    return (
      <span
        className={`inline-flex items-center justify-center w-6 h-6 rounded-full ${
          highlight ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700'
        }`}
      >
        <Check className="w-3.5 h-3.5" />
      </span>
    );
  }
  if (sym === 'X') {
    return (
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-50 text-red-600">
        <X className="w-3.5 h-3.5" />
      </span>
    );
  }
  return (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
      <Minus className="w-3.5 h-3.5" />
    </span>
  );
}

export const SystemArchitectureRoi: React.FC = () => {
  return (
    <div className="space-y-5">
      {/* System of Systems (SoS) Architecture Strip (Slide 12 & 16) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#E1251B]" />
              System of Systems (SoS) · IT/OT Convergence Architecture
            </h2>
            <p className="text-xs text-slate-500">
              SWE4949A Bachelor Project · Semester 2 2025–2026 · UPM (Muhammad Zulfaqa Bin Ahmad Nizam · 224307)
            </p>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#4A0E17] text-white self-start">
            Planned: Shared REST API + Database
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 p-4 bg-slate-50">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Database className="w-4 h-4 text-[#4A0E17]" />
              ERP / SCM / MES Layer
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
              SAP-MY01/02/03, Camstar &amp; eMES CSV/Excel exports + shift emails normalized via SO4 validation.
            </p>
          </div>

          <div className="rounded-xl border border-[#4A0E17]/30 p-4 bg-rose-50/40">
            <div className="flex items-center gap-2 text-xs font-bold text-[#4A0E17]">
              <Server className="w-4 h-4 text-[#E1251B]" />
              Web Dashboard (Zulfaqa)
            </div>
            <p className="mt-1.5 text-[11px] text-slate-700 leading-relaxed">
              Product tracking KPIs, movement history, alerts and PDF/Excel reports, plus production drill-down &amp; SO4 data quality.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 bg-slate-50">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Cpu className="w-4 h-4 text-[#E1251B]" />
              AI Engine (Danial) · Planned
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
              Detects product condition and sends it to the dashboard. Also yield forecasts (t+1), MPC &amp; NLP RCA with Python FastAPI.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 bg-slate-50">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Smartphone className="w-4 h-4 text-emerald-700" />
              Mobile App (Samini) · Planned
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
              Lets engineers update product status and condition by phone during inspection, and shows alerts.
            </p>
          </div>
        </div>
      </div>

      {/* Feature Comparison Matrix (Slide 18-19) & Quantitative ROI (Slide 31) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Comparison Matrix */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Existing Tool Benchmark &amp; Feature Comparison Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Proposed SanDisk KPI Hub vs Power BI, Sandmerit, and Tanand/OEE Monitors
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="text-left font-semibold py-2.5 px-4">Feature</th>
                  <th className="text-center font-semibold py-2.5 px-2">Power BI</th>
                  <th className="text-center font-semibold py-2.5 px-2">Sandmerit</th>
                  <th className="text-center font-semibold py-2.5 px-2">Tanand/OEE</th>
                  <th className="text-center font-bold py-2.5 px-3 text-[#4A0E17] bg-rose-50/70">
                    Proposed
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-medium text-slate-800">{row.feature}</td>
                    <td className="py-2 px-2 text-center">{renderSymbol(row.powerBi)}</td>
                    <td className="py-2 px-2 text-center">{renderSymbol(row.sandmerit)}</td>
                    <td className="py-2 px-2 text-center">{renderSymbol(row.tanand)}</td>
                    <td className="py-2 px-3 text-center bg-rose-50/40">
                      {renderSymbol(row.proposed, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quantitative ROI & Qualitative ROV (Slide 31-32) */}
        <div className="xl:col-span-6 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#E1251B]" />
                  ROI (Quantitative Gains)
                </h3>
                <p className="text-xs text-slate-500">
                  Measured against manual Malaysia semiconductor baseline (43.4% manual logs)
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-semibold py-2.5 px-4">Metric</th>
                    <th className="text-left font-semibold py-2.5 px-3">Baseline</th>
                    <th className="text-left font-semibold py-2.5 px-3">Projected</th>
                    <th className="text-right font-semibold py-2.5 px-4">Gain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ROI_ROWS.map((r) => (
                    <tr key={r.kpi} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-slate-800">{r.kpi}</td>
                      <td className="py-2.5 px-3 text-slate-500">{r.before}</td>
                      <td className="py-2.5 px-3 text-slate-700">{r.after}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                        {r.improvement}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#4A0E17] mb-2">
              ROV (Qualitative Value Highlights)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-slate-700">
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                <strong className="text-slate-900">Single Source of Truth:</strong> Eliminates ERP/MES/SCADA discrepancies.
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                <strong className="text-slate-900">Role-Based Accessibility:</strong> Tailored views without cognitive overload.
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                <strong className="text-slate-900">Operational Transparency:</strong> Plant → FG ID visibility in 3–4 clicks.
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                <strong className="text-slate-900">Proactive Data Governance:</strong> SO4 flags missing/stale data early.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Agile 6-Sprint Roadmap (Slide 23-29) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          Agile Development Roadmap (4 Phases · 6 Sprints · Jul–Nov 2026)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SPRINTS.map((sp) => (
            <div
              key={sp.id}
              className="rounded-lg border border-slate-200 p-3.5 bg-slate-50/70 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#4A0E17] uppercase tracking-wider">
                    {sp.id}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Prototype Ready
                  </span>
                </div>
                <div className="mt-1 text-xs font-bold text-slate-900">{sp.title}</div>
                <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{sp.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
