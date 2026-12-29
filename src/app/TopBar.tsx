import React from 'react';
import { Database, Download, FileText, Filter, RefreshCw, UserCog } from 'lucide-react';
import type { ShiftType } from '../production-yield/domain/types';
import type { Plant } from '../shared/plants';
import type { AppUser } from '../users/domain/users';
import type { NavTab } from './navigation';

interface TopBarProps {
  activeTab: NavTab;
  users: AppUser[];
  currentUserId: string;
  onSwitchUser: (userId: string) => void;
  plants: Plant[];
  selectedPlantId: string;
  onChangePlant: (plantId: string) => void;
  selectedShift: ShiftType | 'ALL';
  onChangeShift: (shift: ShiftType | 'ALL') => void;
  onExportPdf: () => void;
  onExportExcel: () => void;
  /** Time of the last change in this session, or null when nothing has changed yet. */
  lastSynced: string | null;
  onResetFilters: () => void;
}

const TAB_TITLES: Record<NavTab, { title: string; desc: string }> = {
  'tracking-kpi': {
    title: 'KPI Dashboard',
    desc: 'Where products are, whether they are on time, and how many are damaged or missing',
  },
  products: {
    title: 'Product Tracking',
    desc: 'Find a product, see its dates and history, and update its status and condition',
  },
  users: {
    title: 'Users & Locations',
    desc: 'Manage user roles, plants and destinations',
  },
  dashboard: {
    title: 'Production KPIs',
    desc: 'Yield %, Defect Rate, FG Blocked Count & Digital Twin (t+1) Forecasts',
  },
  drilldown: {
    title: '4-Level Hierarchical Drill-Down Analytics',
    desc: 'Navigate seamlessly from Plant → Line → Batch → Individual FG ID records',
  },
  ingestion: {
    title: 'Upload & Data Quality',
    desc: 'Product and production uploads, simulated email parser, missing-data % & error logs',
  },
  'ai-rca': {
    title: 'AI Predictive Insights, RCA & NLP Chatbot',
    desc: 'Regression forecasts, Decision Intelligence What-If simulator & ranked root causes',
  },
  reports: {
    title: 'Reports & Alerts',
    desc: 'PDF and Excel reports, product alerts and production alerts',
  },
  architecture: {
    title: 'System Architecture, Comparison Matrix & ROI/ROV',
    desc: 'System of Systems (SoS) design, tool benchmark & projected impact',
  },
};

/** The plant and shift filters only change the production numbers on these pages. */
const TABS_WITH_PRODUCTION_FILTERS: NavTab[] = ['dashboard', 'reports'];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  users,
  currentUserId,
  onSwitchUser,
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
  const showFilters = TABS_WITH_PRODUCTION_FILTERS.includes(activeTab);

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-3.5 sticky top-0 z-20">
      <div
        className={`flex flex-col gap-3 ${
          showFilters ? '' : 'xl:flex-row xl:items-center xl:justify-between'
        }`}
      >
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              {meta.title}
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
              <Database className="w-3 h-3" />
              Sample data{lastSynced && ` · changed at ${lastSynced}`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{meta.desc}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Production filters */}
          {showFilters && (
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs text-slate-500">Production:</span>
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
          )}

          {/* Demo user switcher, until there is a login page */}
          <label className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-600">
            <UserCog className="w-3.5 h-3.5 text-slate-500" aria-hidden />
            Demo user:
            <select
              value={currentUserId}
              onChange={(e) => onSwitchUser(e.target.value)}
              className="font-semibold text-slate-900 bg-transparent cursor-pointer"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </label>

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
