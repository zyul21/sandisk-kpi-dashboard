import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { type NormalDays, checkTargetValues } from '../domain/targets';
import type { TrackingLocation, TrackingTargets } from '../domain/types';

const TARGET_FIELDS: { key: keyof TrackingTargets; label: string }[] = [
  { key: 'minGoodPct', label: 'Good: at least' },
  { key: 'maxDamagedPct', label: 'Damaged: no more than' },
  { key: 'maxMissingPct', label: 'Missing: no more than' },
  { key: 'minOnTimePct', label: 'On time: at least' },
];

interface KpiTargetsPanelProps {
  targets: TrackingTargets;
  locations: TrackingLocation[];
  canEdit: boolean;
  onSave: (targets: TrackingTargets, normalDays: NormalDays) => string | null;
}

export const KpiTargetsPanel: React.FC<KpiTargetsPanelProps> = ({
  targets,
  locations,
  canEdit,
  onSave,
}) => {
  const destinations = locations.filter((l) => l.type === 'Destination' && l.active);
  const saved = {
    ...Object.fromEntries(TARGET_FIELDS.map(({ key }) => [key, String(targets[key])])),
    ...Object.fromEntries(destinations.map((d) => [d.id, String(d.normalDays ?? '')])),
  } as Record<string, string>;
  const [draft, setDraft] = useState(saved);

  // An empty percentage is not a number. Empty days mean that they are not set.
  const newTargets = Object.fromEntries(
    TARGET_FIELDS.map(({ key }) => [key, draft[key].trim() ? Number(draft[key]) : NaN])
  ) as unknown as TrackingTargets;
  const newNormalDays: NormalDays = Object.fromEntries(
    destinations.map((d) => [d.id, draft[d.id].trim() ? Number(draft[d.id]) : null])
  );
  const problem = checkTargetValues(newTargets, newNormalDays);
  const changed = Object.keys(saved).some((key) => draft[key].trim() !== saved[key]);

  const input = (key: string, label: string, unit: string) => (
    <label key={key} className="flex items-center justify-between gap-3 text-xs text-slate-700">
      {label}
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          min={0}
          step="any"
          value={draft[key]}
          disabled={!canEdit}
          onChange={(e) => setDraft((prev) => ({ ...prev, [key]: e.target.value }))}
          className="w-20 text-right font-mono-num text-xs px-2 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#4A0E17] disabled:bg-slate-50 disabled:text-slate-600"
        />
        <span className="w-7">{unit}</span>
      </span>
    </label>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSave(newTargets, newNormalDays);
      }}
      className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs"
    >
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 text-[#E1251B]" aria-hidden />
        KPI Targets and Normal Delivery Days
      </h2>
      <p className="text-xs text-slate-500">
        A product is late when it takes longer than the normal days.
        {!canEdit && ' Only a Manager can change these numbers.'}
      </p>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-3">
        <div className="space-y-3">{TARGET_FIELDS.map(({ key, label }) => input(key, label, '%'))}</div>
        <div className="space-y-3">{destinations.map((d) => input(d.id, d.name, 'days'))}</div>
      </div>
      {canEdit && (
        <>
          {problem && (
            <p role="alert" className="mt-3 text-xs text-red-700">
              {problem}
            </p>
          )}
          <button
            type="submit"
            disabled={problem !== null || !changed}
            className="mt-4 px-4 py-2 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Save
          </button>
        </>
      )}
    </form>
  );
};
