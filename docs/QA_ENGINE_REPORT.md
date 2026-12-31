# QA_ENGINE_REPORT — Core Engine / Logic (Client-side Backend)

- **Vai trò:** Agent 4 — QA Test Core Engine / Logic (độc lập, **READ-ONLY** trên toàn bộ mã nguồn sản xuất).
- **Ngày kiểm thử:** 2026-12-31
- **Workspace:** `/home/antigravity/nolak-app`
- **Tài liệu & mã nguồn đối chiếu:**
  - [NOLAK_BRAND_BRAIN.md](file:///home/antigravity/NOLAK_BRAND_BRAIN.md)
  - [vnd.ts](file:///home/antigravity/nolak-app/src/engine/vnd.ts)
  - [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts)
  - [billEngine.ts](file:///home/antigravity/nolak-app/src/engine/billEngine.ts)
- **Tệp test đã tạo (phạm vi cho phép):**
  1. [sheetEngine.test.ts](file:///home/antigravity/nolak-app/src/__tests__/sheetEngine.test.ts) — 18 test cases
  2. [billEngine.test.ts](file:///home/antigravity/nolak-app/src/__tests__/billEngine.test.ts) — 8 test cases
  3. [QA_ENGINE_REPORT.md](file:///home/antigravity/QA_ENGINE_REPORT.md) (báo cáo này)

---

## 1. Tóm tắt kết quả chạy `bun run test` & Type-check

- **Type-check (`bun x tsc --noEmit -p tsconfig.app.json`):** **PASS (0 lỗi TypeScript)**
- **Unit & Stress Test (`bun run test`, Vitest v3.2.7):** **25 / 26 PASS — 1 FAIL (phát hiện 1 bug thực sự rò rỉ chuỗi `"NaN"` trong `sheetEngine.ts`)**
  - `src/__tests__/billEngine.test.ts`: **8 / 8 PASS** (`858ms` lần chạy sau type-check; `519ms` lần chạy riêng)
  - `src/__tests__/sheetEngine.test.ts`: **17 / 18 PASS, 1 FAIL** (`1322ms` lần chạy sau type-check; `760ms` lần chạy riêng)
  - Tổng thời gian chạy bộ test: `1.72s` (lần 1) / `2.77s` (lần 2)

> Lưu ý: Không chỉnh sửa bất kỳ file nào trong `src/engine/*`, `src/components/*`, `src/styles/*`, `src/content/*`, `package.json`, `index.html`, `public/*`.

---

## 2. Chi tiết bug thực sự phát hiện (FAILED TEST)

### BUG-01 [Severity: Medium–High] — Rò rỉ chuỗi `"NaN"` vào `MatchRow.rawAmountA/B`, `AmountAnomaly.rawValue` và file Excel xuất ra

- **Test fail:**
  `src/__tests__/sheetEngine.test.ts` → `sheetEngine.ts — Chuẩn hóa tiếng Việt & đối chiếu > đưa ô rỗng / "chưa rõ" / NaN / null vào anomalies và KHÔNG chứa chữ "NaN" trong bất kỳ MatchRow hoặc note`
- **Stack trace thực tế:**
  ```text
  AssertionError: expected 'NaN' not to contain 'NaN'
   ❯ src/__tests__/sheetEngine.test.ts:235:34
      233|     for (const row of res.rows) {
      234|       expect(row.note).not.toContain('NaN');
      235|       expect(row.rawAmountA).not.toContain('NaN');
         |                                  ^
      236|       expect(row.rawAmountB).not.toContain('NaN');
      237|       expect(JSON.stringify(row)).not.toContain('NaN');
  ```
- **Nguyên nhân gốc trong [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts):**
  1. Dòng [545](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L545) và [586](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L586):
     ```ts
     const rawAmount = rawAmtVal === null || rawAmtVal === undefined ? '' : String(rawAmtVal).trim();
     ```
     Khi giá trị ô số tiền là `Number.NaN` (hoặc chuỗi `'NaN'`, `Infinity`), `String(rawAmtVal)` trả về đúng chuỗi `'NaN'`. Giá trị này được gán thẳng vào:
     - `MatchRow.rawAmountA` / `MatchRow.rawAmountB` ([L520-L521](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L520-L521))
     - `AmountAnomaly.rawValue` ([L560](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L560), [L601](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L601))
  2. Dòng [99](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L99) trong `normalizeCellValue`:
     ```ts
     if (typeof val === 'number') {
       return Number.isFinite(val) ? val : String(val);
     }
     ```
     Cũng biến `NaN` / `Infinity` thành chuỗi `'NaN'` / `'Infinity'` khi đọc workbook.
  3. Dòng [974](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L974), [977](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L977), [988](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L988), [990](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L990) trong `exportReconciliationXlsx`:
     ```ts
     'Số tiền A (VNĐ)': r.amountA !== null ? formatVnd(r.amountA) : r.rawAmountA || '—',
     ```
     Do `r.amountA === null`, chuỗi `'NaN'` bị xuất thẳng sang cả 2 sheet `Tong_hop_doi_chieu` và `Dong_lech_can_ra_soat`.
  - **Phạm vi ảnh hưởng:** Vi phạm quy tắc [NOLAK_BRAND_BRAIN.md §6](file:///home/antigravity/NOLAK_BRAND_BRAIN.md#L113) (cấm xuất hiện chữ kỹ thuật `NaN` trên UI/báo cáo cho người dùng). Lưu ý rằng phần tính toán (`amountA`, `amountB`, `amountDiff`, `stats.*`) và `note` đều **an toàn**, không bị `NaN`.
- **Cách khắc phục đề xuất (dành cho Agent phụ trách engine):**
  1. Trong `sheetEngine.ts`, tạo helper chuẩn hóa hiển thị ô tiền gốc:
     ```ts
     function sanitizeRawAmountDisplay(rawAmtVal: unknown, reason?: VndParseFailureReason): string {
       if (reason === 'nan') return '(giá trị lỗi)';
       if (rawAmtVal === null || rawAmtVal === undefined) return '';
       if (typeof rawAmtVal === 'number' && !Number.isFinite(rawAmtVal)) return '(giá trị lỗi)';
       const str = String(rawAmtVal).trim();
       return /^(?:[+-]?infinity|nan)$/i.test(str) ? '(giá trị lỗi)' : str;
     }
     ```
  2. Dùng helper này tại dòng `545`, `586` (cho `rawAmount`, từ đó tự động làm sạch `MatchRow.rawAmountA/B`, `AmountAnomaly.rawValue`, và file Excel xuất ra).
  3. Tại `normalizeCellValue` (dòng `99`), trả `'(giá trị lỗi)'` hoặc `null` thay vì `String(val)` khi `!Number.isFinite(val)`.
  4. Tại `sheetEngine.test.ts` hiện giữ nguyên assertion nghiêm ngặt `expect(row.rawAmountA).not.toContain('NaN')` để verify lại sau khi engine được vá.

---

## 3. Các chỉ số đo lường & kiểm chứng kỹ thuật

### 3.1. Stress test `reconcileSheets` — 5.000 × 5.000 dòng
Bộ dữ liệu tổng hợp 5.000 dòng bảng A × 5.000 dòng bảng B (40% exact, 20% không dấu, 10% đảo thứ tự chữ, 10% typo nhẹ + mất dấu, 10% lệch tiền +50.000 ₫, 10% dòng dư phát sinh hai bên):

| Chỉ số | Lần chạy 1 (riêng) | Lần chạy 2 (sau tsc) | Ngưỡng yêu cầu | Kết quả |
| --- | ---: | ---: | ---: | :---: |
| `durationMs` | **356 ms** | **607 ms** | `< 1500 ms` | **PASS** |
| `totalRows` | 5.500 | 5.500 | — | — |
| `exactCount` | 2.000 | 2.000 | = 2.000 | **PASS** |
| `fuzzyCount` | 2.000 | 2.000 | ≥ 1.500 (tối đa 2.000) | **PASS** |
| `mismatchCount` | 1.500 | 1.500 | 500 lệch tiền + 500 dư A + 500 dư B | **PASS** |
| Ràng buộc 1-to-1 | 5.000 A / 5.000 B duy nhất | 5.000 A / 5.000 B duy nhất | Không trùng index | **PASS** |

### 3.2. `billEngine.ts` — Sinh PDF thật bằng `pdf-lib` + font `LiberationSans`
- Font nhúng thực tế từ `public/fonts/LiberationSans-Regular.ttf` (`410.820 B`) và `public/fonts/LiberationSans-Bold.ttf` (`414.568 B`), chế độ `{ subset: true }`.
- Ảnh PNG hợp lệ RGB (12×8, 10×14, 10×10) tạo bằng `node:zlib` + CRC32.
- Nội dung có đầy đủ dấu kép (`ĐẶNG`, `Ộ`, `Ự`, `ĐỀ NGHỊ THANH TOÁN`), ký hiệu `₫`, giá trị `null`, `0` và hàng tỷ VNĐ (`1.296.000.000 ₫`).

| Kịch bản PDF | Số trang | Kích thước trang (pt) | Dung lượng xuất ra | Content stream check |
| --- | ---: | --- | ---: | --- |
| 1 trang (3 hóa đơn `2x2`) | 1 | `595.28 × 841.89` (±0.5pt) | **27.647 bytes** | `7.5 Tf` ✔, `#64748B` (`rg`) ✔, 0 ma trận xoay chéo (`b=c=0`) ✔, đúng 3 lệnh `Do` ✔ |
| Đa trang (6 hóa đơn `2x2`) | 2 | `595.28 × 841.89` (±0.5pt) | **27.249 bytes** | Trang 1: 4 lệnh `Do` ✔; Trang 2: 2 lệnh `Do` ✔; cả 2 trang `7.5 Tf` ✔, `#64748B` ✔, 0 xoay chéo ✔ |

*(File 2 trang nhẹ hơn file 1 trang 398 bytes do `fontkit` subsetting chỉ nhúng tập glyph thực sự xuất hiện; tiêu đề file 1 trang chứa nhiều glyph in hoa có dấu kép hơn).*

---

## 4. Xác nhận chi tiết từng nhóm tiêu chí

### `vnd.ts` & `sheetEngine.ts` (17/18 PASS)
- [x] `parseVndInput`: `"14.250.000"`, `"14.250.000 ₫"`, `"14.250.000\u00A0₫"`, `"14.250.000 VNĐ"`, `"-2.500.000"`, `"(500.000)"`, `"12500,5"`, `"14.250.000,50"`, `"14,250,000.50"`, `14250000`, `-0` → `0`.
- [x] `parseVndInput` lỗi: `""` / `"   "` / `"\u00A0₫"` / `null` / `undefined` (`empty`); `"chưa rõ"` / `"100k"` / `"abc"` / `true` / `"1.2.3"` / `"1,2,3"` (`invalid_chars`); `NaN` / `Infinity` / `-Infinity` / `"NaN"` / `"Infinity"` (`nan`).
- [x] `formatVnd`: `"14.250.000\u00A0₫"`, `"0\u00A0₫"`, `"-2.500.000\u00A0₫"`, `"9.876.543.210\u00A0₫"`, `"12.500,5\u00A0₫"`, `"12.500,25\u00A0₫"`; `NaN` / `Infinity` / `-Infinity` → `"—"` (không bao giờ trả `"NaN"`).
- [x] `sumVndAmounts`: `[]` → `0`, `[0.1, 0.2]` → `0.3` (0 floating-point drift), tổng hàng trăm tỷ VNĐ chính xác tuyệt đối, bỏ qua giá trị non-finite.
- [x] `normalizeVietnameseText`: bỏ dấu kép (`Ặ`, `Ộ`, `Ự`), `đ`/`Đ` → `d`, ký tự đặc biệt, khoảng trắng thừa.
- [x] `sortedTokenSignature`: `"Nguyen Van A"` === `"Nguyễn A Văn"` === `"Văn Nguyễn A"` === `"a nguyen van"`.
- [x] `reconcileSheets`: exact match, fuzzy đảo chữ không dấu, fuzzy typo nhẹ (`"Nguyễn Thị Hương"` vs `"Nguyen Thi Huongg"`).
- [x] Guard tên gọi chính tiếng Việt: `"Nguyễn Văn A"` KHÔNG ghép `"Nguyễn Văn B"`, `"Trần Minh Hùng"` KHÔNG ghép `"Trần Minh Dũng"` (đều `mismatch`, không ghép chéo).
- [x] Trùng tên lệch tiền: `amountDiff = -270000`, trạng thái `mismatch` (không phải `exact`).
- [ ] Anomalies & không chứa `"NaN"` (**FAIL — xem BUG-01**): đủ 4 anomalies và đều có `matchRowId`, tổng số học hữu hạn, `note` không chứa `"NaN"`, nhưng `rawAmountA` chứa chuỗi `"NaN"` khi ô đầu vào là `Number.NaN`.
- [x] 1-to-1 consumption: không bao giờ ghép lặp 1 dòng bên B (hoặc bên A) nhiều lần.
- [x] Stress test 5.000 × 5.000 dòng: **356–607 ms** (`< 1500 ms`).
- [x] `parseSpreadsheetBuffer` với buffer rỗng, rác `[1,2,3,4,5]`, giả `.xlsx` chứa text, `.xls` hỏng, đuôi `.pdf`: throw thông báo tiếng Việt tự nhiên, không chứa `Error 422`, `Parse`, `NaN`, `Levenshtein`, `Upload`.
- [x] Round-trip `.xlsx`: `generateSampleAccountingSheets()` → `XLSX.write` → `parseSpreadsheetBuffer` → `reconcileSheets` → `exportReconciliationXlsx` → `XLSX.read`: tồn tại đúng 2 sheet `Tong_hop_doi_chieu`, `Dong_lech_can_ra_soat` và khớp chính xác số dòng.

### `billEngine.ts` (8/8 PASS)
- [x] Cộng tổng tiền VNĐ chính xác tuyệt đối nhiều tỷ + `null` + `0` (`13.000.000.000`).
- [x] `validateReceiptImageBytes`: buffer rỗng (`empty`); `.heic` / `.heif` theo extension, MIME `image/heic` / `image/heif`, và ISO BMFF `ftypheic` / `ftypmif1` giả đuôi `.jpg` (`heic`, tiếng Việt thân thiện không thuật ngữ cấm); buffer PNG/JPEG hỏng (`corrupt`); magic bytes PNG, JPEG, WebP hợp lệ (`ok: true`, đúng `format`).
- [x] `computeBillPdfLayout` cho 1, 4, 5, 6, 7 hóa đơn × `2x2` & `2x3`: A4 `210×297mm`, lề trái `20mm`, trên `12mm`, phải `12mm`, chân trang `10mm`, `signatureToFooterGapMm = 20mm` (≥ 18mm), `signatureBottomMm = 30mm` (≥ 28mm), `hasOverlayWatermark = false`, `footerFontSizePt = 7.5`, `footerColorHex = '#64748B'`, `footerText` chứa `NOLAK Bill (by Nông Lạc)` và `nolak.vn`, không có cell nào đè lề / chữ ký / footer / nhau.
- [x] `generateBillPdfBytes`: 1 trang & 2 trang A4 tải lại được bằng `PDFDocument.load`, tiếng Việt dấu kép + `₫` không crash WinAnsi, content stream giải nén xác nhận `7.5 Tf`, màu xám `#64748B`, không có watermark xoay chéo.
- [x] `ReceiptBlobRegistry`: tạo 5 URL, revoke 2 URL lẻ (`activeCount === 3`), revoke lặp & URL lạ không gọi thừa, `revokeAll()` (`activeCount === 0`, mỗi URL được thu hồi đúng 1 lần — 0 rò rỉ).

---

## 5. Ghi chú tư vấn (không phải lỗi fail test)

1. **Pass 0 (`idColA` / `idColB`) trong `sheetEngine.ts`:** Khi người dùng ánh xạ cột mã chứng từ (ví dụ `HD010` trong dữ liệu mẫu có `Nguyễn Văn A` vs `Nguyễn Văn B`), Pass 0 ưu tiên khớp theo mã chứng từ trước và không áp guard tên gọi chính — nên `HD010` / `HD011` sẽ ra `fuzzy` kèm ghi chú *"Khớp mã chứng từ và số tiền (tên viết khác)"*. Hành vi này hợp lý về nghiệp vụ kế toán, nhưng có thể cân nhắc bổ sung cảnh báo nổi bật hơn nếu tên gọi chính khác nhau.
2. **Ngưỡng quét bucket ở Pass 4 ([sheetEngine.ts#L839](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L839)):** Điều kiện `bucket.length > 250 && !k.startsWith('a|')` và `MAX_BUCKET_SCAN = 45` giữ tốc độ cực tốt (`356–607 ms` cho 5.000×5.000), nhưng nếu tệp thật có >250 dòng trùng họ + tên đệm VÀ lệch nhẹ cả số tiền, một số cặp fuzzy có thể bị bỏ sót khỏi tập ứng viên.
