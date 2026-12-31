import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type { NolakCopyBundle } from '../content/nolakCopy.types';
import {
  downloadXlsxBytes,
  exportReconciliationXlsx,
  generateSampleAccountingSheets,
  parseSpreadsheetBuffer,
  reconcileSheets,
  type MatchRow,
  type ParsedSpreadsheet,
  type ReconciliationResult,
} from '../engine/sheetEngine';
import { formatVnd } from '../engine/vnd';
import { emitNolakTrack } from '../lib/analyticsEvents';

export interface NolakSheetToolProps {
  copy: NolakCopyBundle;
}

type FilterTab = 'all' | 'exact' | 'fuzzy' | 'mismatch' | 'anomaly';

const PAGE_SIZE = 25;

function guessColumn(columns: string[], patterns: string[], fallbackIndex: number): string {
  for (const pat of patterns) {
    const found = columns.find((c) => c.toLowerCase().includes(pat));
    if (found) return found;
  }
  return columns[fallbackIndex] || columns[0] || '';
}

function guessOptionalIdColumn(columns: string[]): string {
  const found = columns.find((c) => {
    const lc = c.toLowerCase();
    return lc.includes('mã') || lc.includes('số hđ') || lc.includes('chứng từ') || lc === 'id';
  });
  return found || '';
}

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)),
    template,
  );
}

export const NolakSheetTool: React.FC<NolakSheetToolProps> = ({ copy }) => {
  const mc = copy.sheetMicrocopy;
  const tableHeadingId = useId();
  const inputARef = useRef<HTMLInputElement | null>(null);
  const inputBRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  const [fileA, setFileA] = useState<ParsedSpreadsheet | null>(null);
  const [fileB, setFileB] = useState<ParsedSpreadsheet | null>(null);
  const [dragSide, setDragSide] = useState<'A' | 'B' | null>(null);

  const [nameColA, setNameColA] = useState('');
  const [amountColA, setAmountColA] = useState('');
  const [idColA, setIdColA] = useState('');

  const [nameColB, setNameColB] = useState('');
  const [amountColB, setAmountColB] = useState('');
  const [idColB, setIdColB] = useState('');

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingText, setProcessingText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [result, setResult] = useState<ReconciliationResult | null>(null);
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);
  const [pendingScrollRowId, setPendingScrollRowId] = useState<string | null>(null);

  const applySheetMapping = (side: 'A' | 'B', columns: string[]) => {
    const nameGuess = guessColumn(
      columns,
      ['đối tượng', 'tên', 'nhà cung cấp', 'khách hàng', 'diễn giải', 'nội dung', 'name'],
      0,
    );
    const amtGuess = guessColumn(
      columns,
      ['số tiền', 'tiền', 'giá trị', 'thành tiền', 'tổng', 'amount', 'total'],
      Math.min(1, columns.length - 1),
    );
    const idGuess = guessOptionalIdColumn(columns);

    if (side === 'A') {
      setNameColA(nameGuess);
      setAmountColA(amtGuess);
      setIdColA(idGuess === nameGuess || idGuess === amtGuess ? '' : idGuess);
    } else {
      setNameColB(nameGuess);
      setAmountColB(amtGuess);
      setIdColB(idGuess === nameGuess || idGuess === amtGuess ? '' : idGuess);
    }
  };

  const handleLoadFile = async (side: 'A' | 'B', file: File | null) => {
    if (!file) return;
    setErrorMessage(null);
    setResult(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseSpreadsheetBuffer(buffer, file.name);
      if (side === 'A') {
        setFileA(parsed);
        applySheetMapping('A', parsed.columns);
      } else {
        setFileB(parsed);
        applySheetMapping('B', parsed.columns);
      }
      emitNolakTrack('file_processed_count', { tool: 'sheet', side, count: 1 });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : mc.errorExamples.corruptFile);
    }
  };

  const handleSheetChange = (side: 'A' | 'B', sheetName: string) => {
    const target = side === 'A' ? fileA : fileB;
    if (!target) return;
    const sheetData = target.sheetsData[sheetName];
    if (!sheetData || sheetData.rows.length === 0) {
      setErrorMessage(mc.errorExamples.emptyData);
      return;
    }
    setErrorMessage(null);
    setResult(null);
    const updated: ParsedSpreadsheet = {
      ...target,
      activeSheet: sheetName,
      columns: sheetData.columns,
      rows: sheetData.rows,
    };
    if (side === 'A') {
      setFileA(updated);
      applySheetMapping('A', sheetData.columns);
    } else {
      setFileB(updated);
      applySheetMapping('B', sheetData.columns);
    }
  };

  const handleRunReconcile = (
    overrideA?: ParsedSpreadsheet,
    overrideB?: ParsedSpreadsheet,
    overrideMap?: {
      nameA: string;
      amtA: string;
      idA?: string;
      nameB: string;
      amtB: string;
      idB?: string;
    },
  ) => {
    const srcA = overrideA || fileA;
    const srcB = overrideB || fileB;
    if (!srcA || !srcB) {
      setErrorMessage('Bạn hãy chọn đủ 2 bảng tính cần đối chiếu trước khi chạy so khớp.');
      return;
    }

    const nA = overrideMap?.nameA || nameColA;
    const aA = overrideMap?.amtA || amountColA;
    const iA = overrideMap?.idA !== undefined ? overrideMap.idA : idColA;
    const nB = overrideMap?.nameB || nameColB;
    const aB = overrideMap?.amtB || amountColB;
    const iB = overrideMap?.idB !== undefined ? overrideMap.idB : idColB;

    if (!nA || !aA || !nB || !aB) {
      setErrorMessage('Vui lòng chọn đủ cột tên đối tượng và cột số tiền cho cả hai bảng.');
      return;
    }

    setErrorMessage(null);
    const totalInputRows = srcA.rows.length + srcB.rows.length;
    setIsProcessing(true);
    setProcessingText(
      `Đang so khớp ${totalInputRows.toLocaleString('vi-VN')} dòng và gom tên bị lệch dấu...`,
    );

    window.setTimeout(() => {
      try {
        const res = reconcileSheets(srcA.rows, srcB.rows, {
          nameColA: nA,
          amountColA: aA,
          idColA: iA || undefined,
          nameColB: nB,
          amountColB: aB,
          idColB: iB || undefined,
          fileAName: srcA.fileName,
          fileBName: srcB.fileName,
        });
        setResult(res);
        setFilterTab('all');
        setSearchQuery('');
        setPage(1);
        emitNolakTrack('match_completed_ms', {
          tool: 'sheet',
          duration_ms: res.stats.durationMs,
          total_rows: res.stats.totalRows,
        });
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : mc.errorExamples.corruptFile);
      } finally {
        setIsProcessing(false);
        setProcessingText('');
      }
    }, 30);
  };

  const handleLoadSample = () => {
    const { fileA: sampleA, fileB: sampleB } = generateSampleAccountingSheets();
    setFileA(sampleA);
    setFileB(sampleB);
    setNameColA('Đối tượng / Nhà cung cấp');
    setAmountColA('Số tiền');
    setIdColA('Mã chứng từ');
    setNameColB('Đối tượng / Nhà cung cấp');
    setAmountColB('Số tiền');
    setIdColB('Mã chứng từ');
    emitNolakTrack('file_processed_count', { tool: 'sheet', sample: true, count: 2 });
    handleRunReconcile(sampleA, sampleB, {
      nameA: 'Đối tượng / Nhà cung cấp',
      amtA: 'Số tiền',
      idA: 'Mã chứng từ',
      nameB: 'Đối tượng / Nhà cung cấp',
      amtB: 'Số tiền',
      idB: 'Mã chứng từ',
    });
  };

  const handleReset = () => {
    setFileA(null);
    setFileB(null);
    setResult(null);
    setErrorMessage(null);
    setFilterTab('all');
    setSearchQuery('');
    setPage(1);
    setHighlightedRowId(null);
  };

  const handleExport = () => {
    if (!result) return;
    const bytes = exportReconciliationXlsx(result);
    downloadXlsxBytes(bytes, 'NOLAK_Ket_qua_doi_chieu.xlsx');
  };

  const filteredRows = useMemo<MatchRow[]>(() => {
    if (!result) return [];
    const q = searchQuery.trim().toLowerCase();
    return result.rows.filter((r) => {
      if (filterTab === 'exact' && r.status !== 'exact') return false;
      if (filterTab === 'fuzzy' && r.status !== 'fuzzy') return false;
      if (filterTab === 'mismatch' && r.status !== 'mismatch') return false;
      if (filterTab === 'anomaly' && !r.hasAnomaly) return false;
      if (!q) return true;
      return (
        r.nameA.toLowerCase().includes(q) ||
        r.nameB.toLowerCase().includes(q) ||
        (r.idA || '').toLowerCase().includes(q) ||
        (r.idB || '').toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q)
      );
    });
  }, [result, filterTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const jumpToAnomalyRow = (matchRowId?: string) => {
    if (!result || !matchRowId) return;
    const idx = result.rows.findIndex((r) => r.id === matchRowId);
    if (idx === -1) return;
    setFilterTab('all');
    setSearchQuery('');
    const targetPage = Math.floor(idx / PAGE_SIZE) + 1;
    setPage(targetPage);
    setHighlightedRowId(matchRowId);
    setPendingScrollRowId(matchRowId);
  };

  useEffect(() => {
    if (!pendingScrollRowId) return;
    const el = rowRefs.current[pendingScrollRowId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setPendingScrollRowId(null);
      window.setTimeout(() => {
        setHighlightedRowId((prev) => (prev === pendingScrollRowId ? null : prev));
      }, 2200);
    }
  }, [pendingScrollRowId, pageRows]);

  const handleDrop = (side: 'A' | 'B', e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragSide(null);
    const f = e.dataTransfer.files?.[0] || null;
    void handleLoadFile(side, f);
  };

  const renderDropZone = (side: 'A' | 'B', label: string, file: ParsedSpreadsheet | null) => {
    const inputRef = side === 'A' ? inputARef : inputBRef;
    const isDragging = dragSide === side;
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragSide(side);
        }}
        onDragLeave={() => setDragSide(null)}
        onDrop={(e) => handleDrop(side, e)}
        className={`rounded-2xl border-2 border-dashed p-5 transition-colors ${
          isDragging
            ? 'border-[#10B981] bg-[#ECFDF5]'
            : file
              ? 'border-[#A7F3D0] bg-[#ECFDF5]/60'
              : 'border-[#CBD5E1] bg-white hover:border-[#10B981]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="sr-only"
          onChange={(e) => {
            const picked = e.target.files?.[0] || null;
            void handleLoadFile(side, picked);
            e.target.value = '';
          }}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#065F46]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F172A]">{label}</h2>
              {file ? (
                <p className="text-sm font-medium text-[#065F46]">
                  {file.fileName} · {file.rows.length.toLocaleString('vi-VN')} dòng
                </p>
              ) : (
                <p className="text-xs text-[#475569]">{mc.idleDropHint}</p>
              )}
            </div>
          </div>
          {file && (
            <button
              type="button"
              onClick={() => {
                if (side === 'A') setFileA(null);
                else setFileB(null);
                setResult(null);
              }}
              aria-label={`Bỏ file ${label}`}
              className="rounded-lg p-1.5 text-[#475569] hover:bg-white hover:text-[#9F1239]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Upload className="h-4 w-4 text-[#047857]" aria-hidden="true" />
            <span>{file ? 'Đổi file khác' : 'Chọn file bảng tính'}</span>
          </button>
          <span className="text-xs text-[#475569]">Hỗ trợ .xlsx, .xls, .csv</span>
        </div>

        {file && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#A7F3D0] pt-4 sm:grid-cols-2">
            {file.sheets.length > 1 && (
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-[#065F46]">Trang tính</span>
                <select
                  value={file.activeSheet}
                  onChange={(e) => handleSheetChange(side, e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
                >
                  {file.sheets.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block">
              <span className="text-xs font-semibold text-[#334155]">Cột tên / đối tượng</span>
              <select
                value={side === 'A' ? nameColA : nameColB}
                onChange={(e) => (side === 'A' ? setNameColA(e.target.value) : setNameColB(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
              >
                {file.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#334155]">Cột số tiền (VNĐ)</span>
              <select
                value={side === 'A' ? amountColA : amountColB}
                onChange={(e) =>
                  side === 'A' ? setAmountColA(e.target.value) : setAmountColB(e.target.value)
                }
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
              >
                {file.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#334155]">
                Cột mã hóa đơn / chứng từ (tùy chọn)
              </span>
              <select
                value={side === 'A' ? idColA : idColB}
                onChange={(e) => (side === 'A' ? setIdColA(e.target.value) : setIdColB(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
              >
                <option value="">Không dùng cột mã</option>
                {file.columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>
    );
  };

  const matchedCount = result ? result.stats.exactCount + result.stats.fuzzyCount : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header strip — Touchpoint 1 (Idle) */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#A7F3D0] bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#065F46]">
            NOLAK Sheet · Đối chiếu Excel cục bộ
          </span>
          <h1 className="mt-2 font-heading text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            {mc.idleHeadline}
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            {mc.idleDropHint}. {mc.idlePrivacyNote}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="btn-emerald-bright inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Thử ngay với bộ dữ liệu mẫu</span>
          </button>
          {(fileA || fileB || result) && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F9]"
            >
              Làm mới
            </button>
          )}
        </div>
      </div>

      {/* Drop zones */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {renderDropZone('A', 'Bảng tính A (Sổ gốc / Nội bộ)', fileA)}
        {renderDropZone('B', 'Bảng tính B (Sao kê / Đối tác)', fileB)}
      </div>

      {/* Action bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleRunReconcile()}
          disabled={!fileA || !fileB || isProcessing}
          className="btn-emerald-safe inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Bắt đầu đối chiếu</span>
        </button>
      </div>

      {/* Touchpoint 2: Processing progress banner */}
      {isProcessing && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-center gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm font-medium text-[#1E3A8A]"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>{processingText || mc.processingLabel}</span>
        </div>
      )}

      {/* General input error banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3.5 text-sm text-[#9F1239]"
        >
          <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">{mc.errorTitle}</p>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Results section */}
      {result && (
        <div className="mt-8 space-y-5">
          {/* Touchpoint 4: Completion summary banner */}
          <div
            role="status"
            className="flex flex-col gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#065F46]" aria-hidden="true" />
              <div>
                <p className="font-heading text-base font-bold text-[#065F46]">
                  {formatTemplate(mc.doneHeadlineTemplate, {
                    matched: matchedCount.toLocaleString('vi-VN'),
                    total: result.stats.totalRows.toLocaleString('vi-VN'),
                  })}
                </p>
                <p className="mt-0.5 text-xs text-[#065F46]">
                  Hoàn tất ngay trên máy trong {result.stats.durationMs} mili giây · {result.fileAName} ↔{' '}
                  {result.fileBName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="btn-navy shrink-0 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{mc.doneCtaLabel}</span>
            </button>
          </div>

          {/* Touchpoint 3: Anomaly jump banner */}
          {result.anomalies.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-[#92400E]"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="flex-1">
                  <p className="font-heading text-sm font-bold">
                    {formatTemplate(mc.errorExamples.amountIssueTemplate, {
                      col: result.anomalies[0].columnName,
                      count: result.anomalies.length,
                    })}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.anomalies.slice(0, 8).map((anom, i) => (
                      <button
                        key={`${anom.side}-${anom.rowNumber}-${i}`}
                        type="button"
                        onClick={() => jumpToAnomalyRow(anom.matchRowId)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B] bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                      >
                        <span>
                          Bảng {anom.side} · Dòng {anom.rowNumber} ({anom.rawValue.replace(/^\(|\)$/g, '')})
                        </span>
                        <span className="underline">{mc.errorActionLabel}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
              <p className="text-xs font-semibold text-[#475569]">Tổng dòng rà soát</p>
              <p className="font-kpi mt-1 text-2xl font-extrabold text-[#0F172A]">
                {result.stats.totalRows.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
              <p className="text-xs font-semibold text-[#065F46]">Khớp 100%</p>
              <p className="font-kpi mt-1 text-2xl font-extrabold text-[#065F46]">
                {result.stats.exactCount.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
              <p className="text-xs font-semibold text-[#92400E]">Khớp gần đúng</p>
              <p className="font-kpi mt-1 text-2xl font-extrabold text-[#92400E]">
                {result.stats.fuzzyCount.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4">
              <p className="text-xs font-semibold text-[#9F1239]">Lỗi / Lệch</p>
              <p className="font-kpi mt-1 text-2xl font-extrabold text-[#9F1239]">
                {result.stats.mismatchCount.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-1">
              <p className="text-xs font-semibold text-[#475569]">Tổng chênh lệch tuyệt đối</p>
              <p className="font-kpi num-vnd mt-1 text-lg font-extrabold text-[#1E3A8A]">
                {formatVnd(result.stats.amountDiffTotal)}
              </p>
            </div>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lọc trạng thái dòng">
              {(
                [
                  { id: 'all', label: `Tất cả (${result.stats.totalRows})` },
                  { id: 'exact', label: `Khớp 100% (${result.stats.exactCount})` },
                  { id: 'fuzzy', label: `Khớp gần đúng (${result.stats.fuzzyCount})` },
                  { id: 'mismatch', label: `Lỗi / Lệch (${result.stats.mismatchCount})` },
                  {
                    id: 'anomaly',
                    label: `Ô tiền bất thường (${result.rows.filter((r) => r.hasAnomaly).length})`,
                  },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setFilterTab(tab.id);
                      setPage(1);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#1E3A8A] text-white'
                        : 'border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm tên, mã chứng từ..."
                aria-label="Tìm trong bảng kết quả"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          {/* Responsive data table */}
          <div>
            <h2 id={tableHeadingId} className="sr-only">
              Bảng kết quả đối chiếu chi tiết giữa {result.fileAName} và {result.fileBName}
            </h2>
            <div
              className="table-wrapper max-h-[560px]"
              tabIndex={0}
              role="region"
              aria-labelledby={tableHeadingId}
            >
              <table>
                <thead>
                  <tr>
                    <th>Trạng thái</th>
                    <th>Tên đối tượng (Bảng A)</th>
                    <th className="th-num">Số tiền A</th>
                    <th>Tên đối tượng (Bảng B)</th>
                    <th className="th-num">Số tiền B</th>
                    <th className="th-num">Chênh lệch</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-[#475569]">
                        Không tìm thấy dòng nào khớp bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((row) => {
                      const rowClass =
                        row.status === 'exact'
                          ? 'row-exact'
                          : row.status === 'fuzzy'
                            ? 'row-fuzzy'
                            : 'row-mismatch';
                      const isHighlighted = highlightedRowId === row.id;

                      return (
                        <tr
                          key={row.id}
                          ref={(el) => {
                            rowRefs.current[row.id] = el;
                          }}
                          className={`${rowClass} ${isHighlighted ? 'row-highlight-pulse' : ''}`}
                        >
                          <td data-label="Trạng thái" className="whitespace-nowrap font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                              {row.status === 'exact' && (
                                <>
                                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span>Khớp 100%</span>
                                </>
                              )}
                              {row.status === 'fuzzy' && (
                                <>
                                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span>Khớp gần đúng</span>
                                </>
                              )}
                              {row.status === 'mismatch' && (
                                <>
                                  <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  <span>Lỗi / Lệch</span>
                                </>
                              )}
                            </span>
                          </td>
                          <td data-label="Bảng A">
                            <div className="font-medium text-[#0F172A]">
                              {row.nameA || <span className="italic text-[#475569]">(Không có)</span>}
                            </div>
                            {row.idA && (
                              <div className="font-mono-nolak text-xs text-[#475569]">{row.idA}</div>
                            )}
                          </td>
                          <td
                            data-label="Số tiền A"
                            data-invalid-amount={row.amountA === null && Boolean(row.rawAmountA) ? 'true' : undefined}
                            className={
                              row.amountA === null && row.rawAmountA
                                ? 'text-right whitespace-nowrap text-xs font-semibold text-[#9F1239]'
                                : 'num-vnd font-medium'
                            }
                          >
                            {row.amountA !== null ? (
                              formatVnd(row.amountA)
                            ) : row.rawAmountA ? (
                              <span>{row.rawAmountA}</span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td data-label="Bảng B">
                            <div className="font-medium text-[#0F172A]">
                              {row.nameB || <span className="italic text-[#475569]">(Không có)</span>}
                            </div>
                            {row.idB && (
                              <div className="font-mono-nolak text-xs text-[#475569]">{row.idB}</div>
                            )}
                          </td>
                          <td
                            data-label="Số tiền B"
                            data-invalid-amount={row.amountB === null && Boolean(row.rawAmountB) ? 'true' : undefined}
                            className={
                              row.amountB === null && row.rawAmountB
                                ? 'text-right whitespace-nowrap text-xs font-semibold text-[#9F1239]'
                                : 'num-vnd font-medium'
                            }
                          >
                            {row.amountB !== null ? (
                              formatVnd(row.amountB)
                            ) : row.rawAmountB ? (
                              <span>{row.rawAmountB}</span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td data-label="Chênh lệch" className="num-vnd font-semibold">
                            {row.amountDiff !== null ? formatVnd(row.amountDiff) : '—'}
                          </td>
                          <td data-label="Ghi chú" className="text-xs leading-relaxed">
                            {row.note}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination & Totals summary */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-4 text-xs text-[#475569]">
              <span>
                Tổng tiền A:{' '}
                <strong className="num-vnd text-[#0F172A]">
                  {formatVnd(result.stats.totalAmountA)}
                </strong>
              </span>
              <span>
                Tổng tiền B:{' '}
                <strong className="num-vnd text-[#0F172A]">
                  {formatVnd(result.stats.totalAmountB)}
                </strong>
              </span>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  aria-label="Trang trước"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-[#334155]">
                  Trang {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  aria-label="Trang sau"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
