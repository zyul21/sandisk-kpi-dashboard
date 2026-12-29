import React, { useCallback, useMemo, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { ArrowRight, CheckCircle2, PackagePlus, TriangleAlert } from 'lucide-react';
import { addDays, formatDate } from '../../shared/dates';
import { percentOf } from '../../shared/numbers';
import {
  type DestinationSummary,
  type ShipmentSummary,
  computeTrackingKpis,
  countIssues,
  findProblemShipments,
  summariseByDestination,
} from '../domain/kpis';
import { deliveryTiming, isLateNow } from '../domain/lateness';
import { locationName } from '../domain/places';
import { DELIVERY_STATUSES, PRODUCT_CONDITIONS } from '../domain/product';
import { NO_PRODUCT_FILTERS, filterProducts } from '../domain/search';
import { type NormalDays, type TargetCheck, checkTargets } from '../domain/targets';
import type {
  ProductFilters,
  TrackedProduct,
  TrackingLocation,
  TrackingTargets,
} from '../domain/types';
import { DeliveryTrends } from './DeliveryTrends';
import { KpiTargetsPanel } from './KpiTargetsPanel';
import {
  CONDITION_COLORS,
  ConditionBadge,
  LATE_COLOR,
  LateBadge,
  STATUS_COLORS,
} from './TrackingBadges';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

/** The dashboard counts products that were shipped between these dates. Empty means no limit. */
export type ShippedRange = Pick<ProductFilters, 'shippedFrom' | 'shippedTo'>;

interface ProductKpiDashboardProps {
  products: TrackedProduct[];
  locations: TrackingLocation[];
  today: string;
  range: ShippedRange;
  onChangeRange: (range: ShippedRange) => void;
  targets: TrackingTargets;
  canSetTargets: boolean;
  canUpload: boolean;
  onSaveTargets: (targets: TrackingTargets, normalDays: NormalDays) => string | null;
  onShowProducts: (filters: Partial<ProductFilters>) => void;
  onOpenProduct: (productId: string) => void;
  onGoToUpload: () => void;
}

const showPct = (pct: number | null) => (pct === null ? 'No data' : `${pct}%`);
const showUnits = (units: number) => `${units.toLocaleString()} units`;
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export const ProductKpiDashboard: React.FC<ProductKpiDashboardProps> = (props) =>
  props.products.length === 0 ? (
    <EmptyDashboard canUpload={props.canUpload} onGoToUpload={props.onGoToUpload} />
  ) : (
    <FilledDashboard {...props} />
  );

const EmptyDashboard: React.FC<{ canUpload: boolean; onGoToUpload: () => void }> = ({
  canUpload,
  onGoToUpload,
}) => (
  <section className="bg-white border border-slate-200 rounded-xl px-6 py-16 shadow-2xs text-center">
    <PackagePlus className="w-9 h-9 mx-auto text-[#4A0E17]" aria-hidden />
    <h2 className="mt-3 text-base font-bold text-slate-900">No products yet</h2>
    <p className="mt-1 text-xs text-slate-600">
      {canUpload
        ? 'Upload your Excel file and this dashboard will fill in by itself.'
        : 'An Engineer or System Admin needs to upload the Excel file first.'}
    </p>
    {canUpload && (
      <button
        onClick={onGoToUpload}
        className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
      >
        Upload a file
      </button>
    )}
  </section>
);

const FilledDashboard: React.FC<ProductKpiDashboardProps> = ({
  products: allProducts,
  locations,
  today,
  range,
  onChangeRange,
  targets,
  canSetTargets,
  onSaveTargets,
  onShowProducts,
  onOpenProduct,
}) => {
  const [showTable, setShowTable] = useState(false);

  const products = useMemo(
    () => filterProducts(allProducts, { ...NO_PRODUCT_FILTERS, ...range }, locations, today),
    [allProducts, range, locations, today]
  );
  const kpis = useMemo(
    () => computeTrackingKpis(products, locations, today),
    [products, locations, today]
  );
  const checks = useMemo(() => checkTargets(kpis, targets), [kpis, targets]);
  const destinations = useMemo(
    () => summariseByDestination(products, locations, today),
    [products, locations, today]
  );
  const problemShipments = useMemo(
    () => findProblemShipments(products, locations, today),
    [products, locations, today]
  );
  const issues = useMemo(() => countIssues(products), [products]);
  const needAttention = useMemo(
    () =>
      products
        .filter((p) => p.events[0].condition !== 'Good' || isLateNow(p, locations, today))
        .sort((a, b) => (b.shippedDate ?? '').localeCompare(a.shippedDate ?? '')),
    [products, locations, today]
  );
  /** Opens the product list with the same dates as the dashboard. */
  const showProducts = useCallback(
    (filters: Partial<ProductFilters>) => onShowProducts({ ...range, ...filters }),
    [onShowProducts, range]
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
        showProducts({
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
    [destinations, showProducts]
  );

  const checkFor = (measure: TargetCheck['measure']) =>
    checks.find((c) => c.measure === measure) as TargetCheck;

  return (
    <div className="space-y-5">
      <DateFilter range={range} today={today} onChange={onChangeRange} />

      {/* Status and condition */}
      <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <KpiCard
          label="Total Products"
          value={kpis.total.toLocaleString()}
          detail={`${showUnits(kpis.units)}. ${kpis.byStatus.Packed} packed, waiting to leave`}
          onClick={() => showProducts({})}
        />
        <KpiCard
          label="Delivered"
          value={kpis.byStatus.Delivered.toLocaleString()}
          detail={`${kpis.deliveredGood} delivered in good condition`}
          onClick={() => showProducts({ status: 'Delivered' })}
        />
        <KpiCard
          label="In Transit"
          value={kpis.byStatus['In Transit'].toLocaleString()}
          detail={`${showPct(percentOf(kpis.byStatus['In Transit'], kpis.total))} of all products`}
          onClick={() => showProducts({ status: 'In Transit' })}
        />
        {PRODUCT_CONDITIONS.map((condition) => {
          const check = checkFor(condition);
          return (
            <KpiCard
              key={condition}
              label={condition}
              value={kpis.byCondition[condition].toLocaleString()}
              detail={`${showUnits(kpis.unitsByCondition[condition])}. ${showPct(check.actualPct)} of products (${check.atLeast ? 'target at least' : 'limit'} ${check.limitPct}%)`}
              color={CONDITION_COLORS[condition]}
              check={check}
              onClick={() => showProducts({ condition })}
            />
          );
        })}
      </div>

      {/* Delivery time */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="On-Time Delivery"
          value={showPct(kpis.onTimePct)}
          detail={`${kpis.arrivedLate} arrived late (target at least ${targets.minOnTimePct}%)`}
          check={checkFor('On time')}
          onClick={() => showProducts({ status: 'Delivered', lateOnly: true })}
        />
        <KpiCard
          label="Average Delivery Time"
          value={kpis.averageDays === null ? 'No data' : days(kpis.averageDays)}
          detail="From the shipped date to the delivered date"
          onClick={() => showProducts({ status: 'Delivered' })}
        />
        <KpiCard
          label="Late Now"
          value={kpis.lateNow.toLocaleString()}
          detail="Still in transit after the normal delivery days"
          color={LATE_COLOR}
          onClick={() => showProducts({ status: 'In Transit', lateOnly: true })}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Condition by destination */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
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
            <EmptyNote text="No products in these dates." />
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

        {/* Delivery time by destination */}
        <DeliveryTimeTable
          destinations={destinations}
          onShowLate={(destinationId) => showProducts({ destinationId, lateOnly: true })}
        />
      </div>

      <DeliveryTrends products={products} locations={locations} today={today} />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Products that need attention */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Needs Attention ({needAttention.length})
            </h2>
            <p className="text-xs text-slate-500">
              Products that are damaged, missing, or late and not arrived
            </p>
          </div>
          {needAttention.length === 0 ? (
            <EmptyNote text="No damaged, missing or late products." />
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[810px] overflow-y-auto">
              {needAttention.map((p) => {
                const now = p.events[0];
                const timing = deliveryTiming(p, locations, today);
                const lateNow = timing.late && !p.deliveredDate;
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
                          {now.condition !== 'Good' && <ConditionBadge condition={now.condition} />}
                          {lateNow && <LateBadge />}
                          <span className="text-[11px] text-slate-500">
                            {locationName(locations, p.originId)} →{' '}
                            {locationName(locations, p.destinationId)}
                          </span>
                        </div>
                        {lateNow && timing.days !== null && (
                          <p className="mt-1 text-xs text-slate-700">
                            Shipped {days(timing.days)} ago. Normal is {timing.normalDays}.
                          </p>
                        )}
                        {now.note && <p className="mt-1 text-xs text-slate-700">{now.note}</p>}
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {[
                            p.shipmentNo,
                            showUnits(p.quantity),
                            p.shippedDate && `Shipped ${formatDate(p.shippedDate)}`,
                            `Last seen: ${now.location}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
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

        <div className="xl:col-span-5 space-y-5">
          <ShipmentsToCheck
            shipments={problemShipments}
            locations={locations}
            onOpen={(shipmentNo) => onShowProducts({ search: shipmentNo })}
          />

          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">Problem Types</h2>
            <p className="text-xs text-slate-500">What was wrong with damaged or missing products</p>
            {issues.length === 0 ? (
              <EmptyNote text="No problems recorded." />
            ) : (
              <div className="mt-4 space-y-4">
                {issues.map(({ issue, count }) => (
                  <ShareBar
                    key={issue}
                    label={issue}
                    count={count}
                    total={kpis.byCondition.Damaged + kpis.byCondition.Missing}
                    color="#A8433F"
                    onClick={() => showProducts({ issueType: issue })}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">Delivery Status</h2>
            <p className="text-xs text-slate-500">Where all products are now</p>
            <div className="mt-4 space-y-4">
              {DELIVERY_STATUSES.map((status) => (
                <ShareBar
                  key={status}
                  label={status}
                  count={kpis.byStatus[status]}
                  total={kpis.total}
                  color={STATUS_COLORS[status]}
                  onClick={() => showProducts({ status })}
                />
              ))}
            </div>
          </section>
        </div>
      </div>

      <KpiTargetsPanel
        key={JSON.stringify([targets, locations])}
        targets={targets}
        locations={locations}
        canEdit={canSetTargets}
        onSave={onSaveTargets}
      />
    </div>
  );
};

const DateFilter: React.FC<{
  range: ShippedRange;
  today: string;
  onChange: (range: ShippedRange) => void;
}> = ({ range, today, onChange }) => {
  const choices: { label: string; range: ShippedRange }[] = [
    { label: 'All dates', range: { shippedFrom: '', shippedTo: '' } },
    { label: 'Last 30 days', range: { shippedFrom: addDays(today, -29), shippedTo: today } },
    { label: 'Last 7 days', range: { shippedFrom: addDays(today, -6), shippedTo: today } },
  ];
  const filtered = range.shippedFrom !== '' || range.shippedTo !== '';

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-2xs flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-700">
      <div className="flex gap-1.5">
        {choices.map((choice) => {
          const active =
            choice.range.shippedFrom === range.shippedFrom &&
            choice.range.shippedTo === range.shippedTo;
          return (
            <button
              key={choice.label}
              aria-pressed={active}
              onClick={() => onChange(choice.range)}
              className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                active
                  ? 'bg-[#4A0E17] border-[#4A0E17] text-white'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {choice.label}
            </button>
          );
        })}
      </div>
      <label className="flex items-center gap-2">
        Shipped from
        <input
          type="date"
          value={range.shippedFrom}
          onChange={(e) => onChange({ ...range, shippedFrom: e.target.value })}
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
        />
      </label>
      <label className="flex items-center gap-2">
        to
        <input
          type="date"
          aria-label="Shipped to"
          value={range.shippedTo}
          onChange={(e) => onChange({ ...range, shippedTo: e.target.value })}
          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
        />
      </label>
      {filtered && (
        <span className="text-slate-500">Packed products are not counted, because they have no shipped date.</span>
      )}
    </div>
  );
};

const DeliveryTimeTable: React.FC<{
  destinations: DestinationSummary[];
  onShowLate: (destinationId: string) => void;
}> = ({ destinations, onShowLate }) => (
  <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
    <h2 className="text-sm font-bold text-slate-900">Delivery Time by Destination</h2>
    <p className="text-xs text-slate-500">Click a late number to see its products</p>
    {destinations.length === 0 ? (
      <EmptyNote text="No products in these dates." />
    ) : (
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="text-left font-semibold py-2.5 px-3">Destination</th>
              <th className="text-right font-semibold py-2.5 px-3">On time</th>
              <th className="text-right font-semibold py-2.5 px-3">Average days</th>
              <th className="text-right font-semibold py-2.5 px-3">Normal days</th>
              <th className="text-right font-semibold py-2.5 px-3">Late</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {destinations.map(({ id, name, normalDays, kpis }) => {
              const late = kpis.arrivedLate + kpis.lateNow;
              return (
                <tr key={id}>
                  <td className="py-2.5 px-3 font-medium text-slate-800">{name}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{showPct(kpis.onTimePct)}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{kpis.averageDays ?? '-'}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">{normalDays ?? 'Not set'}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num">
                    {late === 0 ? (
                      0
                    ) : (
                      <button
                        onClick={() => onShowLate(id)}
                        aria-label={`Show ${late} late products to ${name}`}
                        className="font-bold text-indigo-800 underline cursor-pointer"
                      >
                        {late}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

const ShipmentsToCheck: React.FC<{
  shipments: ShipmentSummary[];
  locations: TrackingLocation[];
  onOpen: (shipmentNo: string) => void;
}> = ({ shipments, locations, onOpen }) => (
  <section className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
    <div className="px-5 py-3.5 border-b border-slate-200">
      <h2 className="text-sm font-bold text-slate-900">Shipments to Check ({shipments.length})</h2>
      <p className="text-xs text-slate-500">Two or more products have a problem</p>
    </div>
    {shipments.length === 0 ? (
      <EmptyNote text="No shipment has more than one problem." />
    ) : (
      <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
        {shipments.map(({ shipmentNo, products, damaged, missing, lateNow, affected }) => (
          <li key={shipmentNo}>
            <button
              onClick={() => onOpen(shipmentNo)}
              className="w-full text-left px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-start justify-between gap-3"
            >
              <span className="text-xs">
                <span className="block">
                  <span className="font-bold font-mono-num text-slate-900">{shipmentNo}</span>{' '}
                  <span className="text-slate-500">
                    to {locationName(locations, products[0].destinationId)}
                  </span>
                </span>
                <span className="block mt-0.5 text-slate-700">
                  {affected} of {products.length} products:{' '}
                  {[
                    damaged && `${damaged} damaged`,
                    missing && `${missing} missing`,
                    lateNow && `${lateNow} late`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
);

const EmptyNote: React.FC<{ text: string }> = ({ text }) => (
  <p className="px-5 py-8 text-center text-xs text-slate-500">{text}</p>
);

const KpiCard: React.FC<{
  label: string;
  value: string;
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
      {value}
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
        {check.atLeast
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

/** One row with a count, its share of the total and a bar. */
const ShareBar: React.FC<{
  label: string;
  count: number;
  total: number;
  color: string;
  onClick: () => void;
}> = ({ label, count, total, color, onClick }) => {
  const pct = percentOf(count, total);
  return (
    <button onClick={onClick} className="w-full text-left cursor-pointer group">
      <span className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-slate-700 group-hover:underline">{label}</span>
        <span className="text-slate-500">
          <strong className="font-mono-num text-sm text-slate-900">{count}</strong> ({showPct(pct)})
        </span>
      </span>
      <span className="mt-1.5 block h-3 rounded bg-slate-100">
        <span
          className="block h-3 rounded"
          style={{ width: `${pct ?? 0}%`, backgroundColor: color }}
        />
      </span>
    </button>
  );
};
