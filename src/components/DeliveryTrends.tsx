import React, { useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import type { TrackedProduct, TrackingLocation } from '../types/tracking';
import { PERIODS, type Period } from '../utils/dates';
import {
  buildTrend,
  isPeriodUsable,
  suggestedPeriod,
  type TrendRow,
} from '../utils/deliveryTrend';
import { CONDITION_COLORS, LATE_COLOR, STATUS_COLORS } from './TrackingBadges';

type Measure = 'shipped' | 'delivered' | 'damaged' | 'missing' | 'late';

const MEASURES: Record<Measure, { label: string; color: string }> = {
  shipped: { label: 'Shipped', color: STATUS_COLORS['In Transit'] },
  delivered: { label: 'Delivered', color: STATUS_COLORS.Delivered },
  damaged: { label: 'Damaged', color: CONDITION_COLORS.Damaged },
  missing: { label: 'Missing', color: CONDITION_COLORS.Missing },
  late: { label: 'Late', color: LATE_COLOR },
};
const MOVEMENT: Measure[] = ['shipped', 'delivered'];
const PROBLEMS: Measure[] = ['damaged', 'missing', 'late'];

const PERIOD_TITLE: Record<Period, string> = { Day: 'Day', Week: 'Week starting', Month: 'Month' };

interface DeliveryTrendsProps {
  products: TrackedProduct[];
  locations: TrackingLocation[];
  today: string;
}

export const DeliveryTrends: React.FC<DeliveryTrendsProps> = ({ products, locations, today }) => {
  const [chosen, setChosen] = useState<Period | null>(null);
  const [showTable, setShowTable] = useState(false);

  const period =
    chosen && isPeriodUsable(products, chosen) ? chosen : suggestedPeriod(products);
  const rows = useMemo(
    () => buildTrend(products, locations, today, period),
    [products, locations, today, period]
  );

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Trends Over Time</h2>
          <p className="text-xs text-slate-500">
            Problems are counted by the date the product was shipped
          </p>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-slate-700">
            Show by
            <select
              value={period}
              onChange={(e) => setChosen(e.target.value as Period)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white cursor-pointer"
            >
              {PERIODS.map((p) => (
                <option key={p} disabled={!isPeriodUsable(products, p)}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => setShowTable((v) => !v)}
            className="text-xs font-semibold text-[#4A0E17] hover:underline cursor-pointer"
          >
            {showTable ? 'Show charts' : 'Show table'}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">Nothing has been shipped yet.</p>
      ) : showTable ? (
        <div className="mt-4 overflow-auto max-h-96">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="text-left font-semibold py-2.5 px-3">{PERIOD_TITLE[period]}</th>
                {[...MOVEMENT, ...PROBLEMS].map((m) => (
                  <th key={m} className="text-right font-semibold py-2.5 px-3">
                    {MEASURES[m].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.start}>
                  <td className="py-2.5 px-3 font-medium text-slate-800">{row.label}</td>
                  {[...MOVEMENT, ...PROBLEMS].map((m) => (
                    <td key={m} className="py-2.5 px-3 text-right font-mono-num">
                      {row[m]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <TrendChart title="Shipped and delivered" rows={rows} period={period} measures={MOVEMENT} />
          <TrendChart title="Damaged, missing and late" rows={rows} period={period} measures={PROBLEMS} />
        </div>
      )}
    </section>
  );
};

const TrendChart: React.FC<{
  title: string;
  rows: TrendRow[];
  period: Period;
  measures: Measure[];
}> = ({ title, rows, period, measures }) => (
  <div>
    <h3 className="text-xs font-semibold text-slate-700">{title}</h3>
    <div className="h-60 mt-1">
      <Bar
        aria-label={`${title}. Use Show table to read the numbers.`}
        data={{
          labels: rows.map((row) => row.label),
          datasets: measures.map((m) => ({
            label: MEASURES[m].label,
            data: rows.map((row) => row[m]),
            backgroundColor: MEASURES[m].color,
            barPercentage: 0.85,
            borderRadius: { topLeft: 3, topRight: 3 },
            maxBarThickness: 26,
          })),
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'top',
              align: 'start',
              labels: { boxWidth: 12, boxHeight: 12, font: { size: 11 }, color: '#334155' },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { size: 11 }, color: '#64748b', maxRotation: 0, autoSkipPadding: 12 },
              title: {
                display: true,
                text: PERIOD_TITLE[period],
                font: { size: 11 },
                color: '#64748b',
              },
            },
            y: {
              beginAtZero: true,
              grid: { color: '#f1f5f9' },
              ticks: { precision: 0, font: { size: 11 }, color: '#64748b' },
              title: {
                display: true,
                text: 'Number of products',
                font: { size: 11 },
                color: '#64748b',
              },
            },
          },
        }}
      />
    </div>
  </div>
);
