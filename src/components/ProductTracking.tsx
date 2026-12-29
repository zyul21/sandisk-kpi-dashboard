import React, { useMemo, useState } from 'react';
import { PackagePlus, Search, X } from 'lucide-react';
import type {
  DeliveryDetails,
  DeliveryStatus,
  NewProduct,
  ProductCondition,
  ProductFilters,
  ProductUpdate,
  TrackedProduct,
  TrackingLocation,
} from '../types/tracking';
import {
  DELIVERY_STATUSES,
  ISSUE_TYPES,
  NO_PRODUCT_FILTERS,
  PRODUCT_CONDITIONS,
  countIssues,
  datesForStatus,
  defaultLocation,
  deliveryTiming,
  filterProducts,
  formatDateTime,
  locationName,
  nextProductId,
  normaliseProductId,
  validateNewProduct,
  validateUpdate,
} from '../utils/productTracking';
import { formatDate } from '../utils/dates';
import { CONDITION_COLORS, ConditionBadge, LateBadge, StatusLabel } from './TrackingBadges';

/** The page adds who, when and where from. The form only gives the details. */
export type ProductUpdateInput = Omit<ProductUpdate, 'by' | 'at' | 'source'>;
export type NewProductInput = Omit<NewProduct, 'by' | 'at' | 'source'>;

interface ProductTrackingProps {
  products: TrackedProduct[];
  locations: TrackingLocation[];
  today: string;
  filters: ProductFilters;
  onChangeFilters: (filters: ProductFilters) => void;
  selectedProductId: string | null;
  onSelectProduct: (productId: string | null) => void;
  canUpdate: boolean;
  onAddProduct: (product: NewProductInput) => void;
  onUpdateProduct: (update: ProductUpdateInput) => void;
}

const ROWS_PER_STEP = 100;

const TABLE_HEADINGS: { text: string; right?: boolean }[] = [
  { text: 'Product' },
  { text: 'Quantity', right: true },
  { text: 'Sent to' },
  { text: 'Status' },
  { text: 'Condition' },
  { text: 'Shipped' },
  { text: 'Delivered' },
  { text: 'Days', right: true },
];

const inputClass =
  'w-full text-xs px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-[#4A0E17]';
const primaryButton =
  'px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer';

export const ProductTracking: React.FC<ProductTrackingProps> = ({
  products,
  locations,
  today,
  filters,
  onChangeFilters,
  selectedProductId,
  onSelectProduct,
  canUpdate,
  onAddProduct,
  onUpdateProduct,
}) => {
  const [adding, setAdding] = useState(false);
  const [rowLimit, setRowLimit] = useState(ROWS_PER_STEP);

  const visible = useMemo(
    () => filterProducts(products, filters, locations, today),
    [products, filters, locations, today]
  );
  const issues = useMemo(() => countIssues(products), [products]);
  const selected = products.find((p) => p.id === selectedProductId) ?? null;
  const hasFilter = JSON.stringify(filters) !== JSON.stringify(NO_PRODUCT_FILTERS);

  const change = (patch: Partial<ProductFilters>) => {
    setRowLimit(ROWS_PER_STEP);
    onChangeFilters({ ...filters, ...patch });
  };

  const locationOptions = (type: TrackingLocation['type']) =>
    locations.filter((l) => l.type === type).map((l) => ({ value: l.id, label: l.name }));

  return (
    <div className="space-y-5">
      {/* Search and filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-wrap items-center gap-2.5">
        <label className="relative flex-1 min-w-56">
          <span className="sr-only">Search products</span>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" aria-hidden />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => change({ search: e.target.value })}
            placeholder="Search product ID, name, shipment, location or person"
            className={`${inputClass} pl-9`}
          />
        </label>
        <FilterSelect
          label="Sent from"
          value={filters.originId}
          options={locationOptions('Plant')}
          onChange={(originId) => change({ originId })}
        />
        <FilterSelect
          label="Sent to"
          value={filters.destinationId}
          options={locationOptions('Destination')}
          onChange={(destinationId) => change({ destinationId })}
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          options={DELIVERY_STATUSES.map((s) => ({ value: s, label: s }))}
          onChange={(status) => change({ status: status as ProductFilters['status'] })}
        />
        <FilterSelect
          label="Condition"
          value={filters.condition}
          options={PRODUCT_CONDITIONS.map((c) => ({ value: c, label: c }))}
          onChange={(condition) => change({ condition: condition as ProductFilters['condition'] })}
        />
        <FilterSelect
          label="Problem"
          value={filters.issueType}
          options={issues.map(({ issue }) => ({ value: issue, label: issue }))}
          onChange={(issueType) => change({ issueType })}
        />
        <label className="flex items-center gap-1.5 text-xs text-slate-700">
          Shipped from
          <input
            type="date"
            value={filters.shippedFrom}
            onChange={(e) => change({ shippedFrom: e.target.value })}
            className={`${inputClass} !w-auto`}
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-slate-700">
          to
          <input
            type="date"
            aria-label="Shipped to"
            value={filters.shippedTo}
            onChange={(e) => change({ shippedTo: e.target.value })}
            className={`${inputClass} !w-auto`}
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.lateOnly}
            onChange={(e) => change({ lateOnly: e.target.checked })}
            className="accent-[#4A0E17]"
          />
          Late only
        </label>
        {hasFilter && (
          <button
            onClick={() => change(NO_PRODUCT_FILTERS)}
            className="text-xs font-semibold text-[#4A0E17] hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
        {canUpdate && (
          <button
            onClick={() => {
              setAdding(true);
              onSelectProduct(null);
            }}
            className={`${primaryButton} inline-flex items-center gap-1.5`}
          >
            <PackagePlus className="w-4 h-4" aria-hidden />
            Add product
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Product table */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 text-xs text-slate-600">
            <h2 className="inline text-sm font-bold text-slate-900">Products</h2> · showing{' '}
            {visible.length} of {products.length}
          </div>
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
                <tr>
                  {TABLE_HEADINGS.map(({ text, right }) => (
                    <th
                      key={text}
                      className={`font-semibold py-2.5 px-3 whitespace-nowrap ${right ? 'text-right' : 'text-left'}`}
                    >
                      {text}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.slice(0, rowLimit).map((p) => {
                  const now = p.events[0];
                  const { days, late } = deliveryTiming(p, locations, today);
                  const open = () => {
                    setAdding(false);
                    onSelectProduct(p.id);
                  };
                  return (
                    <tr
                      key={p.id}
                      onClick={open}
                      className={`cursor-pointer ${
                        p.id === selectedProductId ? 'bg-rose-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            open();
                          }}
                          className="font-bold font-mono-num text-[#4A0E17] hover:underline cursor-pointer"
                        >
                          {p.id}
                        </button>
                        <div className="text-[11px] text-slate-500">{p.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono-num">{p.shipmentNo}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-slate-700">
                        {p.quantity.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <div>{locationName(locations, p.destinationId)}</div>
                        <div className="text-[11px] text-slate-500">
                          from {locationName(locations, p.originId)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={now.status} />
                      </td>
                      <td className="py-2.5 px-3">
                        <ConditionBadge condition={now.condition} />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        {p.shippedDate ? formatDate(p.shippedDate) : '-'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        {p.deliveredDate ? formatDate(p.deliveredDate) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <span className="font-mono-num text-slate-700">{days ?? '-'}</span>
                        {late && (
                          <div className="mt-0.5">
                            <LateBadge />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {visible.length === 0 && (
              <p className="px-5 py-10 text-center text-xs text-slate-500">
                {products.length === 0
                  ? 'No products yet. An Engineer or System Admin can upload them on the Upload & Data Quality page.'
                  : 'No products match. Try another search or clear the filters.'}
              </p>
            )}
            {visible.length > rowLimit && (
              <div className="p-3 text-center border-t border-slate-100">
                <button
                  onClick={() => setRowLimit((n) => n + ROWS_PER_STEP)}
                  className="text-xs font-semibold text-[#4A0E17] hover:underline cursor-pointer"
                >
                  Show more ({visible.length - rowLimit} left)
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Details, update form or new product form */}
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl shadow-2xs">
          {adding && canUpdate ? (
            <AddProductForm
              products={products}
              locations={locations}
              today={today}
              onCancel={() => setAdding(false)}
              onAdd={(product) => {
                onAddProduct(product);
                setAdding(false);
              }}
            />
          ) : selected ? (
            <ProductDetails
              key={`${selected.id}-${selected.events.length}`}
              product={selected}
              locations={locations}
              today={today}
              canUpdate={canUpdate}
              onClose={() => onSelectProduct(null)}
              onUpdate={onUpdateProduct}
            />
          ) : (
            <p className="px-6 py-16 text-center text-xs text-slate-500">
              Click a product to see its dates and history
              {canUpdate ? ' and update it.' : '.'}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
};

const FilterSelect: React.FC<{
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <select
    aria-label={`Filter by ${label.toLowerCase()}`}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="text-xs px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
  >
    <option value="ALL">{label}: All</option>
    {options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block text-xs">
    <span className="block font-semibold text-slate-700 mb-1">{label}</span>
    {children}
  </label>
);

/** Status, dates, condition, location and note. Both forms use the same fields. */
interface CheckDraft extends Pick<DeliveryDetails, 'shippedDate' | 'deliveredDate' | 'issueType'> {
  status: DeliveryStatus;
  condition: ProductCondition;
  location: string;
  note: string;
}

const CheckFields: React.FC<{
  draft: CheckDraft;
  today: string;
  onChange: (patch: Partial<CheckDraft>) => void;
  onChangeStatus: (status: DeliveryStatus) => void;
}> = ({ draft, today, onChange, onChangeStatus }) => (
  <>
    <Field label="Delivery status">
      <select
        value={draft.status}
        onChange={(e) => onChangeStatus(e.target.value as DeliveryStatus)}
        className={inputClass}
      >
        {DELIVERY_STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </Field>
    {draft.status !== 'Packed' && (
      <div className="grid grid-cols-2 gap-2">
        <Field label="Shipped date">
          <input
            type="date"
            required
            max={today}
            value={draft.shippedDate ?? ''}
            onChange={(e) => onChange({ shippedDate: e.target.value || null })}
            className={inputClass}
          />
        </Field>
        {draft.status === 'Delivered' && (
          <Field label="Delivered date">
            <input
              type="date"
              required
              max={today}
              value={draft.deliveredDate ?? ''}
              onChange={(e) => onChange({ deliveredDate: e.target.value || null })}
              className={inputClass}
            />
          </Field>
        )}
      </div>
    )}
    <fieldset className="text-xs">
      <legend className="font-semibold text-slate-700 mb-1">Condition</legend>
      <div className="grid grid-cols-3 gap-2">
        {PRODUCT_CONDITIONS.map((c) => (
          <label
            key={c}
            className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border cursor-pointer font-semibold focus-within:ring-2 focus-within:ring-[#4A0E17]/40 ${
              draft.condition === c
                ? 'border-[#4A0E17] bg-rose-50 text-slate-900'
                : 'border-slate-300 text-slate-600'
            }`}
          >
            <input
              type="radio"
              name="condition"
              checked={draft.condition === c}
              onChange={() => onChange({ condition: c })}
              className="sr-only"
            />
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: CONDITION_COLORS[c] }}
              aria-hidden
            />
            {c}
          </label>
        ))}
      </div>
    </fieldset>
    {draft.condition !== 'Good' && (
      <Field label="Problem type">
        <select
          value={draft.issueType}
          onChange={(e) => onChange({ issueType: e.target.value })}
          className={inputClass}
        >
          <option value="">Not given</option>
          {/* A file can use a type that is not in the list. */}
          {[...new Set([...ISSUE_TYPES, draft.issueType])].filter(Boolean).map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
      </Field>
    )}
    <Field label="Current location">
      <input
        value={draft.location}
        onChange={(e) => onChange({ location: e.target.value })}
        className={inputClass}
      />
    </Field>
    <Field label="Note">
      <textarea
        rows={2}
        value={draft.note}
        onChange={(e) => onChange({ note: e.target.value })}
        placeholder="Needed when the condition changes"
        className={inputClass}
      />
    </Field>
  </>
);

const Fact: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <dt className="text-[11px] text-slate-500">{label}</dt>
    <dd className="font-semibold text-slate-800">{value}</dd>
  </div>
);

const FormError: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
      {message}
    </p>
  ) : null;

const ProductDetails: React.FC<{
  product: TrackedProduct;
  locations: TrackingLocation[];
  today: string;
  canUpdate: boolean;
  onClose: () => void;
  onUpdate: (update: ProductUpdateInput) => void;
}> = ({ product, locations, today, canUpdate, onClose, onUpdate }) => {
  const now = product.events[0];
  const { days, normalDays, late } = deliveryTiming(product, locations, today);
  const originName = locationName(locations, product.originId);
  const destinationName = locationName(locations, product.destinationId);
  const [draft, setDraft] = useState<CheckDraft>({
    status: now.status,
    shippedDate: product.shippedDate,
    deliveredDate: product.deliveredDate,
    condition: now.condition,
    issueType: product.issueType,
    location: now.location,
    note: '',
  });
  const [locationTyped, setLocationTyped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold font-mono-num text-slate-900">{product.id}</h2>
          <p className="text-xs text-slate-600">{product.name}</p>
          <p className="mt-1 text-xs text-slate-600">
            {originName} → {destinationName}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <StatusLabel status={now.status} />
            <ConditionBadge condition={now.condition} />
            {late && <LateBadge />}
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close product details"
          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <dl className="px-5 py-4 border-b border-slate-200 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
        <Fact label="Quantity" value={`${product.quantity.toLocaleString()} units`} />
        <Fact label="Shipment" value={product.shipmentNo || 'Not given'} />
        <Fact
          label="Shipped"
          value={product.shippedDate ? formatDate(product.shippedDate) : 'Not yet'}
        />
        <Fact
          label="Delivered"
          value={product.deliveredDate ? formatDate(product.deliveredDate) : 'Not yet'}
        />
        {days !== null && (
          <Fact
            label="Delivery time"
            value={`${days} ${days === 1 ? 'day' : 'days'}${product.deliveredDate ? '' : ' so far'}${
              normalDays === null ? '' : ` (normal ${normalDays})`
            }`}
          />
        )}
        {now.condition !== 'Good' && (
          <Fact label="Problem type" value={product.issueType || 'Not given'} />
        )}
      </dl>

      {canUpdate && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const problem = validateUpdate(now, draft, today);
            setError(problem);
            if (!problem) onUpdate({ productId: product.id, ...draft });
          }}
          className="px-5 py-4 border-b border-slate-200 space-y-3"
        >
          <h3 className="text-xs font-bold text-slate-900">Update this product</h3>
          <CheckFields
            draft={draft}
            today={today}
            onChange={(patch) => {
              if (patch.location !== undefined) setLocationTyped(true);
              setDraft((prev) => ({ ...prev, ...patch }));
            }}
            onChangeStatus={(status) =>
              setDraft((prev) => ({
                ...prev,
                status,
                ...datesForStatus(
                  status,
                  {
                    shippedDate: prev.shippedDate ?? product.shippedDate,
                    deliveredDate: prev.deliveredDate ?? product.deliveredDate,
                  },
                  today
                ),
                location: locationTyped
                  ? prev.location
                  : status === now.status
                  ? now.location
                  : defaultLocation(status, originName, destinationName),
              }))
            }
          />
          <FormError message={error} />
          <button type="submit" className={`${primaryButton} w-full`}>
            Save update
          </button>
        </form>
      )}

      <div className="px-5 py-4">
        <h3 className="text-xs font-bold text-slate-900">Update history</h3>
        <ol className="mt-3 space-y-4 border-l-2 border-slate-200 ml-1.5">
          {product.events.map((event) => (
            <li key={event.id} className="relative pl-4">
              <span
                className="absolute -left-[7px] top-1 w-3 h-3 rounded-full border-2 border-white"
                style={{ backgroundColor: CONDITION_COLORS[event.condition] }}
                aria-hidden
              />
              <div className="text-xs font-semibold text-slate-900">
                {event.status} · {event.condition}
              </div>
              <div className="text-xs text-slate-600">{event.location}</div>
              {event.changes.map((change) => (
                <div key={change} className="text-xs text-slate-600">
                  {change}
                </div>
              ))}
              {event.note && <p className="text-xs text-slate-700 mt-0.5">“{event.note}”</p>}
              <div className="text-[11px] text-slate-500">
                {formatDateTime(event.at)} · {event.by} · {event.source}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
};

const AddProductForm: React.FC<{
  products: TrackedProduct[];
  locations: TrackingLocation[];
  today: string;
  onCancel: () => void;
  onAdd: (product: NewProductInput) => void;
}> = ({ products, locations, today, onCancel, onAdd }) => {
  const plants = locations.filter((l) => l.type === 'Plant' && l.active);
  const destinations = locations.filter((l) => l.type === 'Destination' && l.active);
  const [id, setId] = useState(() => nextProductId(products));
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [shipmentNo, setShipmentNo] = useState('');
  const [originId, setOriginId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [draft, setDraft] = useState<CheckDraft>({
    status: 'Packed',
    shippedDate: null,
    deliveredDate: null,
    condition: 'Good',
    issueType: '',
    location: '',
    note: '',
  });
  const [locationTyped, setLocationTyped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggested =
    originId && destinationId
      ? defaultLocation(
          draft.status,
          locationName(locations, originId),
          locationName(locations, destinationId)
        )
      : '';
  const location = locationTyped ? draft.location : suggested;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const product = {
          ...draft,
          id,
          name,
          quantity: Number(quantity),
          shipmentNo,
          originId,
          destinationId,
          location,
        };
        const problem = validateNewProduct(products, locations, product, today);
        setError(problem);
        if (!problem) onAdd({ ...product, id: normaliseProductId(id) });
      }}
      className="px-5 py-4 space-y-3"
    >
      <h2 className="text-sm font-bold text-slate-900">Add a product</h2>
      <Field label="Product ID">
        <input value={id} onChange={(e) => setId(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Product name">
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Quantity (units in the box)">
          <input
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Shipment number (optional)">
          <input
            value={shipmentNo}
            onChange={(e) => setShipmentNo(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Sent from">
        <select value={originId} onChange={(e) => setOriginId(e.target.value)} className={inputClass}>
          <option value="">Choose a plant</option>
          {plants.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Sent to">
        <select
          value={destinationId}
          onChange={(e) => setDestinationId(e.target.value)}
          className={inputClass}
        >
          <option value="">Choose a destination</option>
          {destinations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      <CheckFields
        draft={{ ...draft, location }}
        today={today}
        onChange={(patch) => {
          if (patch.location !== undefined) setLocationTyped(true);
          setDraft((prev) => ({ ...prev, ...patch }));
        }}
        onChangeStatus={(status) =>
          setDraft((prev) => ({ ...prev, status, ...datesForStatus(status, prev, today) }))
        }
      />
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" className={`${primaryButton} flex-1`}>
          Add product
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
