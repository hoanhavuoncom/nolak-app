import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Receipt,
  RotateCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { NolakCopyBundle } from '../content/nolakCopy.types';
import {
  ReceiptBlobRegistry,
  computeBillPdfLayout,
  convertImageToPngBytesIfNeeded,
  generateBillPdfBytes,
  generateSampleReceiptImages,
  validateReceiptImageBytes,
  type ReceiptGridMode,
} from '../engine/billEngine';
import { getEmbeddedPdfFonts } from '../engine/embeddedPdfFonts';
import { formatVnd, parseVndInput, sumVndAmounts } from '../engine/vnd';
import { emitNolakTrack } from '../lib/analyticsEvents';
import { NolakLogo } from './Logo';

export interface NolakBillToolProps {
  copy: NolakCopyBundle;
}

interface ReceiptDraftItem {
  id: string;
  fileName: string;
  label: string;
  amountText: string;
  previewUrl: string;
  bytes: Uint8Array;
  format: 'png' | 'jpeg';
  rotationDeg: 0 | 90 | 180 | 270;
}

function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)),
    template,
  );
}

function todayVi(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export const NolakBillTool: React.FC<NolakBillToolProps> = ({ copy }) => {
  const mc = copy.billMicrocopy;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const blobRegistryRef = useRef<ReceiptBlobRegistry>(new ReceiptBlobRegistry());
  const fontCacheRef = useRef<{ regular: Uint8Array; bold: Uint8Array } | null>(null);

  const [title, setTitle] = useState('Bảng kê chứng từ hóa đơn');
  const [requester, setRequester] = useState('Nguyễn Minh Anh');
  const [department, setDepartment] = useState('Phòng Hành chính – Kế toán');
  const [createdDate, setCreatedDate] = useState(todayVi());
  const [gridMode, setGridMode] = useState<ReceiptGridMode>('2x2');

  const [items, setItems] = useState<ReceiptDraftItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  const [doneNotice, setDoneNotice] = useState<string | null>(null);
  const [previewPageIndex, setPreviewPageIndex] = useState(0);

  // Guarantee complete Blob URL revocation when leaving the tool or unmounting
  useEffect(() => {
    const registry = blobRegistryRef.current;
    return () => {
      registry.revokeAll();
    };
  }, []);

  const layout = useMemo(() => computeBillPdfLayout(items.length, gridMode), [items.length, gridMode]);

  useEffect(() => {
    if (previewPageIndex >= layout.pages.length) {
      setPreviewPageIndex(Math.max(0, layout.pages.length - 1));
    }
  }, [layout.pages.length, previewPageIndex]);

  const parsedAmounts = useMemo(() => {
    return items.map((item) => parseVndInput(item.amountText));
  }, [items]);

  const invalidAmountCount = useMemo(
    () => parsedAmounts.filter((res) => !res.ok && itemTextNotEmpty(res.reason)).length,
    [parsedAmounts],
  );

  function itemTextNotEmpty(reason: 'empty' | 'invalid_chars' | 'nan'): boolean {
    return reason === 'empty' || reason === 'invalid_chars' || reason === 'nan';
  }

  const totalVnd = useMemo(() => {
    const nums = parsedAmounts.filter((r): r is { ok: true; value: number } => r.ok).map((r) => r.value);
    return sumVndAmounts(nums);
  }, [parsedAmounts]);

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setErrorMessages([]);
    setDoneNotice(null);
    const errors: string[] = [];
    const added: ReceiptDraftItem[] = [];

    for (const file of files) {
      try {
        const rawBytes = new Uint8Array(await file.arrayBuffer());
        const validation = validateReceiptImageBytes(rawBytes, file.name, file.type);
        if (!validation.ok) {
          errors.push(`${file.name}: ${validation.message}`);
          continue;
        }
        const converted = await convertImageToPngBytesIfNeeded(file, rawBytes, validation.format);
        const safeCopy = new Uint8Array(converted.bytes.byteLength);
        safeCopy.set(converted.bytes);
        const previewBlob = new Blob([safeCopy], {
          type: converted.format === 'png' ? 'image/png' : 'image/jpeg',
        });
        const previewUrl = blobRegistryRef.current.create(previewBlob);

        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          label: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          amountText: '',
          previewUrl,
          bytes: converted.bytes,
          format: converted.format,
          rotationDeg: 0,
        });
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : mc.errorExamples.corruptFile}`,
        );
      }
    }

    if (errors.length > 0) setErrorMessages(errors);
    if (added.length > 0) {
      setItems((prev) => [...prev, ...added]);
      emitNolakTrack('file_processed_count', { tool: 'bill', count: added.length });
    }
  };

  const handleCreateSamples = async () => {
    setErrorMessages([]);
    setDoneNotice(null);
    setIsProcessing(true);
    try {
      const samples = await generateSampleReceiptImages();
      const added: ReceiptDraftItem[] = samples.map((s, idx) => ({
        id: `sample-${Date.now()}-${idx}`,
        fileName: s.fileName,
        label: s.label,
        amountText: s.amount.toLocaleString('vi-VN'),
        previewUrl: blobRegistryRef.current.create(s.blob),
        bytes: s.bytes,
        format: s.format,
        rotationDeg: 0,
      }));
      setItems((prev) => [...prev, ...added]);
      emitNolakTrack('file_processed_count', { tool: 'bill', sample: true, count: added.length });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemove = (id: string) => {
    setItems((prev) => {
      const found = prev.find((it) => it.id === id);
      if (found) blobRegistryRef.current.revoke(found.previewUrl);
      return prev.filter((it) => it.id !== id);
    });
    setDoneNotice(null);
  };

  const handleClearAll = () => {
    blobRegistryRef.current.revokeAll();
    setItems([]);
    setErrorMessages([]);
    setDoneNotice(null);
    setPreviewPageIndex(0);
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleRotate = (id: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              rotationDeg: (((it.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270),
            }
          : it,
      ),
    );
  };

  const loadLocalFonts = async () => {
    if (fontCacheRef.current) return fontCacheRef.current;
    try {
      fontCacheRef.current = await getEmbeddedPdfFonts();
      return fontCacheRef.current;
    } catch {
      throw new Error('Không tải được bộ phông tiếng Việt nội bộ để xuất bản in.');
    }
  };

  const handleExportPdf = async () => {
    if (items.length === 0) {
      setErrorMessages([mc.errorExamples.emptyData]);
      return;
    }

    setErrorMessages([]);
    setDoneNotice(null);
    setIsProcessing(true);

    try {
      const fonts = await loadLocalFonts();
      const receipts = items.map((it, idx) => {
        const parsed = parsedAmounts[idx];
        return {
          id: it.id,
          label: it.label,
          amount: parsed.ok ? parsed.value : null,
          bytes: it.bytes,
          format: it.format,
          rotationDeg: it.rotationDeg,
        };
      });

      const pdfBytes = await generateBillPdfBytes(
        {
          title,
          requester,
          department,
          createdDate,
          gridMode,
          receipts,
        },
        fonts.regular,
        fonts.bold,
      );

      const safePdf = new Uint8Array(pdfBytes.byteLength);
      safePdf.set(pdfBytes);
      const pdfBlob = new Blob([safePdf], { type: 'application/pdf' });
      const url = URL.createObjectURL(pdfBlob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `NOLAK_Bang_ke_hoa_don_${gridMode}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      setDoneNotice(
        formatTemplate(mc.doneHeadlineTemplate, {
          count: items.length,
          pages: layout.pages.length,
        }),
      );
      emitNolakTrack('pdf_exported', {
        tool: 'bill',
        receipt_count: items.length,
        page_count: layout.pages.length,
        grid_mode: gridMode,
      });
    } catch (err) {
      setErrorMessages([
        err instanceof Error ? err.message : 'Chưa xuất được file PDF. Vui lòng thử lại.',
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const activePreviewPage = layout.pages[previewPageIndex] || layout.pages[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header strip — Touchpoint 1 (Idle) */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#BFDBFE] bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1E3A8A]">
            NOLAK Bill · Xếp hóa đơn A4 trình ký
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
            onClick={() => void handleCreateSamples()}
            disabled={isProcessing}
            className="btn-navy inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Tạo 4 hóa đơn mẫu</span>
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] hover:bg-[#F1F5F9]"
            >
              Xóa hết
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: controls & receipt list */}
        <div className="space-y-5 lg:col-span-7">
          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-[#2563EB] bg-[#EFF6FF]'
                : 'border-[#CBD5E1] bg-white hover:border-[#2563EB]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp,.heic,.heif"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) void handleFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1E3A8A]">
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-3 font-heading text-base font-bold text-[#0F172A]">
              {mc.idleDropHint}
            </p>
            <p className="mt-1 text-xs text-[#475569]">
              Hỗ trợ ảnh JPG, PNG, WebP (tự cảnh báo nếu chọn nhầm ảnh HEIC từ iPhone).
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-navy mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>Chọn nhiều ảnh hóa đơn</span>
            </button>
          </div>

          {/* Touchpoint 3: Errors & amount warning */}
          {errorMessages.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4 text-sm text-[#9F1239]"
            >
              <div className="flex items-start gap-2.5">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold">{mc.errorTitle}</p>
                  {errorMessages.map((msg, i) => (
                    <p key={i}>{msg}</p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {items.length > 0 && invalidAmountCount > 0 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {formatTemplate(mc.errorExamples.amountIssueTemplate, {
                  count: invalidAmountCount,
                })}
              </span>
            </div>
          )}

          {/* Touchpoint 2: Processing */}
          {isProcessing && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm font-medium text-[#1E3A8A]"
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>{mc.processingLabel}</span>
            </div>
          )}

          {/* Touchpoint 4: Done */}
          {doneNotice && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#065F46]"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{doneNotice}</span>
            </div>
          )}

          {/* Form metadata */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <h2 className="font-heading text-base font-bold text-[#0F172A]">
              Thông tin đầu bảng kê
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-[#334155]">Tiêu đề chứng từ</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#334155]">Người đề nghị</span>
                <input
                  type="text"
                  value={requester}
                  onChange={(e) => setRequester(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#334155]">Bộ phận</span>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-[#334155]">Ngày lập</span>
                <input
                  type="text"
                  value={createdDate}
                  onChange={(e) => setCreatedDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <fieldset>
                <legend className="text-xs font-semibold text-[#334155]">Số ảnh mỗi trang A4</legend>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(['2x2', '2x3'] as ReceiptGridMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setGridMode(mode)}
                      className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                        gridMode === mode
                          ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                          : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {mode === '2x2' ? 'Lưới 2×2 (4 ảnh)' : 'Lưới 2×3 (6 ảnh)'}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </div>

          {/* Receipt items list */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h2 className="font-heading text-base font-bold text-[#0F172A]">
                Danh sách hóa đơn ({items.length})
              </h2>
              <div className="text-right">
                <span className="text-xs text-[#475569]">Tổng cộng: </span>
                <span className="num-vnd font-kpi text-lg font-extrabold text-[#1E3A8A]">
                  {formatVnd(totalVnd)}
                </span>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#475569]">
                <Receipt className="mx-auto h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
                <p className="mt-2">Chưa có ảnh hóa đơn nào. Hãy thả ảnh hoặc bấm tạo 4 hóa đơn mẫu.</p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {items.map((item, idx) => {
                  const parsed = parsedAmounts[idx];
                  const showAmtWarn = item.amountText.trim() !== '' && !parsed.ok;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center"
                    >
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#CBD5E1] bg-white">
                        <img
                          src={item.previewUrl}
                          alt={item.label}
                          className="max-h-full max-w-full object-contain transition-transform"
                          style={{ transform: `rotate(${item.rotationDeg}deg)` }}
                        />
                      </div>

                      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                        <label className="block sm:col-span-7">
                          <span className="text-[11px] font-semibold text-[#475569]">
                            #{idx + 1} Tên / nội dung chứng từ
                          </span>
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((it) => (it.id === item.id ? { ...it, label: val } : it)),
                              );
                            }}
                            className="mt-0.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-sm text-[#0F172A]"
                          />
                        </label>
                        <label className="block sm:col-span-5">
                          <span className="text-[11px] font-semibold text-[#475569]">
                            Số tiền (VNĐ)
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="VD: 180.000"
                            value={item.amountText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((it) =>
                                  it.id === item.id ? { ...it, amountText: val } : it,
                                ),
                              );
                            }}
                            className={`num-vnd mt-0.5 w-full rounded-lg border bg-white px-2.5 py-1.5 text-sm ${
                              showAmtWarn
                                ? 'border-[#E11D48] text-[#9F1239]'
                                : 'border-[#CBD5E1] text-[#0F172A]'
                            }`}
                          />
                          {showAmtWarn && (
                            <span className="mt-0.5 block text-[11px] text-[#9F1239]">
                              Chưa đọc được số tiền hợp lệ
                            </span>
                          )}
                        </label>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => handleMove(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Đưa chứng từ ${idx + 1} lên trên`}
                          className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(idx, 1)}
                          disabled={idx === items.length - 1}
                          aria-label={`Đưa chứng từ ${idx + 1} xuống dưới`}
                          className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRotate(item.id)}
                          aria-label={`Xoay ảnh ${idx + 1} 90 độ`}
                          className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#334155] hover:bg-[#F1F5F9]"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          aria-label={`Xóa chứng từ ${idx + 1}`}
                          className="rounded-lg border border-[#FECDD3] bg-white p-1.5 text-[#9F1239] hover:bg-[#FFF1F2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
              <div className="text-xs text-[#475569]">
                Dự kiến <strong>{layout.pages.length}</strong> trang A4 · Lề đóng gáy 20mm
              </div>
              <button
                type="button"
                onClick={() => void handleExportPdf()}
                disabled={items.length === 0 || isProcessing}
                className="btn-navy inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{mc.doneCtaLabel}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Visual A4 Print Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                  Xem trước khung giấy A4
                </h2>
                <p className="text-[11px] text-[#475569]">
                  Không đóng dấu chéo đè ảnh · Chân trang đơn sắc 10mm
                </p>
              </div>
              {layout.pages.length > 1 && (
                <div className="flex items-center gap-1">
                  {layout.pages.map((p) => (
                    <button
                      key={p.pageIndex}
                      type="button"
                      onClick={() => setPreviewPageIndex(p.pageIndex)}
                      className={`rounded-md px-2 py-1 text-xs font-bold ${
                        previewPageIndex === p.pageIndex
                          ? 'bg-[#1E3A8A] text-white'
                          : 'bg-[#F1F5F9] text-[#334155]'
                      }`}
                    >
                      T{p.pageIndex + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Aspect-correct A4 frame */}
            <div
              className="relative mx-auto w-full overflow-hidden rounded-lg border border-[#CBD5E1] bg-white shadow-sm"
              style={{ aspectRatio: '210 / 297' }}
            >
              {/* 20mm binding margin guide */}
              <div
                className="pointer-events-none absolute inset-y-0 left-0 border-r border-dashed border-[#93C5FD] bg-[#EFF6FF]/45"
                style={{ width: `${(20 / 210) * 100}%` }}
                aria-hidden="true"
              >
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 origin-center whitespace-nowrap text-[8px] font-semibold text-[#1E3A8A]">
                  Lề đóng gáy 20mm
                </span>
              </div>

              {/* Page Header */}
              <div
                className="absolute"
                style={{
                  left: `${(20 / 210) * 100}%`,
                  right: `${(12 / 210) * 100}%`,
                  top: `${(12 / 297) * 100}%`,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-heading text-[10px] font-extrabold text-[#1E3A8A]">
                      {activePreviewPage.isFirstPage
                        ? title || 'Bảng kê chứng từ hóa đơn'
                        : `${title || 'Bảng kê chứng từ hóa đơn'} (Tiếp theo)`}
                    </div>
                    {activePreviewPage.isFirstPage && (
                      <div className="mt-0.5 truncate text-[7px] text-[#475569]">
                        {requester} · {department} · {createdDate}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 text-[7px] text-[#64748B]">
                    Trang {activePreviewPage.pageIndex + 1}/{layout.pages.length}
                  </span>
                </div>
                {activePreviewPage.isFirstPage && (
                  <div className="mt-1 flex items-center justify-between rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-[7px]">
                    <span className="font-semibold text-[#0F172A]">
                      {items.length} chứng từ
                    </span>
                    <span className="num-vnd font-bold text-[#1E3A8A]">
                      {formatVnd(totalVnd)}
                    </span>
                  </div>
                )}
              </div>

              {/* Receipt cells placed by exact layout math (convert bottom-left yMm to CSS bottom%) */}
              {activePreviewPage.cells.map((cell) => {
                const item = items[cell.index];
                const parsed = parsedAmounts[cell.index];
                if (!item) return null;
                return (
                  <div
                    key={item.id}
                    className="absolute flex flex-col overflow-hidden rounded-[2px] border border-[#CBD5E1] bg-white"
                    style={{
                      left: `${(cell.xMm / 210) * 100}%`,
                      bottom: `${(cell.yMm / 297) * 100}%`,
                      width: `${(cell.widthMm / 210) * 100}%`,
                      height: `${(cell.heightMm / 297) * 100}%`,
                    }}
                  >
                    <div className="flex flex-1 items-center justify-center overflow-hidden p-1">
                      <img
                        src={item.previewUrl}
                        alt={item.label}
                        className="max-h-full max-w-full object-contain"
                        style={{ transform: `rotate(${item.rotationDeg}deg)` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1 border-t border-[#CBD5E1] px-1 py-0.5 text-[6px]">
                      <span className="truncate text-[#334155]">
                        #{cell.index + 1} {item.label}
                      </span>
                      <span className="num-vnd shrink-0 font-bold text-[#0F172A]">
                        {parsed?.ok ? formatVnd(parsed.value) : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Signature block on last page (y: 30mm..56mm) */}
              {activePreviewPage.isLastPage && (
                <div
                  className="absolute grid grid-cols-3 border-t border-[#CBD5E1] pt-1 text-center"
                  style={{
                    left: `${(20 / 210) * 100}%`,
                    right: `${(12 / 210) * 100}%`,
                    bottom: `${(30 / 297) * 100}%`,
                    height: `${(26 / 297) * 100}%`,
                  }}
                >
                  {['Người lập biểu', 'Kế toán kiểm tra', 'Phê duyệt'].map((sig) => (
                    <div key={sig} className="flex flex-col justify-between px-1 pb-0.5">
                      <div>
                        <div className="text-[7px] font-bold text-[#0F172A]">{sig}</div>
                        <div className="text-[5.5px] text-[#64748B]">(Ký, ghi rõ họ tên)</div>
                      </div>
                      <div className="mx-2 border-b border-[#CBD5E1]" />
                    </div>
                  ))}
                </div>
              )}

              {/* Gap indicator (20mm clearance between signature and footer) */}
              {activePreviewPage.isLastPage && (
                <div
                  className="pointer-events-none absolute flex items-center justify-center border-r border-dotted border-[#94A3B8]/50 text-[6px] text-[#64748B]"
                  style={{
                    left: `${(20 / 210) * 100}%`,
                    right: `${(12 / 210) * 100}%`,
                    bottom: `${(10 / 297) * 100}%`,
                    height: `${(20 / 297) * 100}%`,
                  }}
                  aria-hidden="true"
                >
                  <span className="rounded bg-[#F8FAFC] px-1">Khoảng cách an toàn 20mm</span>
                </div>
              )}

              {/* Monochrome footer strip (0..10mm) */}
              <div
                className="absolute bottom-0 flex items-center gap-1 border-t border-[#CBD5E1] text-[#64748B]"
                style={{
                  left: `${(20 / 210) * 100}%`,
                  right: `${(12 / 210) * 100}%`,
                  height: `${(10 / 297) * 100}%`,
                }}
              >
                <NolakLogo variant="mono" size={7} className="shrink-0" />
                <span className="whitespace-nowrap text-[5.2px] sm:text-[6px] font-normal leading-none">
                  Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
