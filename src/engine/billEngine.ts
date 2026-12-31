import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, rgb, type PDFImage } from 'pdf-lib';
import { formatVnd, sumVndAmounts } from './vnd';

export const MM_TO_PT = 72 / 25.4;

// Official NOLAK 32x32 N+K vector paths (never altered)
const NOLAK_PATH_N = 'M4 4 H10 V17 L18 4 H24 V28 H18 V15 L10 28 H4 Z';
const NOLAK_PATH_K1 = 'M21 16 L28 6 H22.5 L17.5 13.5 Z';
const NOLAK_PATH_K2 = 'M21 16 L28 26 H22.5 L17.5 18.5 Z';

export type ReceiptGridMode = '2x2' | '2x3';

export type ReceiptImageValidation =
  | { ok: true; format: 'png' | 'jpeg' | 'webp' }
  | { ok: false; code: 'heic' | 'empty' | 'corrupt'; message: string };

export interface PdfLayoutCell {
  index: number;
  pageIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface PdfLayoutPage {
  pageIndex: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  cells: PdfLayoutCell[];
}

export interface BillPdfLayout {
  pageWidthMm: 210;
  pageHeightMm: 297;
  leftMarginMm: 20;
  topMarginMm: 12;
  rightMarginMm: 12;
  footerHeightMm: 10;
  signatureToFooterGapMm: 20;
  signatureHeightMm: 26;
  signatureBottomMm: 30;
  hasOverlayWatermark: false;
  footerFontSizePt: 7.5;
  footerColorHex: '#64748B';
  footerText: 'Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn';
  gridMode: ReceiptGridMode;
  pages: PdfLayoutPage[];
}

export interface BillReceiptInput {
  id: string;
  label: string;
  amount: number | null;
  bytes: Uint8Array;
  format: 'png' | 'jpeg';
  rotationDeg?: 0 | 90 | 180 | 270;
}

export interface GenerateBillPdfInput {
  title: string;
  requester: string;
  department: string;
  createdDate: string;
  gridMode: ReceiptGridMode;
  receipts: BillReceiptInput[];
}

export interface SampleReceiptItem {
  fileName: string;
  label: string;
  amount: number;
  bytes: Uint8Array;
  blob: Blob;
  format: 'png';
}

/**
 * Tracks Blob URLs created for receipt previews and guarantees complete revocation
 * on removal or component unmount to avoid leaking receipt images in browser memory.
 */
export class ReceiptBlobRegistry {
  private readonly activeUrls = new Set<string>();

  create(blob: Blob): string {
    const url = URL.createObjectURL(blob);
    this.activeUrls.add(url);
    return url;
  }

  revoke(url: string): void {
    if (this.activeUrls.has(url)) {
      this.activeUrls.delete(url);
      URL.revokeObjectURL(url);
    }
  }

  revokeAll(): void {
    for (const url of this.activeUrls) {
      URL.revokeObjectURL(url);
    }
    this.activeUrls.clear();
  }

  getActiveCount(): number {
    return this.activeUrls.size;
  }
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  if (bytes.length < start + len) return '';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'hevm',
  'hevs',
  'mif1',
  'msf1',
]);

/**
 * Inspect raw file bytes, extension, and MIME type to detect empty, HEIC/HEIF,
 * or corrupted image files before loading into Canvas or pdf-lib.
 */
export function validateReceiptImageBytes(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string,
): ReceiptImageValidation {
  if (!bytes || bytes.byteLength === 0) {
    return {
      ok: false,
      code: 'empty',
      message: 'File ảnh này đang trống. Vui lòng chọn lại ảnh hóa đơn khác.',
    };
  }

  const lowerName = (fileName || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  const hasHeicExt = lowerName.endsWith('.heic') || lowerName.endsWith('.heif');
  const hasHeicMime = lowerMime.includes('heic') || lowerMime.includes('heif');

  // Detect ISO BMFF HEIC/HEIF container magic bytes
  const boxType = readAscii(bytes, 4, 4);
  const majorBrand = readAscii(bytes, 8, 4).toLowerCase();
  if (hasHeicExt || hasHeicMime || (boxType === 'ftyp' && HEIC_BRANDS.has(majorBrand))) {
    return {
      ok: false,
      code: 'heic',
      message:
        'Ảnh định dạng iPhone (HEIC) chưa được hỗ trợ trực tiếp. Hãy đổi sang JPG hoặc PNG trước khi thả vào.',
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, format: 'png' };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, format: 'jpeg' };
  }

  // WebP: RIFF....WEBP
  if (bytes.length >= 12 && readAscii(bytes, 0, 4) === 'RIFF' && readAscii(bytes, 8, 4) === 'WEBP') {
    return { ok: true, format: 'webp' };
  }

  return {
    ok: false,
    code: 'corrupt',
    message: 'Ảnh này bị hỏng hoặc không đúng định dạng JPG, PNG, WebP. Bạn hãy chọn lại ảnh rõ nét khác.',
  };
}

/**
 * Pure geometry calculator for A4 portrait receipt compilation (origin bottom-left in mm).
 * Guarantees 20mm binding left margin, 10mm bottom monochrome footer, 20mm gap above footer
 * for the 3-column signature block on the final page, and zero diagonal overlays.
 */
export function computeBillPdfLayout(receiptCount: number, gridMode: ReceiptGridMode): BillPdfLayout {
  const pageWidthMm = 210 as const;
  const pageHeightMm = 297 as const;
  const leftMarginMm = 20 as const;
  const topMarginMm = 12 as const;
  const rightMarginMm = 12 as const;
  const footerHeightMm = 10 as const;
  const signatureToFooterGapMm = 20 as const;
  const signatureHeightMm = 26 as const;
  const signatureBottomMm = 30 as const; // footer (10mm) + gap (20mm)

  const cols = 2;
  const rowsPerPage = gridMode === '2x3' ? 3 : 2;
  const perPage = cols * rowsPerPage;
  const totalPages = Math.max(1, Math.ceil(Math.max(0, receiptCount) / perPage));

  const usableWidthMm = pageWidthMm - leftMarginMm - rightMarginMm; // 178mm
  const colGapMm = 6;
  const cellWidthMm = (usableWidthMm - colGapMm) / cols; // 86mm
  const rowGapMm = gridMode === '2x3' ? 5 : 6;

  const pages: PdfLayoutPage[] = [];

  for (let p = 0; p < totalPages; p++) {
    const isFirstPage = p === 0;
    const isLastPage = p === totalPages - 1;

    // Header height reserved from topMarginMm downward
    const headerReserveMm = isFirstPage ? 30 : 14;
    const gridTopMm = pageHeightMm - topMarginMm - headerReserveMm;
    const gridBottomMm = isLastPage
      ? signatureBottomMm + signatureHeightMm + 5 // 61mm from bottom -> clear of signature block
      : footerHeightMm + 6; // 16mm from bottom -> clear of footer strip

    const usableHeightMm = gridTopMm - gridBottomMm;
    const cellHeightMm = (usableHeightMm - rowGapMm * (rowsPerPage - 1)) / rowsPerPage;

    const cells: PdfLayoutCell[] = [];
    const startIdx = p * perPage;
    const endIdx = Math.min(receiptCount, startIdx + perPage);

    for (let idx = startIdx; idx < endIdx; idx++) {
      const local = idx - startIdx;
      const col = local % cols;
      const row = Math.floor(local / cols);
      const xMm = leftMarginMm + col * (cellWidthMm + colGapMm);
      const yTopMm = gridTopMm - row * (cellHeightMm + rowGapMm);
      const yMm = yTopMm - cellHeightMm;
      cells.push({
        index: idx,
        pageIndex: p,
        xMm,
        yMm,
        widthMm: cellWidthMm,
        heightMm: cellHeightMm,
      });
    }

    pages.push({
      pageIndex: p,
      isFirstPage,
      isLastPage,
      cells,
    });
  }

  return {
    pageWidthMm,
    pageHeightMm,
    leftMarginMm,
    topMarginMm,
    rightMarginMm,
    footerHeightMm,
    signatureToFooterGapMm,
    signatureHeightMm,
    signatureBottomMm,
    hasOverlayWatermark: false,
    footerFontSizePt: 7.5,
    footerColorHex: '#64748B',
    footerText: 'Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn',
    gridMode,
    pages,
  };
}

function truncateText(
  text: string,
  maxWidthPt: number,
  font: { widthOfTextAtSize: (s: string, size: number) => number },
  sizePt: number,
): string {
  if (!text) return '';
  if (font.widthOfTextAtSize(text, sizePt) <= maxWidthPt) return text;
  let clipped = text;
  while (clipped.length > 1 && font.widthOfTextAtSize(`${clipped}…`, sizePt) > maxWidthPt) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

/**
 * Rotate image bytes via offscreen Canvas when rotationDeg != 0 (browser only).
 * Falls back to original bytes in non-DOM environments.
 */
async function rotateImageBytesInBrowser(
  bytes: Uint8Array,
  format: 'png' | 'jpeg',
  rotationDeg: 0 | 90 | 180 | 270,
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpeg' }> {
  if (!rotationDeg || typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
    return { bytes, format };
  }
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], { type: format === 'png' ? 'image/png' : 'image/jpeg' });
  const bitmap = await createImageBitmap(blob);
  const swap = rotationDeg === 90 || rotationDeg === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? bitmap.height : bitmap.width;
  canvas.height = swap ? bitmap.width : bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return { bytes, format };
  }
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  bitmap.close();

  const outBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!outBlob) return { bytes, format };
  const ab = await outBlob.arrayBuffer();
  return { bytes: new Uint8Array(ab), format: 'png' };
}

/**
 * Convert WebP (or any browser-decodable image) to PNG bytes for pdf-lib embedding.
 */
export async function convertImageToPngBytesIfNeeded(
  file: File,
  rawBytes: Uint8Array,
  format: 'png' | 'jpeg' | 'webp',
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpeg' }> {
  if (format === 'png' || format === 'jpeg') {
    return { bytes: rawBytes, format };
  }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Trình duyệt không đủ bộ nhớ để chuyển đổi ảnh này.');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!pngBlob) {
    throw new Error('Không thể xử lý ảnh WebP này. Hãy đổi sang JPG hoặc PNG rồi thử lại.');
  }
  return { bytes: new Uint8Array(await pngBlob.arrayBuffer()), format: 'png' };
}

/**
 * Generate a printable A4 PDF compilation locally using pdf-lib + fontkit
 * with embedded Unicode LiberationSans fonts, crisp aspect-ratio preserved receipts,
 * 20mm binding margin, 3-column signature block, and a single monochrome N+K footer strip.
 */
export async function generateBillPdfBytes(
  input: GenerateBillPdfInput,
  fontBytesRegular: Uint8Array,
  fontBytesBold: Uint8Array,
): Promise<Uint8Array> {
  const layout = computeBillPdfLayout(input.receipts.length, input.gridMode);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const fontRegular = await pdfDoc.embedFont(fontBytesRegular, { subset: true });
  const fontBold = await pdfDoc.embedFont(fontBytesBold, { subset: true });

  const pageWidthPt = layout.pageWidthMm * MM_TO_PT;
  const pageHeightPt = layout.pageHeightMm * MM_TO_PT;
  const leftMarginPt = layout.leftMarginMm * MM_TO_PT;
  const rightMarginPt = layout.rightMarginMm * MM_TO_PT;
  const contentWidthPt = pageWidthPt - leftMarginPt - rightMarginPt;

  const navy = rgb(30 / 255, 58 / 255, 138 / 255); // #1E3A8A
  const textPrimary = rgb(15 / 255, 23 / 255, 42 / 255); // #0F172A
  const textSecondary = rgb(51 / 255, 65 / 255, 85 / 255); // #334155
  const footerGray = rgb(100 / 255, 116 / 255, 139 / 255); // #64748B
  const borderSlate = rgb(203 / 255, 213 / 255, 225 / 255); // #CBD5E1
  const subtleBg = rgb(248 / 255, 250 / 255, 252 / 255); // #F8FAFC

  const validAmounts = input.receipts
    .map((r) => r.amount)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const totalVnd = sumVndAmounts(validAmounts);
  const totalVndStr = formatVnd(totalVnd);

  // Pre-embed images once
  const embeddedImages: PDFImage[] = [];
  for (const r of input.receipts) {
    const processed = r.rotationDeg
      ? await rotateImageBytesInBrowser(r.bytes, r.format, r.rotationDeg)
      : { bytes: r.bytes, format: r.format };
    const img =
      processed.format === 'png'
        ? await pdfDoc.embedPng(processed.bytes)
        : await pdfDoc.embedJpg(processed.bytes);
    embeddedImages.push(img);
  }

  for (const pagePlan of layout.pages) {
    const page = pdfDoc.addPage([pageWidthPt, pageHeightPt]);

    // Header section
    const topY = (layout.pageHeightMm - layout.topMarginMm) * MM_TO_PT;
    if (pagePlan.isFirstPage) {
      page.drawText(input.title || 'Bảng kê chứng từ hóa đơn', {
        x: leftMarginPt,
        y: topY - 14,
        size: 13.5,
        font: fontBold,
        color: navy,
      });

      const metaLine = `Người đề nghị: ${input.requester || '—'}   |   Bộ phận: ${
        input.department || '—'
      }   |   Ngày lập: ${input.createdDate || '—'}`;
      page.drawText(truncateText(metaLine, contentWidthPt, fontRegular, 8.5), {
        x: leftMarginPt,
        y: topY - 29,
        size: 8.5,
        font: fontRegular,
        color: textSecondary,
      });

      // Summary bar
      const barY = topY - 58;
      page.drawRectangle({
        x: leftMarginPt,
        y: barY,
        width: contentWidthPt,
        height: 22,
        color: subtleBg,
        borderColor: borderSlate,
        borderWidth: 0.75,
      });

      page.drawText(`Tổng số hóa đơn: ${input.receipts.length} chứng từ`, {
        x: leftMarginPt + 8,
        y: barY + 7.5,
        size: 8.5,
        font: fontBold,
        color: textPrimary,
      });

      const totalLabel = `Tổng cộng: ${totalVndStr}`;
      const totalWidth = fontBold.widthOfTextAtSize(totalLabel, 9.5);
      page.drawText(totalLabel, {
        x: leftMarginPt + contentWidthPt - 8 - totalWidth,
        y: barY + 7.2,
        size: 9.5,
        font: fontBold,
        color: navy,
      });

      // Thin divider
      page.drawLine({
        start: { x: leftMarginPt, y: barY - 8 },
        end: { x: leftMarginPt + contentWidthPt, y: barY - 8 },
        thickness: 0.5,
        color: borderSlate,
      });
    } else {
      const compactTitle = `${input.title || 'Bảng kê chứng từ hóa đơn'} (Tiếp theo)`;
      page.drawText(truncateText(compactTitle, contentWidthPt - 70, fontBold, 10), {
        x: leftMarginPt,
        y: topY - 12,
        size: 10,
        font: fontBold,
        color: navy,
      });
      page.drawLine({
        start: { x: leftMarginPt, y: topY - 20 },
        end: { x: leftMarginPt + contentWidthPt, y: topY - 20 },
        thickness: 0.5,
        color: borderSlate,
      });
    }

    // Page counter top-right
    const pageBadge = `Trang ${pagePlan.pageIndex + 1}/${layout.pages.length}`;
    const badgeW = fontRegular.widthOfTextAtSize(pageBadge, 8);
    page.drawText(pageBadge, {
      x: leftMarginPt + contentWidthPt - badgeW,
      y: topY - 12,
      size: 8,
      font: fontRegular,
      color: footerGray,
    });

    // Draw receipts inside their computed cells (no overlay watermarks)
    for (const cell of pagePlan.cells) {
      const receipt = input.receipts[cell.index];
      const img = embeddedImages[cell.index];
      const xPt = cell.xMm * MM_TO_PT;
      const yPt = cell.yMm * MM_TO_PT;
      const wPt = cell.widthMm * MM_TO_PT;
      const hPt = cell.heightMm * MM_TO_PT;

      // Outer cell border
      page.drawRectangle({
        x: xPt,
        y: yPt,
        width: wPt,
        height: hPt,
        color: rgb(1, 1, 1),
        borderColor: borderSlate,
        borderWidth: 0.75,
      });

      const pad = 6;
      const captionStripH = 26;
      const imgBoxX = xPt + pad;
      const imgBoxY = yPt + captionStripH + 2;
      const imgBoxW = wPt - pad * 2;
      const imgBoxH = Math.max(10, hPt - captionStripH - pad - 2);

      // Fit image while preserving natural aspect ratio
      const scale = Math.min(imgBoxW / img.width, imgBoxH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = imgBoxX + (imgBoxW - drawW) / 2;
      const drawY = imgBoxY + (imgBoxH - drawH) / 2;

      page.drawImage(img, {
        x: drawX,
        y: drawY,
        width: drawW,
        height: drawH,
      });

      // Subtle caption divider
      page.drawLine({
        start: { x: xPt, y: yPt + captionStripH },
        end: { x: xPt + wPt, y: yPt + captionStripH },
        thickness: 0.5,
        color: borderSlate,
      });

      // Index + label on left, formatted VND right-aligned
      const amtStr =
        typeof receipt.amount === 'number' && Number.isFinite(receipt.amount)
          ? formatVnd(receipt.amount)
          : '—';
      const amtWidth = fontBold.widthOfTextAtSize(amtStr, 7.5);
      const maxLabelW = Math.max(30, wPt - pad * 2 - amtWidth - 8);
      const captionLabel = truncateText(
        `#${cell.index + 1} ${receipt.label || 'Hóa đơn'}`,
        maxLabelW,
        fontRegular,
        7.5,
      );

      page.drawText(captionLabel, {
        x: xPt + pad,
        y: yPt + 10,
        size: 7.5,
        font: fontRegular,
        color: textSecondary,
      });

      page.drawText(amtStr, {
        x: xPt + wPt - pad - amtWidth,
        y: yPt + 10,
        size: 7.5,
        font: fontBold,
        color: textPrimary,
      });
    }

    // 3-column signature block on last page (y: 30mm..56mm -> 20mm above 10mm footer)
    if (pagePlan.isLastPage) {
      const sigBottomPt = layout.signatureBottomMm * MM_TO_PT;
      const sigHeightPt = layout.signatureHeightMm * MM_TO_PT;
      const sigTopPt = sigBottomPt + sigHeightPt;
      const colW = contentWidthPt / 3;

      // Subtle framing rule across signature top
      page.drawLine({
        start: { x: leftMarginPt, y: sigTopPt },
        end: { x: leftMarginPt + contentWidthPt, y: sigTopPt },
        thickness: 0.5,
        color: borderSlate,
      });

      const titles = ['Người lập biểu', 'Kế toán kiểm tra', 'Phê duyệt'];
      const hints = ['(Ký, ghi rõ họ tên)', '(Ký, ghi rõ họ tên)', '(Ký, ghi rõ họ tên)'];

      for (let i = 0; i < 3; i++) {
        const cx = leftMarginPt + i * colW + colW / 2;
        const tW = fontBold.widthOfTextAtSize(titles[i], 8.5);
        page.drawText(titles[i], {
          x: cx - tW / 2,
          y: sigTopPt - 14,
          size: 8.5,
          font: fontBold,
          color: textPrimary,
        });

        const hW = fontRegular.widthOfTextAtSize(hints[i], 7);
        page.drawText(hints[i], {
          x: cx - hW / 2,
          y: sigTopPt - 24,
          size: 7,
          font: fontRegular,
          color: footerGray,
        });

        // Signature baseline at sigBottomPt + 4pt
        page.drawLine({
          start: { x: leftMarginPt + i * colW + 18, y: sigBottomPt + 4 },
          end: { x: leftMarginPt + (i + 1) * colW - 18, y: sigBottomPt + 4 },
          thickness: 0.5,
          color: borderSlate,
        });
      }
    }

    // Monochrome footer strip (y: 0..10mm) on EVERY page
    const footerHeightPt = layout.footerHeightMm * MM_TO_PT;
    page.drawLine({
      start: { x: leftMarginPt, y: footerHeightPt },
      end: { x: leftMarginPt + contentWidthPt, y: footerHeightPt },
      thickness: 0.5,
      color: borderSlate,
    });

    const footerCenterY = footerHeightPt / 2;
    const iconSizePt = 8;
    const iconScale = iconSizePt / 32;
    // pdf-lib drawSvgPath uses top-left origin with Y downward relative to (x, y)
    const iconX = leftMarginPt;
    const iconTopY = footerCenterY + iconSizePt / 2;

    page.drawSvgPath(NOLAK_PATH_N, {
      x: iconX,
      y: iconTopY,
      scale: iconScale,
      color: footerGray,
      opacity: 1,
    });
    page.drawSvgPath(NOLAK_PATH_K1, {
      x: iconX,
      y: iconTopY,
      scale: iconScale,
      color: footerGray,
      opacity: 0.6,
    });
    page.drawSvgPath(NOLAK_PATH_K2, {
      x: iconX,
      y: iconTopY,
      scale: iconScale,
      color: footerGray,
      opacity: 0.6,
    });

    page.drawText(layout.footerText, {
      x: iconX + iconSizePt + 4.5,
      y: footerCenterY - 2.6,
      size: layout.footerFontSizePt,
      font: fontRegular,
      color: footerGray,
    });
  }

  return pdfDoc.save();
}

/**
 * Generate 4 crisp Vietnamese sample receipt PNG images on Canvas (client-side).
 */
export async function generateSampleReceiptImages(): Promise<SampleReceiptItem[]> {
  const samples = [
    {
      fileName: 'hoa-don-taxi-xanh-sm.png',
      label: 'Taxi Xanh SM công tác',
      vendor: 'CTY CP DI CHUYỂN XANH GSM',
      code: 'HD-SM-09218',
      date: '28/12/2026',
      lines: [
        ['Quãng đường: Quận 1 → Tân Sơn Nhất', '165.000 ₫'],
        ['Phụ phí cầu đường', '15.000 ₫'],
      ],
      total: 180000,
      accent: '#0E7490',
    },
    {
      fileName: 'hoa-don-tiep-khach.png',
      label: 'Tiếp khách trưa dự án',
      vendor: 'NHÀ HÀNG CƠM NIÊU SÀI GÒN',
      code: 'HD-NK-44102',
      date: '29/12/2026',
      lines: [
        ['Set menu tiếp khách (4 khách)', '1.120.000 ₫'],
        ['Nước uống & VAT 8%', '176.000 ₫'],
      ],
      total: 1296000,
      accent: '#B45309',
    },
    {
      fileName: 'hoa-don-van-phong-pham.png',
      label: 'Văn phòng phẩm tháng 12',
      vendor: 'VPP HỒNG HÀ CHI NHÁNH 3',
      code: 'HD-VPP-8821',
      date: '30/12/2026',
      lines: [
        ['Giấy in A4 Double A (5 ream)', '425.000 ₫'],
        ['Bút ký, bìa hồ sơ & kẹp bướm', '215.000 ₫'],
      ],
      total: 640000,
      accent: '#1E3A8A',
    },
    {
      fileName: 'hoa-don-giao-hang-nhanh.png',
      label: 'Cước gửi hồ sơ hợp đồng',
      vendor: 'GIAO HÀNG NHANH EXPRESS',
      code: 'HD-GHN-3109',
      date: '30/12/2026',
      lines: [
        ['Gửi nhanh HCM → Hà Nội (0,8 kg)', '95.000 ₫'],
        ['Phí đảm bảo chứng từ gốc', '35.000 ₫'],
      ],
      total: 130000,
      accent: '#047857',
    },
  ];

  const items: SampleReceiptItem[] = [];

  for (const s of samples) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 460;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // Paper background
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Receipt card
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.fillRect(28, 24, 584, 412);
    ctx.strokeRect(28, 24, 584, 412);

    // Top accent bar
    ctx.fillStyle = s.accent;
    ctx.fillRect(28, 24, 584, 14);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(s.vendor, 56, 86);

    ctx.fillStyle = '#475569';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Số chứng từ: ${s.code}`, 56, 120);
    ctx.fillText(`Ngày lập: ${s.date}`, 390, 120);

    // Dashed divider
    ctx.strokeStyle = '#94A3B8';
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(56, 146);
    ctx.lineTo(584, 146);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#1E293B';
    ctx.font = '18px sans-serif';
    let y = 198;
    for (const [desc, price] of s.lines) {
      ctx.textAlign = 'left';
      ctx.fillText(desc, 56, y);
      ctx.textAlign = 'right';
      ctx.fillText(price, 584, y);
      y += 46;
    }

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(56, 290);
    ctx.lineTo(584, 290);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TỔNG THANH TOÁN', 56, 336);
    ctx.textAlign = 'right';
    ctx.fillStyle = s.accent;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(formatVnd(s.total), 584, 338);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '14px sans-serif';
    ctx.fillText('Hóa đơn mẫu dùng để thử nghiệm trên NOLAK Bill (không phải chứng từ thật).', 56, 398);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (!blob) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    items.push({
      fileName: s.fileName,
      label: s.label,
      amount: s.total,
      bytes,
      blob,
      format: 'png',
    });
  }

  return items;
}
