import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PDFArray, PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MM_TO_PT,
  ReceiptBlobRegistry,
  computeBillPdfLayout,
  generateBillPdfBytes,
  validateReceiptImageBytes,
  type BillReceiptInput,
  type ReceiptGridMode,
} from '../engine/billEngine';
import { sumVndAmounts } from '../engine/vnd';

const BANNED_TECH_TERMS = /Error\s*422|\bParse\b|\bNaN\b|\bLevenshtein\b|\bUpload\b/i;
const FONTS_DIR = path.resolve(process.cwd(), 'public/fonts');

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return new Uint8Array(Buffer.concat([lenBuf, crcInput, crcBuf]));
}

/**
 * Build a valid solid-color RGB PNG image of given dimensions using node:zlib.
 */
function createValidPngBytes(width: number, height: number, rgb: [number, number, number]): Uint8Array {
  const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = 1 + width * 3;
  const raw = Buffer.alloc(rowStride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 3;
      raw[px] = rgb[0];
      raw[px + 1] = rgb[1];
      raw[px + 2] = rgb[2];
    }
  }
  const compressed = new Uint8Array(zlib.deflateSync(raw));
  return new Uint8Array(
    Buffer.concat([
      signature,
      pngChunk('IHDR', new Uint8Array(ihdr)),
      pngChunk('IDAT', compressed),
      pngChunk('IEND', new Uint8Array(0)),
    ]),
  );
}

function makeIsoBmffHeicBytes(brand: string): Uint8Array {
  const buf = new Uint8Array(24);
  buf[3] = 24;
  buf.set(Buffer.from('ftyp', 'ascii'), 4);
  buf.set(Buffer.from(brand, 'ascii'), 8);
  return buf;
}

function decodePageContentStream(pdfDoc: PDFDocument, pageIndex: number): string {
  const page = pdfDoc.getPage(pageIndex);
  const contents = page.node.lookup(PDFName.of('Contents'));
  const collectStream = (obj: unknown): string => {
    if (obj instanceof PDFRawStream) {
      const raw = obj.getContents();
      const filter = obj.dict.lookup(PDFName.of('Filter'));
      if (filter && filter.toString().includes('FlateDecode')) {
        return zlib.inflateSync(Buffer.from(raw)).toString('latin1');
      }
      return Buffer.from(raw).toString('latin1');
    }
    return '';
  };

  if (contents instanceof PDFRawStream) {
    return collectStream(contents);
  }
  if (contents instanceof PDFArray) {
    const parts: string[] = [];
    for (let i = 0; i < contents.size(); i++) {
      parts.push(collectStream(pdfDoc.context.lookup(contents.get(i))));
    }
    return parts.join('\n');
  }
  return '';
}

function loadFonts(): { regular: Uint8Array; bold: Uint8Array } {
  return {
    regular: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, 'LiberationSans-Regular.ttf'))),
    bold: new Uint8Array(fs.readFileSync(path.join(FONTS_DIR, 'LiberationSans-Bold.ttf'))),
  };
}

describe('billEngine.ts — Cộng tổng tiền VNĐ chính xác tuyệt đối', () => {
  it('cộng hàng trăm triệu / hàng tỷ cùng giá trị null và 0 không sai số', () => {
    const receipts: Array<{ amount: number | null }> = [
      { amount: 850_000_000 },
      { amount: 2_345_678_901 },
      { amount: null },
      { amount: 0 },
      { amount: 9_654_321_099 },
      { amount: 150_000_000 },
    ];
    const valid = receipts
      .map((r) => r.amount)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

    expect(sumVndAmounts(valid)).toBe(13_000_000_000);
  });
});

describe('billEngine.ts — Kiểm tra ảnh lỗi / HEIC (validateReceiptImageBytes)', () => {
  it('phát hiện file ảnh rỗng', () => {
    const res = validateReceiptImageBytes(new Uint8Array(0), 'hoa-don.png', 'image/png');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('empty');
      expect(res.message).not.toMatch(BANNED_TECH_TERMS);
    }
  });

  it('chặn HEIC/HEIF theo extension, MIME type và ISO BMFF magic bytes (ngay cả khi đổi đuôi .jpg)', () => {
    const dummy = new Uint8Array([0x00, 0x00, 0x00, 0x01]);
    const cases = [
      { bytes: dummy, name: 'IMG_001.HEIC', mime: '' },
      { bytes: dummy, name: 'IMG_002.heif', mime: '' },
      { bytes: dummy, name: 'IMG_003.bin', mime: 'image/heic' },
      { bytes: dummy, name: 'IMG_004.bin', mime: 'image/heif' },
      { bytes: makeIsoBmffHeicBytes('heic'), name: 'renamed-fake.jpg', mime: 'image/jpeg' },
      { bytes: makeIsoBmffHeicBytes('mif1'), name: 'renamed-fake2.jpg', mime: 'image/jpeg' },
    ];

    for (const c of cases) {
      const res = validateReceiptImageBytes(c.bytes, c.name, c.mime);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe('heic');
        expect(res.message).toMatch(/HEIC/i);
        expect(res.message).not.toMatch(BANNED_TECH_TERMS);
      }
    }
  });

  it('phát hiện buffer PNG/JPEG hỏng (sai magic bytes)', () => {
    const badBytes = new Uint8Array([0x54, 0x65, 0x78, 0x74, 0x20, 0x66, 0x69, 0x6c, 0x65]);
    for (const name of ['broken.png', 'broken.jpg']) {
      const res = validateReceiptImageBytes(badBytes, name, '');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe('corrupt');
        expect(res.message).not.toMatch(BANNED_TECH_TERMS);
      }
    }
  });

  it('chấp nhận magic bytes hợp lệ của PNG, JPEG và WebP', () => {
    const png = createValidPngBytes(2, 2, [15, 23, 42]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x24, 0x00, 0x00, 0x00,
      0x57, 0x45, 0x42, 0x50, // WEBP
    ]);

    expect(validateReceiptImageBytes(png, 'a.png', 'image/png')).toEqual({ ok: true, format: 'png' });
    expect(validateReceiptImageBytes(jpeg, 'b.jpg', 'image/jpeg')).toEqual({ ok: true, format: 'jpeg' });
    expect(validateReceiptImageBytes(webp, 'c.webp', 'image/webp')).toEqual({ ok: true, format: 'webp' });
  });
});

describe('billEngine.ts — Layout A4 & sinh PDF thật', () => {
  it('computeBillPdfLayout tuân thủ chuẩn NOLAK cho 1, 4, 5, 6, 7 hóa đơn với cả 2x2 và 2x3', () => {
    const counts = [1, 4, 5, 6, 7];
    const modes: ReceiptGridMode[] = ['2x2', '2x3'];

    for (const mode of modes) {
      const perPage = mode === '2x2' ? 4 : 6;
      for (const count of counts) {
        const layout = computeBillPdfLayout(count, mode);

        expect(layout.pageWidthMm).toBe(210);
        expect(layout.pageHeightMm).toBe(297);
        expect(layout.leftMarginMm).toBe(20);
        expect(layout.topMarginMm).toBe(12);
        expect(layout.rightMarginMm).toBe(12);
        expect(layout.footerHeightMm).toBe(10);
        expect(layout.signatureToFooterGapMm).toBeGreaterThanOrEqual(18);
        expect(layout.signatureToFooterGapMm).toBe(20);
        expect(layout.signatureBottomMm).toBeGreaterThanOrEqual(28);
        expect(layout.signatureBottomMm).toBe(30);
        expect(layout.hasOverlayWatermark).toBe(false);
        expect(layout.footerFontSizePt).toBe(7.5);
        expect(layout.footerColorHex).toBe('#64748B');
        expect(layout.footerText).toContain('NOLAK Bill (by Nông Lạc)');
        expect(layout.footerText).toContain('nolak.vn');

        const expectedPages = Math.ceil(count / perPage);
        expect(layout.pages).toHaveLength(expectedPages);

        let totalCells = 0;
        for (const page of layout.pages) {
          for (let i = 0; i < page.cells.length; i++) {
            const c = page.cells[i];
            totalCells++;

            // Non-overlap with left (20mm), right (12mm), top (12mm), footer (10mm) and signature block on last page
            expect(c.xMm).toBeGreaterThanOrEqual(layout.leftMarginMm);
            expect(c.xMm + c.widthMm).toBeLessThanOrEqual(layout.pageWidthMm - layout.rightMarginMm + 1e-6);
            expect(c.yMm + c.heightMm).toBeLessThanOrEqual(layout.pageHeightMm - layout.topMarginMm + 1e-6);
            expect(c.yMm).toBeGreaterThanOrEqual(layout.footerHeightMm);

            if (page.isLastPage) {
              const signatureTopMm = layout.signatureBottomMm + layout.signatureHeightMm;
              expect(c.yMm).toBeGreaterThanOrEqual(signatureTopMm);
            }

            // No cell-to-cell overlap on same page
            for (let j = i + 1; j < page.cells.length; j++) {
              const d = page.cells[j];
              const separated =
                c.xMm + c.widthMm <= d.xMm + 1e-6 ||
                d.xMm + d.widthMm <= c.xMm + 1e-6 ||
                c.yMm + c.heightMm <= d.yMm + 1e-6 ||
                d.yMm + d.heightMm <= c.yMm + 1e-6;
              expect(separated).toBe(true);
            }
          }
        }
        expect(totalCells).toBe(count);
      }
    }
  });

  it('sinh PDF thật 1 trang (3 hóa đơn 2x2) và đa trang (6 hóa đơn 2x2 -> 2 trang A4) với font LiberationSans', async () => {
    const { regular, bold } = loadFonts();
    const pngA = createValidPngBytes(12, 8, [30, 58, 138]);
    const pngB = createValidPngBytes(10, 14, [16, 185, 129]);
    const pngC = createValidPngBytes(10, 10, [180, 83, 9]);

    const makeReceipts = (n: number): BillReceiptInput[] => {
      const imgs = [pngA, pngB, pngC];
      const amounts: Array<number | null> = [
        14_250_000,
        1_296_000_000,
        null,
        0,
        640_000,
        130_500,
      ];
      return Array.from({ length: n }, (_, i) => ({
        id: `r-${i + 1}`,
        label: `Chứng từ ĐẶNG Ộ Ự #${i + 1} (${i % 2 === 0 ? 'Vận chuyển' : 'Tiếp khách'})`,
        amount: amounts[i] ?? 500_000,
        bytes: imgs[i % imgs.length],
        format: 'png' as const,
      }));
    };

    const onePageBytes = await generateBillPdfBytes(
      {
        title: 'Bảng kê ĐỀ NGHỊ THANH TOÁN — ĐẶC BIỆT Ộ Ự',
        requester: 'Nguyễn Thị Hương (Đội Dự Án)',
        department: 'Phòng Kế Toán & Tài Chính',
        createdDate: '31/12/2026',
        gridMode: '2x2',
        receipts: makeReceipts(3),
      },
      regular,
      bold,
    );

    const twoPageBytes = await generateBillPdfBytes(
      {
        title: 'Bảng kê chứng từ đa trang tháng 12/2026',
        requester: 'Trần Văn Đức',
        department: 'Khối Vận Hành',
        createdDate: '31/12/2026',
        gridMode: '2x2',
        receipts: makeReceipts(6),
      },
      regular,
      bold,
    );

    console.info(
      `[QA PDF] onePageBytes=${onePageBytes.byteLength} | twoPageBytes=${twoPageBytes.byteLength}`,
    );

    const expectedW = 210 * MM_TO_PT;
    const expectedH = 297 * MM_TO_PT;

    const doc1 = await PDFDocument.load(onePageBytes);
    expect(doc1.getPageCount()).toBe(1);
    const p1Size = doc1.getPage(0).getSize();
    expect(Math.abs(p1Size.width - expectedW)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(p1Size.height - expectedH)).toBeLessThanOrEqual(0.5);

    const doc2 = await PDFDocument.load(twoPageBytes);
    expect(doc2.getPageCount()).toBe(2);
    for (let i = 0; i < doc2.getPageCount(); i++) {
      const sz = doc2.getPage(i).getSize();
      expect(Math.abs(sz.width - expectedW)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(sz.height - expectedH)).toBeLessThanOrEqual(0.5);
    }

    // Inspect decompressed PDF content streams
    const assertCleanStream = (doc: PDFDocument, pageIdx: number, expectedImages: number) => {
      const stream = decodePageContentStream(doc, pageIdx);
      expect(stream.length).toBeGreaterThan(0);

      // Footer font size 7.5pt present
      expect(stream).toMatch(/\b7\.5\s+Tf\b/);

      // Footer gray #64748B (100/255, 116/255, 139/255 -> ~0.392 0.455 0.545 rg)
      expect(stream).toMatch(/0\.39\d*\s+0\.45\d*\s+0\.54\d*\s+rg/);

      // Zero rotated / diagonal stamp cm matrices (off-diagonal b, c must be 0)
      const cmMatches = stream.matchAll(
        /(-?\d*\.?\d+)\s+(-?\d*\.?\d+)\s+(-?\d*\.?\d+)\s+(-?\d*\.?\d+)\s+(-?\d*\.?\d+)\s+(-?\d*\.?\d+)\s+cm/g,
      );
      for (const m of cmMatches) {
        const b = Number(m[2]);
        const c = Number(m[3]);
        expect(Math.abs(b)).toBeLessThan(1e-5);
        expect(Math.abs(c)).toBeLessThan(1e-5);
      }

      // Exactly one XObject image draw per receipt on that page (no watermark stamp image)
      const doMatches = stream.match(/\/[^\s]+\s+Do\b/g) ?? [];
      expect(doMatches).toHaveLength(expectedImages);
    };

    assertCleanStream(doc1, 0, 3);
    assertCleanStream(doc2, 0, 4);
    assertCleanStream(doc2, 1, 2);
  });
});

describe('billEngine.ts — Thu hồi bộ nhớ (ReceiptBlobRegistry)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tạo 5 URL, revoke 2 URL lẻ, bỏ qua revoke lặp, revokeAll thu hồi sạch 100% đúng 1 lần/URL', () => {
    let seq = 0;
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:nolak-test-${++seq}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const registry = new ReceiptBlobRegistry();
    const urls = Array.from({ length: 5 }, (_, i) => registry.create(new Blob([`r-${i}`])));

    expect(createSpy).toHaveBeenCalledTimes(5);
    expect(registry.getActiveCount()).toBe(5);

    // Revoke 2 individual URLs
    registry.revoke(urls[1]);
    registry.revoke(urls[3]);
    expect(registry.getActiveCount()).toBe(3);
    expect(revokeSpy).toHaveBeenCalledTimes(2);
    expect(revokeSpy).toHaveBeenCalledWith(urls[1]);
    expect(revokeSpy).toHaveBeenCalledWith(urls[3]);

    // Repeat revokes & unknown URL should NOT trigger extra calls
    registry.revoke(urls[1]);
    registry.revoke(urls[3]);
    registry.revoke('blob:unknown-id');
    expect(registry.getActiveCount()).toBe(3);
    expect(revokeSpy).toHaveBeenCalledTimes(2);

    // Revoke remaining URLs
    registry.revokeAll();
    expect(registry.getActiveCount()).toBe(0);
    expect(revokeSpy).toHaveBeenCalledTimes(5);

    // Verify every single URL revoked strictly once
    const revokedList = revokeSpy.mock.calls.map((c) => c[0]);
    expect(new Set(revokedList).size).toBe(5);
    for (const u of urls) {
      expect(revokedList.filter((x) => x === u)).toHaveLength(1);
    }

    // Calling revokeAll again is a no-op
    registry.revokeAll();
    expect(revokeSpy).toHaveBeenCalledTimes(5);
  });
});
