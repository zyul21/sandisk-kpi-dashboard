import React from 'react';
import { CheckCircle2, Clock, PackageCheck, PackageOpen, SearchX, TriangleAlert, Truck } from 'lucide-react';
import type { DeliveryStatus, ProductCondition } from '../types/tracking';

/** Chart colours, checked so that colour-blind users can tell them apart. */
export const CONDITION_COLORS: Record<ProductCondition, string> = {
  Good: '#0F9D8A',
  Damaged: '#E08A00',
  Missing: '#C0262D',
};

export const LATE_COLOR = '#5B5BD6';

export const STATUS_COLORS: Record<DeliveryStatus, string> = {
  Packed: '#CF8A86',
  'In Transit': '#A8433F',
  Delivered: '#4A0E17',
};

const CONDITION_STYLE: Record<ProductCondition, string> = {
  Good: 'bg-teal-50 text-teal-800 border-teal-200',
  Damaged: 'bg-amber-50 text-amber-900 border-amber-300',
  Missing: 'bg-red-50 text-red-800 border-red-200',
};

const CONDITION_ICON = { Good: CheckCircle2, Damaged: TriangleAlert, Missing: SearchX };
const STATUS_ICON = { Packed: PackageOpen, 'In Transit': Truck, Delivered: PackageCheck };

export const ConditionBadge: React.FC<{ condition: ProductCondition }> = ({ condition }) => {
  const Icon = CONDITION_ICON[condition];
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${CONDITION_STYLE[condition]}`}
    >
      <Icon className="w-3 h-3" aria-hidden />
      {condition}
    </span>
  );
};

export const LateBadge: React.FC = () => (
  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap bg-indigo-50 text-indigo-800 border-indigo-200">
    <Clock className="w-3 h-3" aria-hidden />
    Late
  </span>
);

export const StatusLabel: React.FC<{ status: DeliveryStatus }> = ({ status }) => {
  const Icon = STATUS_ICON[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
      <Icon className="w-3.5 h-3.5 text-[#4A0E17]" aria-hidden />
      {status}
    </span>
  );
};
