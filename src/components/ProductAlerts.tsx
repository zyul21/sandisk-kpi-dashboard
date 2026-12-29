import React, { useState } from 'react';
import { BellRing } from 'lucide-react';
import type { ProductAlert, TrackedProduct, TrackingLocation } from '../types/tracking';
import { formatDateTime, locationName, type TargetCheck } from '../utils/productTracking';
import { ConditionBadge } from './TrackingBadges';

interface ProductAlertsProps {
  alerts: ProductAlert[];
  products: TrackedProduct[];
  locations: TrackingLocation[];
  targetChecks: TargetCheck[];
  canAcknowledge: boolean;
  canClose: boolean;
  onUpdateAlert: (alertId: string, status: 'ACKNOWLEDGED' | 'CLOSED', note: string) => void;
  onOpenProduct: (productId: string) => void;
}

const STATUS_STYLE: Record<ProductAlert['status'], string> = {
  OPEN: 'bg-red-50 text-red-800 border-red-200',
  ACKNOWLEDGED: 'bg-amber-50 text-amber-900 border-amber-300',
  CLOSED: 'bg-slate-100 text-slate-700 border-slate-300',
};

export const ProductAlerts: React.FC<ProductAlertsProps> = ({
  alerts,
  products,
  locations,
  targetChecks,
  canAcknowledge,
  canClose,
  onUpdateAlert,
  onOpenProduct,
}) => {
  const [showClosed, setShowClosed] = useState(false);
  const visible = alerts.filter((a) => showClosed || a.status !== 'CLOSED');
  const closedCount = alerts.filter((a) => a.status === 'CLOSED').length;
  const missedTargets = targetChecks.filter((c) => !c.met);

  return (
    <section className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BellRing className="w-4 h-4 text-[#E1251B]" aria-hidden />
            Product Alerts
          </h2>
          <p className="text-xs text-slate-500">
            Opened automatically when a product is marked Damaged or Missing
          </p>
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showClosed}
            onChange={(e) => setShowClosed(e.target.checked)}
            className="accent-[#4A0E17]"
          />
          Show closed ({closedCount})
        </label>
      </div>

      {missedTargets.length > 0 && (
        <ul className="px-5 py-3 bg-red-50 border-b border-red-200 text-xs text-red-900 space-y-0.5">
          {missedTargets.map((c) => (
            <li key={c.condition}>
              <strong>{c.condition} products are at {c.actualPct}%.</strong>{' '}
              {c.condition === 'Good'
                ? `The target is at least ${c.limitPct}%.`
                : `The limit is ${c.limitPct}%.`}
            </li>
          ))}
        </ul>
      )}

      {visible.length === 0 ? (
        <p className="px-5 py-8 text-center text-xs text-slate-500">No open product alerts.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visible.map((alert) => (
            <AlertRow
              key={`${alert.id}-${alert.status}`}
              alert={alert}
              product={products.find((p) => p.id === alert.productId)}
              locations={locations}
              canAcknowledge={canAcknowledge}
              canClose={canClose}
              onUpdateAlert={onUpdateAlert}
              onOpenProduct={onOpenProduct}
            />
          ))}
        </ul>
      )}
    </section>
  );
};

const AlertRow: React.FC<
  Pick<
    ProductAlertsProps,
    'locations' | 'canAcknowledge' | 'canClose' | 'onUpdateAlert' | 'onOpenProduct'
  > & { alert: ProductAlert; product: TrackedProduct | undefined }
> = ({ alert, product, locations, canAcknowledge, canClose, onUpdateAlert, onOpenProduct }) => {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const showAcknowledge = canAcknowledge && alert.status === 'OPEN';
  const showClose = canClose && alert.status !== 'CLOSED';

  return (
    <li className="px-5 py-4 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_STYLE[alert.status]}`}
        >
          {alert.status}
        </span>
        <button
          onClick={() => onOpenProduct(alert.productId)}
          className="font-bold font-mono-num text-[#4A0E17] hover:underline cursor-pointer"
        >
          {alert.productId}
        </button>
        <ConditionBadge condition={alert.type} />
        {product && (
          <span className="text-slate-600">
            {product.name} · {locationName(locations, product.originId)} →{' '}
            {locationName(locations, product.destinationId)}
          </span>
        )}
      </div>

      <ol className="text-xs text-slate-700 space-y-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
        {alert.log.map((entry, i) => (
          <li key={i}>
            <span className="text-slate-500">{formatDateTime(entry.at)}</span> ·{' '}
            <strong>{entry.action}</strong> by {entry.by}
            {entry.note && <>: “{entry.note}”</>}
          </li>
        ))}
      </ol>

      {(showAcknowledge || showClose) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <input
            aria-label={`Note for alert ${alert.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={showClose ? 'Note (needed to close the alert)' : 'Note (optional)'}
            className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#4A0E17]"
          />
          {showAcknowledge && (
            <button
              onClick={() => onUpdateAlert(alert.id, 'ACKNOWLEDGED', note)}
              className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Acknowledge
            </button>
          )}
          {showClose && (
            <button
              onClick={() => {
                if (note.trim()) onUpdateAlert(alert.id, 'CLOSED', note);
                else setError('Add a note that says how this was solved.');
              }}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
            >
              Close alert
            </button>
          )}
        </div>
      )}
      {error && !note.trim() && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </li>
  );
};
