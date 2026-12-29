import React, { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Download, PackagePlus, TriangleAlert, Upload } from 'lucide-react';
import { downloadCsv } from '../../shared/download';
import type { ProductImportResult } from '../import/importProducts';
import { OPTIONAL_COLUMNS, PRODUCT_CSV_TEMPLATE, REQUIRED_COLUMNS } from '../import/productFile';

interface ProductUploadProps {
  canUpload: boolean;
  lastResult: ProductImportResult | null;
  onUploadFile: (file: File) => Promise<void>;
  onShowDashboard: () => void;
}

export const ProductUpload: React.FC<ProductUploadProps> = ({
  canUpload,
  lastResult,
  onUploadFile,
  onShowDashboard,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const uploadFirst = async (files: FileList | null) => {
    if (files?.[0]) await onUploadFile(files[0]);
    // Lets the user choose the same file again after correcting it.
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <PackagePlus className="w-4 h-4 text-[#E1251B]" aria-hidden />
            Product Tracking Upload
          </h2>
          <p className="text-xs text-slate-500">
            Add new products or update existing ones from a CSV or Excel file
          </p>
        </div>
        <button
          onClick={() => downloadCsv(PRODUCT_CSV_TEMPLATE, 'product_tracking_sample.csv')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden />
          Sample file
        </button>
      </div>

      {canUpload ? (
        <>
          <button
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void uploadFirst(e.dataTransfer.files);
            }}
            className={`w-full border-2 border-dashed rounded-xl px-6 py-7 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#E1251B] bg-rose-50'
                : 'border-slate-300 bg-slate-50 hover:border-[#4A0E17]'
            }`}
          >
            <Upload className="w-7 h-7 mx-auto text-[#4A0E17] mb-2" aria-hidden />
            <span className="block text-xs font-bold text-slate-800">
              Drop a CSV or Excel file here, or click to choose one
            </span>
            <span className="block text-[11px] text-slate-500 mt-1">
              Needed columns: {REQUIRED_COLUMNS.join(', ')}
            </span>
            <span className="block text-[11px] text-slate-500">
              Optional: {OPTIONAL_COLUMNS.join(', ')}
            </span>
            <span className="block text-[11px] text-slate-500 mt-1">
              The two dates decide the status. Leave a date empty when it has not happened yet.
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            aria-label="Product file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => void uploadFirst(e.target.files)}
            className="hidden"
          />
        </>
      ) : (
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
          Only a System Admin or an Engineer can upload files.
        </p>
      )}

      {lastResult && <UploadResult result={lastResult} onShowDashboard={onShowDashboard} />}
    </section>
  );
};

const UploadResult: React.FC<{ result: ProductImportResult; onShowDashboard: () => void }> = ({
  result,
  onShowDashboard,
}) => {
  const { fileName, added, updated, unchanged, rejected, ignoredColumns, fileError } = result;
  const accepted = added + updated + unchanged;
  const tone =
    fileError || accepted === 0
      ? 'bg-red-50 border-red-200 text-red-900'
      : rejected.length > 0
      ? 'bg-amber-50 border-amber-300 text-amber-950'
      : 'bg-teal-50 border-teal-200 text-teal-900';
  const Icon = fileError || rejected.length > 0 ? TriangleAlert : CheckCircle2;

  return (
    <div role="status" className={`border rounded-lg px-4 py-3 text-xs ${tone}`}>
      <p className="font-semibold flex items-center gap-2">
        <Icon className="w-4 h-4 shrink-0" aria-hidden />
        {fileError
          ? `${fileName} was not uploaded. ${fileError}`
          : `${fileName}: ${added} added, ${updated} updated, ${unchanged} unchanged, ${rejected.length} rejected.`}
      </p>
      {rejected.length > 0 && (
        <ul className="mt-2 pl-6 list-disc space-y-0.5 max-h-48 overflow-y-auto">
          {rejected.map((r) => (
            <li key={r.row}>
              Row {r.row} ({r.productId}): {r.reason}
            </li>
          ))}
        </ul>
      )}
      {ignoredColumns.length > 0 && (
        <p className="mt-2 pl-6">Columns that were not used: {ignoredColumns.join(', ')}</p>
      )}
      {accepted > 0 && (
        <button
          onClick={onShowDashboard}
          className="mt-3 ml-6 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-[#4A0E17] text-white hover:bg-[#33080F] cursor-pointer"
        >
          See the KPI Dashboard
          <ArrowRight className="w-3.5 h-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
};
