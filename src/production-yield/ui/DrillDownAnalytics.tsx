import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Factory,
  Layers,
  PackageCheck,
  PackageX,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { Plant } from '../../shared/plants';
import { computeKpiSummary, getDefectRag, getYieldRag } from '../domain/kpis';
import type {
  DrillDownSelection,
  FGStatus,
  FGUnit,
  ProductionBatch,
  ProductionLine,
} from '../domain/types';
import { ragBadgeClasses, ragLabel } from './rag';

interface DrillDownAnalyticsProps {
  plants: Plant[];
  lines: ProductionLine[];
  batches: ProductionBatch[];
  fgUnits: FGUnit[];
  selection: DrillDownSelection;
  onChangeSelection: (next: DrillDownSelection) => void;
  onInvestigateWithAi: (prompt: string) => void;
  onUpdateFgStatus: (fgId: string, status: FGStatus) => void;
  canReleaseFgUnits: boolean;
}

export const DrillDownAnalytics: React.FC<DrillDownAnalyticsProps> = ({
  plants,
  lines,
  batches,
  fgUnits,
  selection,
  onChangeSelection,
  onInvestigateWithAi,
  onUpdateFgStatus,
  canReleaseFgUnits,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [fgStatusFilter, setFgStatusFilter] = useState<FGStatus | 'ALL'>('ALL');

  const selectedPlant = plants.find((p) => p.id === selection.plantId) ?? null;
  const selectedLine = lines.find((l) => l.id === selection.lineId) ?? null;
  const selectedBatch = batches.find((b) => b.id === selection.batchId) ?? null;
  const selectedFg = fgUnits.find((u) => u.fgId === selection.fgId) ?? null;

  // Determine current hierarchy level (1=Plant, 2=Line, 3=Batch, 4=FG ID)
  const level = selectedBatch ? 4 : selectedLine ? 3 : selectedPlant ? 2 : 1;

  const plantLines = useMemo(
    () => lines.filter((l) => !selectedPlant || l.plantId === selectedPlant.id),
    [lines, selectedPlant]
  );

  const lineBatches = useMemo(
    () =>
      batches.filter(
        (b) =>
          (!selectedPlant || b.plantId === selectedPlant.id) &&
          (!selectedLine || b.lineId === selectedLine.id)
      ),
    [batches, selectedPlant, selectedLine]
  );

  const batchFgUnits = useMemo(() => {
    return fgUnits.filter((u) => {
      if (selectedBatch && u.batchId !== selectedBatch.id) return false;
      if (!selectedBatch && selectedLine && u.lineId !== selectedLine.id) return false;
      if (!selectedBatch && !selectedLine && selectedPlant && u.plantId !== selectedPlant.id)
        return false;
      if (fgStatusFilter !== 'ALL' && u.status !== fgStatusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          u.fgId.toLowerCase().includes(q) ||
          u.productSku.toLowerCase().includes(q) ||
          (u.defectCode ?? '').toLowerCase().includes(q) ||
          (u.rootCauseTag ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [fgUnits, selectedBatch, selectedLine, selectedPlant, fgStatusFilter, searchQuery]);

  const statusBadge = (status: FGStatus) => {
    switch (status) {
      case 'PASSED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'HOLD':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'BLOCKED':
        return 'bg-red-50 text-red-700 border-red-200';
    }
  };

  return (
    <div className="space-y-5">
      {/* 4-Level Breadcrumb Bar + Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Level {level}/4:
          </span>
          <button
            onClick={() =>
              onChangeSelection({ plantId: null, lineId: null, batchId: null, fgId: null })
            }
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
              level === 1
                ? 'bg-[#4A0E17] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Plants
          </button>

          {selectedPlant && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                onClick={() =>
                  onChangeSelection({
                    plantId: selectedPlant.id,
                    lineId: null,
                    batchId: null,
                    fgId: null,
                  })
                }
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  level === 2
                    ? 'bg-[#4A0E17] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {selectedPlant.name}
              </button>
            </>
          )}

          {selectedLine && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                onClick={() =>
                  onChangeSelection({
                    plantId: selectedLine.plantId,
                    lineId: selectedLine.id,
                    batchId: null,
                    fgId: null,
                  })
                }
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  level === 3
                    ? 'bg-[#4A0E17] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {selectedLine.name}
              </button>
            </>
          )}

          {selectedBatch && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="px-2.5 py-1 rounded-md font-semibold bg-[#4A0E17] text-white font-mono-num">
                {selectedBatch.id} (FG IDs)
              </span>
            </>
          )}
        </div>

        {/* Search & Quick FG Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Plant, Batch, FG ID..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-[#4A0E17] w-56"
            />
          </div>
          {level === 4 && (
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <SlidersHorizontal className="w-3 h-3 text-slate-500 mx-1.5" />
              {(['ALL', 'BLOCKED', 'HOLD', 'PASSED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setFgStatusFilter(st)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    fgStatusFilter === st
                      ? 'bg-[#4A0E17] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LEVEL 1: PLANTS */}
      {level === 1 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plants
            .filter(
              (p) =>
                !searchQuery.trim() ||
                p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                p.id.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((plant) => {
              const pBatches = batches.filter((b) => b.plantId === plant.id);
              const s = computeKpiSummary(pBatches);
              const yRag = getYieldRag(s.yieldPct);
              const dRag = getDefectRag(s.defectRate);
              const pLinesCount = lines.filter((l) => l.plantId === plant.id).length;

              return (
                <button
                  key={plant.id}
                  onClick={() =>
                    onChangeSelection({
                      plantId: plant.id,
                      lineId: null,
                      batchId: null,
                      fgId: null,
                    })
                  }
                  className="text-left bg-white border border-slate-200 hover:border-[#4A0E17] rounded-xl p-5 shadow-2xs transition-all hover:shadow-md cursor-pointer group"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-rose-50 text-[#4A0E17] flex items-center justify-center">
                        <Factory className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900 group-hover:text-[#4A0E17]">
                          {plant.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {plant.location} · {plant.erpCode} / {plant.mesSystem}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${ragBadgeClasses(
                        yRag
                      )}`}
                    >
                      {ragLabel(yRag)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">Yield %</div>
                      <div className="text-base font-bold font-mono-num text-slate-900">
                        {s.yieldPct}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">Defect</div>
                      <div
                        className={`text-base font-bold font-mono-num ${
                          dRag === 'RED' ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {s.defectRate}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">FG Blocked</div>
                      <div className="text-base font-bold font-mono-num text-[#E1251B]">
                        {s.fgBlockedCount}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {pLinesCount} Lines · {s.batchCount} Active Batches
                    </span>
                    <span className="font-semibold text-[#4A0E17] group-hover:translate-x-0.5 transition-transform">
                      Drill into Lines →
                    </span>
                  </div>
                </button>
              );
            })}
        </div>
      )}

      {/* LEVEL 2: LINES */}
      {level === 2 && selectedPlant && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plantLines
            .filter(
              (l) =>
                !searchQuery.trim() ||
                l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                l.id.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((line) => {
              const lBatches = batches.filter((b) => b.lineId === line.id);
              const s = computeKpiSummary(lBatches);
              const dRag = getDefectRag(s.defectRate);

              return (
                <button
                  key={line.id}
                  onClick={() =>
                    onChangeSelection({
                      plantId: selectedPlant.id,
                      lineId: line.id,
                      batchId: null,
                      fgId: null,
                    })
                  }
                  className={`text-left bg-white border rounded-xl p-5 shadow-2xs transition-all hover:shadow-md cursor-pointer group ${
                    dRag === 'RED'
                      ? 'border-red-300 bg-red-50/20'
                      : 'border-slate-200 hover:border-[#4A0E17]'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#4A0E17] flex items-center justify-center">
                        <Cpu className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{line.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {line.processType} · {line.machineCount} machines
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${ragBadgeClasses(
                        dRag
                      )}`}
                    >
                      Risk {s.avgRiskScore}/100
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">Yield %</div>
                      <div className="text-base font-bold font-mono-num text-slate-900">
                        {s.yieldPct}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">Defect</div>
                      <div
                        className={`text-base font-bold font-mono-num ${
                          dRag === 'RED' ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {s.defectRate}%
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 uppercase">FG Blocked</div>
                      <div className="text-base font-bold font-mono-num text-[#E1251B]">
                        {s.fgBlockedCount}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Target ≥ {line.targetYieldPct}% · {s.batchCount} batches</span>
                    <span className="font-semibold text-[#4A0E17]">Drill into Batches →</span>
                  </div>
                </button>
              );
            })}
        </div>
      )}

      {/* LEVEL 3: BATCHES */}
      {level === 3 && selectedLine && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#E1251B]" />
              <h3 className="text-sm font-bold text-slate-900">
                Batches on {selectedLine.name} ({lineBatches.length})
              </h3>
            </div>
            <button
              onClick={() =>
                onInvestigateWithAi(`Why is defect rate high on ${selectedLine.name}?`)
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              Ask AI RCA about {selectedLine.id}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left font-semibold py-2.5 px-4">Batch ID</th>
                  <th className="text-left font-semibold py-2.5 px-4">Product SKU</th>
                  <th className="text-left font-semibold py-2.5 px-4">Shift / Operator</th>
                  <th className="text-right font-semibold py-2.5 px-4">Total Units</th>
                  <th className="text-right font-semibold py-2.5 px-4">Yield %</th>
                  <th className="text-right font-semibold py-2.5 px-4">Defect Rate</th>
                  <th className="text-right font-semibold py-2.5 px-4">FG Blocked</th>
                  <th className="text-left font-semibold py-2.5 px-4">Calibration</th>
                  <th className="text-right font-semibold py-2.5 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lineBatches
                  .filter(
                    (b) =>
                      !searchQuery.trim() ||
                      b.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      b.productFamily.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((batch) => (
                    <tr key={batch.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-bold font-mono-num text-slate-900">
                        {batch.id}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{batch.productFamily}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {batch.shift} · {batch.operator}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        {batch.totalUnits.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold">
                        {batch.yieldPct}%
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          batch.defectRate > 3 ? 'text-red-600' : 'text-slate-700'
                        }`}
                      >
                        {batch.defectRate}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-[#E1251B]">
                        {batch.fgBlockedCount}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            batch.calibrationStatus === 'Calibrated'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {batch.calibrationStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() =>
                            onChangeSelection({
                              plantId: batch.plantId,
                              lineId: batch.lineId,
                              batchId: batch.id,
                              fgId: null,
                            })
                          }
                          className="text-xs font-semibold text-[#4A0E17] hover:underline cursor-pointer"
                        >
                          Inspect FG IDs →
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LEVEL 4: INDIVIDUAL FG ID RECORDS + INSPECTOR */}
      {level === 4 && selectedBatch && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Individual FG Unit Traceability · Batch {selectedBatch.id}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {selectedBatch.productFamily} · {selectedBatch.shift} · Operator:{' '}
                  {selectedBatch.operator} · Total Blocked in Lot: {selectedBatch.fgBlockedCount}
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-700">
                Showing {batchFgUnits.length} sampled FG IDs
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left font-semibold py-2.5 px-4">FG ID</th>
                    <th className="text-left font-semibold py-2.5 px-4">Status</th>
                    <th className="text-left font-semibold py-2.5 px-4">Defect Code</th>
                    <th className="text-left font-semibold py-2.5 px-4">Machine</th>
                    <th className="text-left font-semibold py-2.5 px-4">Root Cause Tag</th>
                    <th className="text-right font-semibold py-2.5 px-4">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batchFgUnits.map((unit) => (
                    <tr
                      key={unit.fgId}
                      onClick={() =>
                        onChangeSelection({ ...selection, fgId: unit.fgId })
                      }
                      className={`cursor-pointer transition-colors ${
                        selectedFg?.fgId === unit.fgId
                          ? 'bg-rose-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-bold font-mono-num text-slate-900">
                        {unit.fgId}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge(
                            unit.status
                          )}`}
                        >
                          {unit.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-slate-700">
                        {unit.defectCode ?? '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num text-slate-600">
                        {unit.machineId}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {unit.rootCauseTag ?? 'Nominal Pass'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#4A0E17]">
                        Details
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* FG Unit Inspector Card */}
          <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
            {selectedFg ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      FG Unit Record
                    </div>
                    <h4 className="text-lg font-bold font-mono-num text-slate-900">
                      {selectedFg.fgId}
                    </h4>
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full border ${statusBadge(
                      selectedFg.status
                    )}`}
                  >
                    {selectedFg.status}
                  </span>
                </div>

                <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Product SKU</span>
                    <span className="font-semibold text-slate-800">{selectedFg.productSku}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Machine ID</span>
                    <span className="font-mono-num font-semibold text-slate-800">
                      {selectedFg.machineId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Defect Code</span>
                    <span className="font-mono-num font-semibold text-[#E1251B]">
                      {selectedFg.defectCode ?? 'None'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category</span>
                    <span className="font-semibold text-slate-800">
                      {selectedFg.defectCategory ?? 'Nominal'}
                    </span>
                  </div>
                </div>

                {selectedFg.blockedReason ? (
                  <div className="bg-red-50/70 border border-red-200 rounded-lg p-3.5 text-xs space-y-1.5">
                    <div className="font-bold text-red-900 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-[#E1251B]" />
                      Blocked / Hold Reason
                    </div>
                    <p className="text-red-800 leading-relaxed">{selectedFg.blockedReason}</p>
                    <p className="text-[11px] text-red-700 pt-1">
                      <strong>Root Cause Tag:</strong> {selectedFg.rootCauseTag}
                    </p>
                  </div>
                ) : (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 text-xs flex items-center gap-2 text-emerald-800">
                    <PackageCheck className="w-4 h-4 shrink-0" />
                    Unit passed all automated test gates and is cleared for shipment.
                  </div>
                )}

                <div className="pt-2 space-y-2">
                  {canReleaseFgUnits && selectedFg.status !== 'PASSED' && (
                    <button
                      onClick={() => onUpdateFgStatus(selectedFg.fgId, 'PASSED')}
                      className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Release FG Unit after QA Re-Inspection
                    </button>
                  )}
                  <button
                    onClick={() =>
                      onInvestigateWithAi(
                        `Why is ${selectedFg.fgId} on ${selectedFg.lineId} flagged with ${
                          selectedFg.defectCode ?? 'yield drop'
                        }?`
                      )
                    }
                    className="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-4 h-4" />
                    Run AI Root Cause Query
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 text-slate-400">
                <PackageX className="w-10 h-10 mb-2 text-slate-300" />
                <div className="text-xs font-semibold text-slate-600">
                  Select any FG ID row
                </div>
                <p className="text-[11px] mt-1 max-w-52">
                  Click an FG unit on the left to inspect defect codes, blocked inventory reasons, or release holds.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
