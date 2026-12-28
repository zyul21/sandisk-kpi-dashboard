import React from 'react';
import { Download, FileText, Filter, RefreshCw, ShieldCheck, UserCog } from 'lucide-react';
import type { NavTab, Plant, ShiftType, UserRole } from '../types/kpi';

interface TopBarProps {
  activeTab: NavTab;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  plants: Plant[];
  selectedPlantId: string;
  onChangePlant: (plantId: string) => void;
  selectedShift: ShiftType | 'ALL';
  onChangeShift: (shift: ShiftType | 'ALL') => void;
  onExportPdf: () => void;
  onExportExcel: () => void;
  lastSynced: string;
  onResetFilters: () => void;
}

const TAB_TITLES: Record<NavTab, { title: string; desc: string }> = {
  dashboard: {
    title: 'Centralized KPI Monitoring Dashboard',
    desc: 'Real-time Yield %, Defect Rate, FG Blocked Count & Digital Twin (t+1) Forecasts',
  },
  drilldown: {
    title: '4-Level Hierarchical Drill-Down Analytics',
    desc: 'Navigate seamlessly from Plant → Line → Batch → Individual FG ID records',
  },
  ingestion: {
    title: 'Data Ingestion & SO4 Data Quality Governance',
    desc: 'CSV/Excel upload, simulated ERP/MES email parser, missing-data % & error logs',
  },
  'ai-rca': {
    title: 'AI Predictive Insights, RCA & NLP Chatbot',
    desc: 'Regression forecasts, Decision Intelligence What-If simulator & ranked root causes',
  },
  reports: {
    title: 'Automated Reporting & Threshold Breach Center',
    desc: 'One-click PDF/Excel generation, scheduled dispatches & mobile-synced corrective alerts',
  },
  architecture: {
    title: 'System Architecture, Comparison Matrix & ROI/ROV',
    desc: 'System of Systems (SoS) REST API contracts, tool benchmark & projected impact',
  },
};

const ROLES: UserRole[] = ['Engineer', 'Manager', 'Integrator'];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  role,
  onChangeRole,
  plants,
  selectedPlantId,
  onChangePlant,
  selectedShift,
  onChangeShift,
  onExportPdf,
  onExportExcel,
  lastSynced,
  onResetFilters,
}) => {
  const meta = TAB_TITLES[activeTab];

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-3.5 sticky top-0 z-20">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              {meta.title}
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3 h-3" />
              Live · {lastSynced}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{meta.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Global Plant & Shift Filters */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Filter by Plant"
              value={selectedPlantId}
              onChange={(e) => onChangePlant(e.target.value)}
              className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Plants (3)</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <span className="text-slate-300">|</span>
            <select
              aria-label="Filter by Shift"
              value={selectedShift}
              onChange={(e) => onChangeShift(e.target.value as ShiftType | 'ALL')}
              className="text-xs font-medium text-slate-700 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Shifts</option>
              <option value="Shift A">Shift A</option>
              <option value="Shift B">Shift B</option>
              <option value="Shift C">Shift C</option>
            </select>
            {(selectedPlantId !== 'ALL' || selectedShift !== 'ALL') && (
              <button
                onClick={onResetFilters}
                title="Reset filters"
                className="ml-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Role Switcher */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <UserCog className="w-3.5 h-3.5 text-slate-500 mx-1.5" />
            {ROLES.map((r) => (
              <button
                key={r}
                onClick={() => onChangeRole(r)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  role === r
                    ? 'bg-[#4A0E17] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {/* One-Click Exports (Slide 17 HCI & Usability) */}
          <button
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#E1251B]" />
            PDF
          </button>
          <button
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>
    </header>
  );
};