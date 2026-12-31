import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  exportReconciliationXlsx,
  generateSampleAccountingSheets,
  normalizeVietnameseText,
  parseSpreadsheetBuffer,
  reconcileSheets,
  sortedTokenSignature,
  type SpreadsheetRow,
} from '../engine/sheetEngine';
import { formatVnd, isInvalidAmountCell, parseVndInput, sumVndAmounts } from '../engine/vnd';

const BANNED_TECH_TERMS = /Error\s*422|\bParse\b|\bNaN\b|\bLevenshtein\b|\bUpload\b/i;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function buildXlsxArrayBuffer(rows: SpreadsheetRow[], sheetName = 'Sheet1'): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | Uint8Array;
  return out instanceof Uint8Array ? toArrayBuffer(out) : out;
}

describe('vnd.ts — Định dạng & số học tiền tệ VNĐ', () => {
  describe('parseVndInput', () => {
    it('parse chính xác các định dạng số nguyên, VNĐ, NBSP, số âm và thập phân Việt/Mỹ', () => {
      expect(parseVndInput('14.250.000')).toEqual({ ok: true, value: 14250000 });
      expect(parseVndInput('14.250.000 ₫')).toEqual({ ok: true, value: 14250000 });
      expect(parseVndInput('14.250.000\u00A0₫')).toEqual({ ok: true, value: 14250000 });
      expect(parseVndInput('14.250.000 VNĐ')).toEqual({ ok: true, value: 14250000 });
      expect(parseVndInput('-2.500.000')).toEqual({ ok: true, value: -2500000 });
      expect(parseVndInput('(500.000)')).toEqual({ ok: true, value: -500000 });
      expect(parseVndInput('12500,5')).toEqual({ ok: true, value: 12500.5 });
      expect(parseVndInput('14.250.000,50')).toEqual({ ok: true, value: 14250000.5 });
      expect(parseVndInput('14,250,000.50')).toEqual({ ok: true, value: 14250000.5 });
      expect(parseVndInput(14250000)).toEqual({ ok: true, value: 14250000 });

      const negZero = parseVndInput(-0);
      expect(negZero.ok).toBe(true);
      if (negZero.ok) {
        expect(Object.is(negZero.value, 0)).toBe(true);
      }
    });

    it('phân loại chính xác giá trị rỗng (empty)', () => {
      expect(parseVndInput('')).toEqual({ ok: false, reason: 'empty' });
      expect(parseVndInput('   ')).toEqual({ ok: false, reason: 'empty' });
      expect(parseVndInput('\u00A0₫')).toEqual({ ok: false, reason: 'empty' });
      expect(parseVndInput(null)).toEqual({ ok: false, reason: 'empty' });
      expect(parseVndInput(undefined)).toEqual({ ok: false, reason: 'empty' });
    });

    it('phân loại chính xác chuỗi chứa chữ / ký tự lạ (invalid_chars)', () => {
      expect(parseVndInput('chưa rõ')).toEqual({ ok: false, reason: 'invalid_chars' });
      expect(parseVndInput('100k')).toEqual({ ok: false, reason: 'invalid_chars' });
      expect(parseVndInput('abc')).toEqual({ ok: false, reason: 'invalid_chars' });
      expect(parseVndInput(true)).toEqual({ ok: false, reason: 'invalid_chars' });
      expect(parseVndInput('1.2.3')).toEqual({ ok: false, reason: 'invalid_chars' });
      expect(parseVndInput('1,2,3')).toEqual({ ok: false, reason: 'invalid_chars' });
      expect(isInvalidAmountCell('chưa rõ')).toEqual({ invalid: true, reason: 'invalid_chars' });
      expect(isInvalidAmountCell('14.250.000 ₫')).toEqual({ invalid: false });
    });

    it('phân loại chính xác NaN / Infinity (nan)', () => {
      expect(parseVndInput(Number.NaN)).toEqual({ ok: false, reason: 'nan' });
      expect(parseVndInput(Number.POSITIVE_INFINITY)).toEqual({ ok: false, reason: 'nan' });
      expect(parseVndInput(Number.NEGATIVE_INFINITY)).toEqual({ ok: false, reason: 'nan' });
      expect(parseVndInput('NaN')).toEqual({ ok: false, reason: 'nan' });
      expect(parseVndInput('Infinity')).toEqual({ ok: false, reason: 'nan' });
      expect(parseVndInput('-Infinity')).toEqual({ ok: false, reason: 'nan' });
    });
  });

  describe('formatVnd', () => {
    it('định dạng đúng chuẩn dấu chấm, phẩy, NBSP trước ₫ và không bao giờ trả NaN', () => {
      expect(formatVnd(14250000)).toBe('14.250.000\u00A0₫');
      expect(formatVnd(0)).toBe('0\u00A0₫');
      expect(formatVnd(-0)).toBe('0\u00A0₫');
      expect(formatVnd(-2500000)).toBe('-2.500.000\u00A0₫');
      expect(formatVnd(9876543210)).toBe('9.876.543.210\u00A0₫');
      expect(formatVnd(12500.5)).toBe('12.500,5\u00A0₫');
      expect(formatVnd(12500.25)).toBe('12.500,25\u00A0₫');

      for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        const out = formatVnd(bad);
        expect(out).not.toContain('NaN');
        expect(out).not.toContain('Infinity');
        expect(out).toBe('—');
      }
    });
  });

  describe('sumVndAmounts', () => {
    it('cộng chính xác tuyệt đối nhiều tỷ VNĐ, mảng rỗng và số thập phân không drift', () => {
      expect(sumVndAmounts([])).toBe(0);
      expect(sumVndAmounts([0.1, 0.2])).toBe(0.3);
      expect(
        sumVndAmounts([
          1_250_000_000,
          9_876_543_210,
          4_500_000_000,
          -626_543_210,
          100_000_000_000,
        ]),
      ).toBe(115_000_000_000);
      expect(sumVndAmounts([1000, Number.NaN, Number.POSITIVE_INFINITY, -250.5, 0.5])).toBe(750);
    });
  });
});

describe('sheetEngine.ts — Chuẩn hóa tiếng Việt & đối chiếu', () => {
  it('normalizeVietnameseText bỏ dấu kép (Ặ, Ộ, Ự), đ/Đ -> d, ký tự đặc biệt và khoảng trắng thừa', () => {
    expect(normalizeVietnameseText('  ĐẶNG  VĂN  Ộ — Ự!  ')).toBe('dang van o u');
    expect(normalizeVietnameseText('Công ty TNHH Độc Lập & Tự Do (HCM)')).toBe(
      'cong ty tnhh doc lap tu do hcm',
    );
    expect(normalizeVietnameseText('đường điện 35kV')).toBe('duong dien 35kv');
    expect(normalizeVietnameseText('')).toBe('');
  });

  it('sortedTokenSignature chuẩn hóa đảo thứ tự tên tiếng Việt về cùng chữ ký', () => {
    const s1 = sortedTokenSignature('Nguyen Van A');
    const s2 = sortedTokenSignature('Nguyễn A Văn');
    const s3 = sortedTokenSignature('Văn Nguyễn A');
    expect(s1).toBe(s2);
    expect(s2).toBe(s3);
    expect(s1).toBe('a nguyen van');
  });

  it('khớp 100% (exact match) khi trùng tên có dấu và trùng số tiền', () => {
    const res = reconcileSheets(
      [{ 'Tên': 'Công ty TNHH Minh Phát', 'Số tiền': 14250000 }],
      [{ 'Tên': 'Công ty TNHH Minh Phát', 'Số tiền': '14.250.000\u00A0₫' }],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    expect(res.stats.exactCount).toBe(1);
    expect(res.stats.fuzzyCount).toBe(0);
    expect(res.stats.mismatchCount).toBe(0);
    expect(res.rows[0].status).toBe('exact');
    expect(res.rows[0].amountDiff).toBe(0);
    expect(res.rows[0].similarityScore).toBe(1);
  });

  it('khớp gần đúng (fuzzy) cho tên đảo chữ không dấu ("Nguyen Van A" vs "Nguyễn A Văn")', () => {
    const res = reconcileSheets(
      [{ 'Tên': 'Nguyen Van A', 'Số tiền': 3200000 }],
      [{ 'Tên': 'Nguyễn A Văn', 'Số tiền': 3200000 }],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    expect(res.stats.fuzzyCount).toBe(1);
    expect(res.stats.mismatchCount).toBe(0);
    expect(res.rows[0].status).toBe('fuzzy');
    expect(res.rows[0].note.length).toBeGreaterThan(0);
    expect(res.rows[0].note).not.toMatch(BANNED_TECH_TERMS);
  });

  it('khớp gần đúng (fuzzy) cho lỗi gõ nhẹ ("Nguyễn Thị Hương" vs "Nguyen Thi Huongg")', () => {
    const res = reconcileSheets(
      [{ 'Tên': 'Nguyễn Thị Hương', 'Số tiền': 3750000 }],
      [{ 'Tên': 'Nguyen Thi Huongg', 'Số tiền': 3750000 }],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    expect(res.stats.fuzzyCount).toBe(1);
    expect(res.stats.mismatchCount).toBe(0);
    expect(res.rows[0].status).toBe('fuzzy');
    expect(res.rows[0].amountDiff).toBe(0);
  });

  it('guard tên gọi chính tiếng Việt: KHÔNG tự ghép Nguyễn Văn A <-> B và Trần Minh Hùng <-> Dũng', () => {
    const res = reconcileSheets(
      [
        { 'Tên': 'Nguyễn Văn A', 'Số tiền': 4500000 },
        { 'Tên': 'Trần Minh Hùng', 'Số tiền': 5800000 },
      ],
      [
        { 'Tên': 'Nguyễn Văn B', 'Số tiền': 4500000 },
        { 'Tên': 'Trần Minh Dũng', 'Số tiền': 5800000 },
      ],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    expect(res.stats.exactCount).toBe(0);
    expect(res.stats.fuzzyCount).toBe(0);
    expect(res.stats.mismatchCount).toBe(4);
    expect(res.rows.every((r) => r.status === 'mismatch')).toBe(true);
    expect(res.rows.every((r) => r.rowIndexA === null || r.rowIndexB === null)).toBe(true);
  });

  it('xử lý dòng trùng tên nhưng lệch số tiền với amountDiff chính xác', () => {
    const res = reconcileSheets(
      [{ 'Tên': 'Công ty Vận Tải Biển Đông', 'Số tiền': 14250000 }],
      [{ 'Tên': 'Công ty Vận Tải Biển Đông', 'Số tiền': 14520000 }],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    expect(res.rows).toHaveLength(1);
    expect(res.rows[0].status).not.toBe('exact');
    expect(res.rows[0].status).toBe('mismatch');
    expect(res.rows[0].amountDiff).toBe(-270000);
    expect(res.stats.amountDiffTotal).toBe(270000);
  });

  it('đưa ô rỗng / "chưa rõ" / NaN / null vào anomalies và KHÔNG chứa chữ "NaN" trong bất kỳ MatchRow hoặc note', () => {
    const res = reconcileSheets(
      [
        { 'Tên': 'Nhà cung cấp rỗng', 'Số tiền': '' },
        { 'Tên': 'Nhà cung cấp text', 'Số tiền': 'chưa rõ' },
        { 'Tên': 'Nhà cung cấp lỗi số', 'Số tiền': Number.NaN },
        { 'Tên': 'Nhà cung cấp null', 'Số tiền': null },
      ],
      [
        { 'Tên': 'Nhà cung cấp rỗng', 'Số tiền': 100000 },
        { 'Tên': 'Nhà cung cấp text', 'Số tiền': 200000 },
        { 'Tên': 'Nhà cung cấp lỗi số', 'Số tiền': 300000 },
        { 'Tên': 'Nhà cung cấp null', 'Số tiền': 400000 },
      ],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    expect(res.anomalies).toHaveLength(4);
    expect(res.anomalies.every((a) => Boolean(a.matchRowId))).toBe(true);
    expect(Number.isFinite(res.stats.totalAmountA)).toBe(true);
    expect(Number.isFinite(res.stats.totalAmountB)).toBe(true);
    expect(Number.isFinite(res.stats.amountDiffTotal)).toBe(true);

    for (const row of res.rows) {
      expect(row.note).not.toContain('NaN');
      expect(row.rawAmountA).not.toContain('NaN');
      expect(row.rawAmountB).not.toContain('NaN');
      expect(JSON.stringify(row)).not.toContain('NaN');
    }
  });

  it('đảm bảo tiêu thụ 1-to-1: không ghép lặp 1 dòng bên B cho nhiều ứng viên bên A', () => {
    const res = reconcileSheets(
      [
        { 'Tên': 'Công ty Cổ phần Sao Mai', 'Số tiền': 1500000 },
        { 'Tên': 'Cong ty Co phan Sao Mai', 'Số tiền': 1500000 },
        { 'Tên': 'Cong ty Co phan Sao Maii', 'Số tiền': 1500000 },
      ],
      [{ 'Tên': 'Công ty Cổ phần Sao Mai', 'Số tiền': 1500000 }],
      { nameColA: 'Tên', amountColA: 'Số tiền', nameColB: 'Tên', amountColB: 'Số tiền' },
    );

    const usedA = new Set<number>();
    const usedB = new Set<number>();
    for (const r of res.rows) {
      if (r.rowIndexA !== null) {
        expect(usedA.has(r.rowIndexA)).toBe(false);
        usedA.add(r.rowIndexA);
      }
      if (r.rowIndexB !== null) {
        expect(usedB.has(r.rowIndexB)).toBe(false);
        usedB.add(r.rowIndexB);
      }
    }

    expect(usedA.size).toBe(3);
    expect(usedB.size).toBe(1);
    expect(res.stats.exactCount).toBe(1);
    expect(res.stats.fuzzyCount).toBe(0);
    expect(res.stats.mismatchCount).toBe(2);
  });
});

describe('sheetEngine.ts — Stress test 5.000 × 5.000 dòng', () => {
  it('xử lý 5.000 × 5.000 dòng hỗn hợp (exact, không dấu, đảo chữ, typo nhẹ, lệch tiền, dư) dưới 1500ms', () => {
    const SURNAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Đặng', 'Bùi'];
    const MIDDLES = ['Văn', 'Thị', 'Minh', 'Hoàng', 'Gia', 'Ngọc', 'Thanh', 'Đức', 'Thu', 'Anh'];
    const GIVENS = ['Hương', 'Thành', 'Khánh', 'Quang', 'Phương', 'Trang', 'Linh', 'Trung', 'Khoa', 'Tuấn'];

    const TOTAL = 5000;
    const rowsA: SpreadsheetRow[] = [];
    const rowsB: SpreadsheetRow[] = [];

    for (let i = 0; i < TOTAL; i++) {
      const s = SURNAMES[i % SURNAMES.length];
      const m = MIDDLES[Math.floor(i / 10) % MIDDLES.length];
      const g = GIVENS[Math.floor(i / 100) % GIVENS.length];
      const suffix = `KH${String(i).padStart(4, '0')}`;
      const baseName = `${s} ${m} ${g} ${suffix}`;
      const amount = 500_000 + (i % 500) * 10_000;

      rowsA.push({ 'Tên đối tượng': baseName, 'Số tiền': amount });

      const bucket = i % 10;
      if (bucket < 4) {
        // Exact match (40%)
        rowsB.push({ 'Tên đối tượng': baseName, 'Số tiền': amount });
      } else if (bucket < 6) {
        // Unaccented (20%)
        rowsB.push({
          'Tên đối tượng': normalizeVietnameseText(baseName),
          'Số tiền': amount,
        });
      } else if (bucket < 7) {
        // Swapped token order (10%)
        rowsB.push({
          'Tên đối tượng': `${g} ${s} ${suffix} ${m}`,
          'Số tiền': amount,
        });
      } else if (bucket < 8) {
        // Light typo (10%)
        rowsB.push({
          'Tên đối tượng': `${normalizeVietnameseText(s)} ${normalizeVietnameseText(m)} ${normalizeVietnameseText(g)}g ${suffix}`,
          'Số tiền': amount,
        });
      } else if (bucket < 9) {
        // Amount discrepancy (10%)
        rowsB.push({ 'Tên đối tượng': baseName, 'Số tiền': amount + 50_000 });
      } else {
        // Extra unmatched rows (10%)
        rowsB.push({
          'Tên đối tượng': `Đơn vị phát sinh ngoài ${suffix}`,
          'Số tiền': amount + 123_000,
        });
      }
    }

    const res = reconcileSheets(rowsA, rowsB, {
      nameColA: 'Tên đối tượng',
      amountColA: 'Số tiền',
      nameColB: 'Tên đối tượng',
      amountColB: 'Số tiền',
      fileAName: 'Stress_A_5000.xlsx',
      fileBName: 'Stress_B_5000.xlsx',
    });

    console.info(
      `[QA STRESS 5000x5000] durationMs=${res.stats.durationMs}ms | total=${res.stats.totalRows} | exact=${res.stats.exactCount} | fuzzy=${res.stats.fuzzyCount} | mismatch=${res.stats.mismatchCount}`,
    );

    expect(res.stats.durationMs).toBeLessThan(1500);

    // Ensure 1-to-1 invariant across all 5,000 x 5,000 rows
    const usedA = new Set<number>();
    const usedB = new Set<number>();
    for (const r of res.rows) {
      if (r.rowIndexA !== null) {
        expect(usedA.has(r.rowIndexA)).toBe(false);
        usedA.add(r.rowIndexA);
      }
      if (r.rowIndexB !== null) {
        expect(usedB.has(r.rowIndexB)).toBe(false);
        usedB.add(r.rowIndexB);
      }
      expect(r.note).not.toContain('NaN');
    }
    expect(usedA.size).toBe(TOTAL);
    expect(usedB.size).toBe(TOTAL);
    expect(res.stats.exactCount).toBe(2000);
    expect(res.stats.fuzzyCount).toBeGreaterThanOrEqual(1500);
    expect(res.stats.mismatchCount).toBeGreaterThan(0);
  });
});

describe('sheetEngine.ts — Đọc/ghi file lỗi & round-trip .xlsx', () => {
  it('từ chối buffer rỗng, rác, file giả .xlsx, .xls hỏng và đuôi không hỗ trợ bằng tiếng Việt tự nhiên', () => {
    const cases: { buffer: ArrayBuffer; name: string }[] = [
      { buffer: new ArrayBuffer(0), name: 'empty.xlsx' },
      { buffer: toArrayBuffer(new Uint8Array([1, 2, 3, 4, 5])), name: 'garbage.xlsx' },
      {
        buffer: toArrayBuffer(new TextEncoder().encode('day chi la file text gia dang excel')),
        name: 'fake.xlsx',
      },
      { buffer: toArrayBuffer(new Uint8Array([9, 8, 7, 6, 5, 4, 3, 2])), name: 'bad.xls' },
      { buffer: toArrayBuffer(new Uint8Array([0x25, 0x50, 0x44, 0x46])), name: 'invoice.pdf' },
    ];

    for (const c of cases) {
      let caught: Error | null = null;
      try {
        parseSpreadsheetBuffer(c.buffer, c.name);
      } catch (err) {
        caught = err instanceof Error ? err : new Error(String(err));
      }
      expect(caught).not.toBeNull();
      expect(caught!.message.length).toBeGreaterThan(10);
      expect(caught!.message).not.toMatch(BANNED_TECH_TERMS);
    }
  });

  it('round-trip đầy đủ: generateSampleAccountingSheets -> XLSX.write -> parseSpreadsheetBuffer -> reconcileSheets -> exportReconciliationXlsx -> XLSX.read', () => {
    const sample = generateSampleAccountingSheets();
    const bufA = buildXlsxArrayBuffer(sample.fileA.rows, sample.fileA.activeSheet);
    const bufB = buildXlsxArrayBuffer(sample.fileB.rows, sample.fileB.activeSheet);

    const parsedA = parseSpreadsheetBuffer(bufA, sample.fileA.fileName);
    const parsedB = parseSpreadsheetBuffer(bufB, sample.fileB.fileName);

    expect(parsedA.rows).toHaveLength(sample.fileA.rows.length);
    expect(parsedB.rows).toHaveLength(sample.fileB.rows.length);

    const result = reconcileSheets(parsedA.rows, parsedB.rows, {
      nameColA: 'Đối tượng / Nhà cung cấp',
      amountColA: 'Số tiền',
      nameColB: 'Đối tượng / Nhà cung cấp',
      amountColB: 'Số tiền',
      fileAName: parsedA.fileName,
      fileBName: parsedB.fileName,
    });

    // Verify anomalies detected from sample ("chưa rõ" + null)
    expect(result.anomalies.length).toBeGreaterThanOrEqual(2);
    expect(result.stats.exactCount).toBeGreaterThan(0);
    expect(result.stats.fuzzyCount).toBeGreaterThan(0);
    expect(result.stats.mismatchCount).toBeGreaterThan(0);

    const exportedBytes = exportReconciliationXlsx(result);
    expect(exportedBytes.byteLength).toBeGreaterThan(1000);

    const wb = XLSX.read(exportedBytes, { type: 'array' });
    expect(wb.SheetNames).toEqual(['Tong_hop_doi_chieu', 'Dong_lech_can_ra_soat']);

    const summarySheet = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets['Tong_hop_doi_chieu'],
    );
    const mismatchSheet = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets['Dong_lech_can_ra_soat'],
    );

    const expectedMismatchCount = result.rows.filter((r) => r.status !== 'exact' || r.hasAnomaly).length;
    expect(summarySheet).toHaveLength(result.rows.length);
    expect(mismatchSheet).toHaveLength(expectedMismatchCount);
  });
});
