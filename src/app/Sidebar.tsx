import React from 'react';
import {
  Activity,
  Bot,
  Database,
  FileSpreadsheet,
  GitBranch,
  Factory,
  Layers,
  PackageSearch,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { UserRole } from '../users/domain/users';
import { type NavTab, canOpenTab } from './navigation';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  role: UserRole;
  openAlertsCount: number;
  qualityIssuesCount: number;
}

interface NavItem {
  id: NavTab;
  label: string;
  sublabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Product Tracking',
    items: [
      {
        id: 'tracking-kpi',
        label: 'KPI Dashboard',
        sublabel: 'Delivery & Condition',
        icon: Activity,
      },
      {
        id: 'products',
        label: 'Product Tracking',
        sublabel: 'Search, History & Updates',
        icon: PackageSearch,
      },
    ],
  },
  {
    title: 'Data & Reports',
    items: [
      {
        id: 'ingestion',
        label: 'Upload & Data Quality',
        sublabel: 'CSV/Excel, Email & Logs',
        icon: Database,
      },
      {
        id: 'reports',
        label: 'Reports & Alerts',
        sublabel: 'PDF/Excel & Alerts',
        icon: FileSpreadsheet,
      },
    ],
  },
  {
    title: 'Factory Production',
    items: [
      {
        id: 'dashboard',
        label: 'Production KPIs',
        sublabel: 'Yield, Defects & Blocked FG',
        icon: Factory,
      },
      {
        id: 'drilldown',
        label: 'Drill-Down Explorer',
        sublabel: 'Plant → Line → Batch → FG ID',
        icon: GitBranch,
      },
      {
        id: 'ai-rca',
        label: 'AI Insights & Chatbot',
        sublabel: 'Forecasts, RCA & What-If',
        icon: Bot,
      },
    ],
  },
  {
    title: 'System',
    items: [
      {
        id: 'users',
        label: 'Users & Locations',
        sublabel: 'Roles, Plants & Destinations',
        icon: Users,
      },
      {
        id: 'architecture',
        label: 'System & ROI/ROV',
        sublabel: 'SoS Design & FYP Matrix',
        icon: Layers,
      },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  role,
  openAlertsCount,
  qualityIssuesCount,
}) => {
  return (
    <aside className="w-68 shrink-0 bg-[#4A0E17] text-white flex flex-col justify-between min-h-screen border-r border-[#33080F]">
      <div>
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <img
  src="/sandisk-logo.png"
  alt="SanDisk Logo"
  className="w-9 h-9 rounded-lg object-contain bg-white p-1 shadow-sm"
/>
            <div>
              <div className="text-sm font-bold tracking-wide uppercase text-white">
                SanDisk <span className="text-rose-300 font-semibold">KPI</span>
              </div>
              <div className="text-[11px] text-rose-200/80">
                Centralized KPI Hub
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] bg-black/25 rounded-md px-2.5 py-1.5 border border-white/10">
            <span className="text-rose-100/90">Role View:</span>
            <span className="font-semibold text-white">{role}</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 text-[10px] font-semibold text-rose-200/70">{group.title}</div>
              {group.items.filter((item) => canOpenTab(role, item.id)).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const badgeCount =
                  item.id === 'reports'
                    ? openAlertsCount
                    : item.id === 'ingestion'
                    ? qualityIssuesCount
                    : 0;

                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-[#4A0E17] shadow-sm'
                        : 'text-rose-100/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4.5 h-4.5 shrink-0 ${
                          active ? 'text-[#E1251B]' : 'text-rose-200/80'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{item.label}</div>
                        <div
                          className={`text-[10px] truncate ${
                            active ? 'text-slate-500' : 'text-rose-200/65'
                          }`}
                        >
                          {item.sublabel}
                        </div>
                      </div>
                    </div>
                    {badgeCount > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                          active
                            ? 'bg-[#E1251B] text-white'
                            : 'bg-rose-500/90 text-white'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* System of Systems Footer */}
      <div className="p-4 border-t border-white/10 space-y-2.5">
        <div className="bg-black/25 rounded-lg p-3 border border-white/10">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-200">
            <span className="w-2 h-2 rounded-full bg-amber-300" />
            Prototype with sample data
          </div>
          <div className="mt-1.5 text-[10px] text-rose-100/75 leading-relaxed">
            Web (Zulfaqa) is ready. AI (Danial) and Mobile (Samini) are not linked yet.
          </div>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-rose-200/70 px-1">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-300" />
          <span>SWE4949A · UPM Sem 2 2025/2026</span>
        </div>
      </div>
    </aside>
  );
};
