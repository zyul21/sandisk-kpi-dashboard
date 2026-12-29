import React, { useMemo, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { ArrowRight, CheckCircle2, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import type {
  DeliveryStatus,
  ProductCondition,
  ProductFilters,
  TrackedProduct,
  TrackingLocation,
  TrackingTargets,
} from '../types/tracking';
import {
  DELIVERY_STATUSES,
  PRODUCT_CONDITIONS,
  checkTargets,
  computeTrackingKpis,
  formatDateTime,
  locationName,
  percentOf,
  summariseByDestination,
  type TargetCheck,
} from '../utils/productTracking';
import { CONDITION_COLORS, ConditionBadge, STATUS_COLORS } from './TrackingBadges';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface ProductKpiDashboardProps {
  products: TrackedProduct[];
  locations: TrackingLocation[];
  targets: TrackingTargets;
  canSetTargets: boolean;
  onSaveTargets: (targets: TrackingTargets) => void;
  onShowProducts: (filters: Partial<ProductFilters>) => void;
  onOpenProduct: (productId: string) => void;
}

const showPct = (pct: number | null) => (pct === null ? 'No data' : `${pct}%`);

export const ProductKpiDashboard: React.FC<ProductKpiDashboardProps> = ({
  products,
  locations,
  targets,
  canSetTargets,
  onSaveTargets,
  onShowProducts,
  onOpenProduct,
}) => {
  const [showTable, setShowTable] = useState(false);

  const kpis = useMemo(() => computeTrackingKpis(products), [products]);
  const checks = useMemo(() => checkTargets(kpis, targets), [kpis, targets]);
  const destinations = useMemo(
    () => summariseByDestination(products, locations),
    [products, locations]
  );
  const needAttention = useMemo(
    () =>
      products
        .filter((p) => p.events[0].condition !== 'Good')
        .sort((a, b) => b.events[0].at.localeCompare(a.events[0].at)),
    [products]
  );

  const chartData = useMemo(
    () => ({
      labels: destinations.map((d) => d.name),
      datasets: PRODUCT_CONDITIONS.map((condition) => ({
        label: condition,
        data: destinations.map((d) => d.kpis.byCondition[condition]),
        backgroundColor: CONDITION_COLORS[condition],
        borderColor: '#ffffff',
        borderWidth: { right: 2 },
        maxBarThickness: 22,
      })),
    }),
    [destinations]
  );

  const chartOptions = useMemo(
    () => ({
      indexAxis: 'y' as const,
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest' as const, intersect: true },
      onClick: (_event: unknown, elements: { index: number; datasetIndex: number }[]) => {
        const hit = elements[0];
        if (!hit) return;
        onShowProducts({
          destinationId: destinations[hit.index].id,
          condition: PRODUCT_CONDITIONS[hit.datasetIndex],
        });
      },
      plugins: {
        legend: {
          position: 'top' as const,
          align: 'start' as const,
          labels: { boxWidth: 12, boxHeight: 12, font: { size: 11 }, color: '#334155' },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { color: '#f1f5f9' },
          ticks: { precision: 0, font: { size: 11 }, color: '#64748b' },
          title: { display: true, text: 'Number of products', font: { size: 11 }, color: '#64748b' },
        },
        y: {
          stacked: true,
          grid: { display: false },
          ticks: { font: { size: 11 }, color: '#334155' },
        },
      },
    }),
    [destinations, onShowProducts]
  );

  const checkFor = (condition: ProductCondition) =>
    checks.find((c) => c.condition === condition) as TargetCheck;

  return (
    <div className="space-y-5">
      {/* Main KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <KpiCard
          label="Total Products"
          value={kpis.total}
          detail={`${kpis.byStatus.Packed} packed, waiting to leave`}
          onClick={() => onShowProducts({})}
        />
        <KpiCard
          label="Delivered"
          value={kpis.byStatus.Delivered}
          detail={`${kpis.deliveredGood} delivered in good condition`}
          onClick={() => onShowProducts({ status: 'Delivered' })}
        />
        <KpiCard
          label="In Transit"
          value={kpis.byStatus['In Transit']}
          detail={`${showPct(percentOf(kpis.byStatus['In Transit'], kpis.total))} of all products`}
          onClick={() => onShowProducts({ status: 'In Transit' })}
        />
        {PRODUCT_CONDITIONS.map((condition) => {
          const check = checkFor(condition);
          return (
            <KpiCard
              key={condition}
              label={condition}
              value={kpis.byCondition[condition]}
              detail={`${showPct(check.actualPct)} (${condition === 'Good' ? 'target at least' : 'limit'} ${check.limitPct}%)`}
              color={CONDITION_COLORS[condition]}
              check={check}
              onClick={() => onShowProducts({ condition })}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Condition by destination */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Product Condition by Destination</h2>
              <p className="text-xs text-slate-500">
                {showTable ? 'The same numbers as the chart' : 'Click a bar to see its products'}
              </p>
            </div>
            <button
              onClick={() => setShowTable((v) => !v)}
              className="text-xs font-semibold text-[#4A0E17] hover:underline cursor-pointer shrink-0"
            >
              {showTable ? 'Show chart' : 'Show table'}
            </button>
          </div>
          {destinations.length === 0 ? (
            <EmptyNote text="No products yet." />
          ) : showTable ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-semibold py-2.5 px-3">Destination</th>
                    <th className="text-right font-semibold py-2.5 px-3">Total</th>
                    {PRODUCT_CONDITIONS.map((c) => (
                      <th key={c} className="text-right font-semibold py-2.5 px-3">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {destinations.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 px-3 font-medium text-slate-800">{d.name}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{d.kpis.total}</td>
                      {PRODUCT_CONDITIONS.map((c) => (
                        <td key={c} className="py-2.5 px-3 text-right font-mono-num">
                          {d.kpis.byCondition[c]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ height: Math.max(240, destinations.length * 38 + 90) }}>
              <Bar data={chartData} options={chartOptions} />
            </div>
          )}
        </section>

        {/* Delivery status */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
          <h2 className="text-sm font-bold text-slate-900">Delivery Status</h2>
          <p className="text-xs text-slate-500">Where all products are now</p>
          <div className="mt-5 space-y-5">
            {DELIVERY_STATUSES.map((status) => (
              <StatusBar
                key={status}
                status={status}
                count={kpis.byStatus[status]}
                total={kpis.total}
                onClick={() => onShowProducts({ status })}
              />
            ))}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Products that need attention */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Needs Attention ({needAttention.length})
            </h2>
            <p className="text-xs text-slate-500">Products that are damaged or missing now</p>
          </div>
          {needAttention.length === 0 ? (
            <EmptyNote text="No damaged or missing products." />
          ) : (
            <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {needAttention.map((p) => {
                const now = p.events[0];
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => onOpenProduct(p.id)}
                      className="w-full text-left px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold font-mono-num text-slate-900">
                            {p.id}
                          </span>
                          <ConditionBadge condition={now.condition} />
                          <span className="text-[11px] text-slate-500">
                            {locationName(locations, p.originId)} →{' '}
                            {locationName(locations, p.destinationId)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-700">{now.note || 'No note.'}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {now.location} · {now.by} · {formatDateTime(now.at)}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <TargetsPanel
          key={`${targets.minGoodPct}-${targets.maxDamagedPct}-${targets.maxMissingPct}`}
          targets={targets}
          canEdit={canSetTargets}
          onSave={onSaveTargets}
        />
      </div>
    </div>
  );
};

const EmptyNote: React.FC<{ text: string }> = ({ text }) => (
  <p className="px-5 py-8 text-center text-xs text-slate-500">{text}</p>
);

const KpiCard: React.FC<{
  label: string;
  value: number;
  detail: string;
  color?: string;
  check?: TargetCheck;
  onClick: () => void;
}> = ({ label, value, detail, color, check, onClick }) => (
  <button
    onClick={onClick}
    className="text-left bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:border-[#4A0E17] transition-colors cursor-pointer flex flex-col"
  >
    <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
      {color && (
        <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: color }} aria-hidden />
      )}
      {label}
    </span>
    <span className="mt-2 text-3xl font-bold font-mono-num text-slate-900">
      {value.toLocaleString()}
    </span>
    <span className="mt-1 text-[11px] text-slate-500">{detail}</span>
    {check && check.actualPct !== null && (
      <span
        className={`mt-2 inline-flex items-center gap-1 text-[11px] font-semibold ${
          check.met ? 'text-teal-800' : 'text-red-700'
        }`}
      >
        {check.met ? (
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
        ) : (
          <TriangleAlert className="w-3.5 h-3.5" aria-hidden />
        )}
        {check.condition === 'Good'
          ? check.met
            ? 'Meets target'
            : 'Below target'
          : check.met
          ? 'Within limit'
          : 'Over limit'}
      </span>
    )}
  </button>
);

const StatusBar: React.FC<{
  status: DeliveryStatus;
  count: number;
  total: number;
  onClick: () => void;
}> = ({ status, count, total, onClick }) => {
  const pct = percentOf(count, total);
  return (
    <button onClick={onClick} className="w-full text-left cursor-pointer group">
      <span className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-slate-700 group-hover:underline">{status}</span>
        <span className="text-slate-500">
          <strong className="font-mono-num text-sm text-slate-900">{count}</strong>{' '}
          ({showPct(pct)})
        </span>
      </span>
      <span className="mt-1.5 block h-3 rounded bg-slate-100">
        <span
          className="block h-3 rounded"
          style={{ width: `${pct ?? 0}%`, backgroundColor: STATUS_COLORS[status] }}
        />
      </span>
    </button>
  );
};

const TARGET_FIELDS: { key: keyof TrackingTargets; label: string }[] = [
  { key: 'minGoodPct', label: 'Good: at least' },
  { key: 'maxDamagedPct', label: 'Damaged: no more than' },
  { key: 'maxMissingPct', label: 'Missing: no more than' },
];

const TargetsPanel: React.FC<{
  targets: TrackingTargets;
  canEdit: boolean;
  onSave: (targets: TrackingTargets) => void;
}> = ({ targets, canEdit, onSave }) => {
  const [draft, setDraft] = useState<Record<keyof TrackingTargets, string>>({
    minGoodPct: String(targets.minGoodPct),
    maxDamagedPct: String(targets.maxDamagedPct),
    maxMissingPct: String(targets.maxMissingPct),
  });
  const isValid = (text: string) =>
    text.trim() !== '' && Number(text) >= 0 && Number(text) <= 100;
  const allValid = TARGET_FIELDS.every(({ key }) => isValid(draft[key]));
  const changed = TARGET_FIELDS.some(({ key }) => Number(draft[key]) !== targets[key]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!allValid) return;
        onSave({
          minGoodPct: Number(draft.minGoodPct),
          maxDamagedPct: Number(draft.maxDamagedPct),
          maxMissingPct: Number(draft.maxMissingPct),
        });
      }}
      className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs"
    >
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 text-[#E1251B]" aria-hidden />
        KPI Targets and Limits
      </h2>
      <p className="text-xs text-slate-500">
        {canEdit
          ? 'The KPI cards use these numbers.'
          : 'The KPI cards use these numbers. Only a Manager can change them.'}
      </p>
      <div className="mt-4 space-y-3">
        {TARGET_FIELDS.map(({ key, label }) => (
          <label key={key} className="flex items-center justify-between gap-3 text-xs text-slate-700">
            {label}
            <span className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={draft[key]}
                disabled={!canEdit}
                onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                className="w-20 text-right font-mono-num text-xs px-2 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#4A0E17] disabled:bg-slate-50 disabled:text-slate-600"
              />
              %
            </span>
          </label>
        ))}
      </div>
      {canEdit && (
        <>
          {!allValid && (
            <p role="alert" className="mt-3 text-xs text-red-700">
              Enter numbers from 0 to 100.
            </p>
          )}
          <button
            type="submit"
            disabled={!allValid || !changed}
            className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Save targets
          </button>
        </>
      )}
    </form>
  );
};
