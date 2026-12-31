# Báo cáo QA Frontend — Hệ sinh thái NOLAK (UI/UX, Endorsed Brand & WCAG 2.1)

- **Ngày kiểm thử:** 31/12/2026
- **Thực hiện bởi:** Agent 3 — QA Test Frontend (độc lập, **READ-ONLY** trên mã nguồn ứng dụng)
- **Nguồn quy chuẩn (Single Source of Truth):** [NOLAK_BRAND_BRAIN.md](file:///home/antigravity/NOLAK_BRAND_BRAIN.md)
- **Script kiểm thử tự động:**
  - [qa_frontend_audit.py](file:///home/antigravity/nolak-app/scripts/qa_frontend_audit.py)
  - [qa-frontend-audit.mjs](file:///home/antigravity/nolak-app/scripts/qa-frontend-audit.mjs) (wrapper Node chạy `python3 scripts/qa_frontend_audit.py` và truyền nguyên exit code)
- **Lệnh chạy lại:** `node scripts/qa-frontend-audit.mjs` (tại `/home/antigravity/nolak-app`)
- **Thư mục ảnh chụp màn hình & dữ liệu thô:**
  `/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e123b647-f944-44c5-a54a-6630ca8371fb/scratch/qa-screenshots/`
  - Raw JSON: `qa_audit_results.json`

---

## 1. Tóm tắt kết quả

| Chỉ số | Giá trị |
| :--- | :--- |
| Tổng số kiểm tra tự động | **123** |
| **PASS** | **117** |
| **WARN** | **2** |
| **FAIL** | **4** (gồm **2 lỗi gốc duy nhất** lặp lại trên cả Desktop & Mobile) |
| Vi phạm **LUẬT ĐỎ WCAG** (chữ/icon trắng trên `#10B981`) | **0** |
| Outbound / external network requests (kể cả font CDN) | **0** |
| Request `POST`/`PUT`/`PATCH` hoặc upload payload | **0** |
| Console errors / Uncaught page errors | **0 / 0** |
| Horizontal overflow (`1440×900` & `390×844`) | **0** |

> **Đánh giá tổng thể:** Nền tảng UI/UX, Endorsed Brand, Logo N+K, native `<dialog>`, local fonts, 0-upload network và xuất file `.xlsx` / `.pdf` đạt chất lượng **rất tốt** (`95.1%` check tự động PASS ngay lần đầu, không có vi phạm Luật Đỏ hay rò rỉ mạng). Tuy nhiên cần xử lý **1 lỗi WCAG AA thực tế (`4.33:1`)**, **1 lỗi hiển thị dấu ngoặc kép `((trống))`**, **1 lỗi cuộn trang khi đổi hash**, cùng vài điểm tinh chỉnh thẩm mỹ/nhất quán được liệt kê chi tiết ở Mục 4.

---

## 2. Bảng kết quả kiểm thử tự động (PASS / WARN / FAIL)

### 2.1. Tài sản tĩnh, OG, FB Cover & Favicons
| Kiểm tra | Kết quả | Chi tiết |
| :--- | :---: | :--- |
| `public/og/og-nolak-1200x630.png` & `dist/og/...` | PASS | PNG IHDR = `1200×630` (`65,366` bytes) |
| `public/og/fb-cover-820x312.png` & `dist/og/...` | PASS | PNG IHDR = `820×312` (`29,513` bytes) |
| `public/favicon-16x16.png` & `dist/favicon-16x16.png` | PASS | PNG IHDR = `16×16` (`298` bytes) |
| `public/favicon-32x32.png` & `dist/favicon-32x32.png` | PASS | PNG IHDR = `32×32` (`525` bytes) |
| `public/favicon.svg` | PASS | Đúng 3 path N+K chuẩn, không chứa `Nông Lạc` |
| `public/og/og-nolak-1200x630.svg` | PASS | Có nền Navy 900 `#172554`, card `#10B981` dùng chữ tối `#0F172A` |
| `index.html` & `dist/index.html` `og:title` | PASS | `"NOLAK — Khớp Excel &amp; Gom hóa đơn A4 ngay trên máy"` (không có `by Nông Lạc`) |
| `index.html` & `dist/index.html` không có CDN ngoài | PASS | 0 URL font/CDN bên ngoài |
| Local PDF fonts trong `dist/fonts/` | PASS | `LiberationSans-Regular.ttf` (`410,820` B), `LiberationSans-Bold.ttf` (`414,568` B) |
| Local UI `@fontsource` đã nạp qua `document.fonts` | PASS | `['Plus Jakarta Sans', 'Inter']` |

### 2.2. Endorsed Brand, Logo N+K & Microcopy cấm
| Kiểm tra | Kết quả | Chi tiết |
| :--- | :---: | :--- |
| `<header>` sạch (không chứa `Nông Lạc` / `by Nông Lạc`) | PASS | Đạt trên mọi màn hình Desktop & Mobile |
| `<footer>` đủ thông tin bảo chứng | PASS | Có `by Nông Lạc`, `Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc`, `nonglac.vn` |
| Privacy Modal đủ thông tin bảo chứng | PASS | Có đầy đủ `by Nông Lạc` + tên pháp nhân đầy đủ + `nonglac.vn` |
| `#/about` đủ thông tin bảo chứng | PASS | Có đầy đủ `by Nông Lạc` + tên pháp nhân đầy đủ + `nonglac.vn` |
| `EndorsedBrandLockup` tỷ lệ `<= 28%` & màu `#475569` | PASS | Tất cả vị trí (`footer`, `dialog`, `main`): `11px / 40px = 27.5%`, `rgb(71, 85, 105)` |
| SVG Logo N+K đúng 3 path chuẩn, `role="img"`, `aria-label="NOLAK"`, `viewBox="0 0 32 32"` | PASS | Đạt trên `header`, `footer`, `dialog`, `main` mọi route |
| Không có `ALL CAPS` trên tiêu đề/nút | PASS | 0 vi phạm |
| Không chứa 6 microcopy kỹ thuật cấm (`Upload .xlsx`, `Parse client-side`, `Error 422`, `NaN`, `Levenshtein Threshold`, `Generate PDF Blob`) | PASS | Đạt trên mọi màn hình & modal |

### 2.3. Kiểm thử luồng chức năng, Modal, Accessibility & Xuất file
| Màn hình / Tính năng | Kết quả | Chi tiết |
| :--- | :---: | :--- |
| Server startup `http://localhost:4173/` | PASS | Trả `200 OK`; đã dừng hẳn tiến trình server trong `finally` (port 4173 đã đóng) |
| Privacy Modal (`Cam kết Bảo mật`) | PASS | Thẻ `<dialog>`, `role=null`, `aria-modal=null`, `aria-labelledby="_r_0_"`, `closedby="any"`, đóng bằng `Esc` |
| Terms Modal (`Điều khoản Sử dụng`) | PASS | Thẻ `<dialog>`, `role=null`, `aria-modal=null`, `aria-labelledby="_r_1_"`, `closedby="any"`, đóng bằng `Esc` |
| `NOLAK Sheet` Điểm chạm 1 (idle privacy) | PASS | Hiển thị `"xử lý ngay trên máy bạn, không gửi lên mạng"` |
| `NOLAK Sheet` nạp dữ liệu mẫu & KPI | PASS | Đủ 5 KPI (`Tổng dòng rà soát`, `Khớp 100%`, `Khớp gần đúng`, `Lỗi / Lệch`, `Tổng chênh lệch tuyệt đối`) |
| `NOLAK Sheet` các tab filter tương tác | PASS | `Tất cả`: 25 dòng/trang 1 (tổng 26), `Khớp 100%`: 10, `Khớp gần đúng`: 9, `Lỗi / Lệch`: 7, `Ô tiền bất thường`: 2 |
| `NOLAK Sheet` Điểm chạm 3 (banner nhảy tới dòng lỗi) | PASS | Click nút nhảy lỗi cuộn đúng & gắn `.row-highlight-pulse` lên dòng `HD014` |
| `NOLAK Sheet` `.table-wrapper` a11y | PASS | `tabindex="0"`, `role="region"`, `aria-labelledby="_r_2_"` trỏ tới heading `sr-only` tồn tại |
| `NOLAK Sheet` màu ngữ nghĩa & icon cảnh báo | PASS | `.row-exact` `7.29:1`, `.row-fuzzy` `6.84:1`, `.row-mismatch` `7.30:1`; `missingIcon = 0` cho mọi dòng |
| `NOLAK Sheet` chiều cao dòng `td`/`th` `>= 1.5` | PASS | Desktop `182/182` ô đạt; Mobile `175/175` ô đạt; mọi `h1`–`h3` `>= 1.25` |
| `NOLAK Sheet` xuất `.xlsx` cục bộ | PASS | `NOLAK_Ket_qua_doi_chieu.xlsx` (`37,466` B, header `PK\x03\x04`), **0 network request** |
| `NOLAK Bill` Điểm chạm 1 & tạo 4 hóa đơn mẫu | PASS | Đủ 4 chứng từ mẫu, tổng `2.246.000 ₫` |
| `NOLAK Bill` `.num-vnd` | PASS | Desktop & Mobile: `6` phần tử hiển thị + `4` input đạt `tabular-nums`, `right`, `nowrap`, định dạng VNĐ `\u00A0₫` |
| `NOLAK Bill` khung xem trước A4 | PASS | Tỷ lệ `0.7071` (`210/297`), lề trái `9.48%` (`≈ 20mm`), khối chữ ký đáy `10.22%` (`≈ 30mm`), chân trang `3.36%` (`≈ 10mm`), đủ 3 cột ký + logo đơn sắc + dòng `"Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn"` |
| `NOLAK Bill` xuất PDF trình ký cục bộ | PASS | `NOLAK_Bang_ke_hoa_don_2x2.pdf` (`131,635` B, header `%PDF-1.7`), chỉ tải 2 file font nội bộ `/fonts/LiberationSans-*.ttf`, **0 request bất thường** |

### 2.4. Các mục FAIL / WARN tự động
| # | Mức | Màn hình | Kiểm tra | Chi tiết đo được |
| :-: | :-: | :--- | :--- | :--- |
| 1 | **FAIL** | `Sheet (#/sheet Desktop)` | WCAG 2.1 contrast (`>= 4.5:1`) | `3` phần tử `span.italic.text-[#64748B]` (`"(Không có)"`) trên nền `.row-mismatch` (`rgb(255, 241, 242)`): **`4.33:1`** (`< 4.5:1`) |
| 2 | **FAIL** | `Sheet (Mobile 390×844)` | WCAG 2.1 contrast (`>= 4.5:1`) | Giống #1 (`3` phần tử `"(Không có)"` đạt **`4.33:1`**) |
| 3 | **FAIL** | `Sheet (#/sheet Desktop)` | `.num-vnd` format | `1` ô `td.num-vnd.font-medium` chứa giá trị lỗi thô `"chưa rõ"` (dòng `HD014` bất thường) → script gắn cờ `missing ₫` |
| 4 | **FAIL** | `Sheet (Mobile 390×844)` | `.num-vnd` format | Giống #3 (`td.num-vnd.font-medium` chứa `"chưa rõ"`) |
| 5 | **WARN** | `Bill (#/bill Desktop)` | WCAG 2.1 contrast (aria-hidden) | Nhãn trang trí `Lề đóng gáy 20mm` (`text-[#1E3A8A]/70` trên `bg-[#EFF6FF]/45` pha nền trắng = `rgb(95, 116, 173)` / `rgb(248, 251, 255)`): **`4.41:1`** (`< 4.5:1`) |
| 6 | **WARN** | `Bill (Mobile 390×844)` | WCAG 2.1 contrast (aria-hidden) | Giống #5 (`4.41:1`) |

### 2.5. Kiểm toán mạng Zero-Upload
- **Tổng số sự kiện request ghi nhận:** `75` (`67` HTTP cục bộ + `8` URL `blob:` nội bộ trình duyệt).
- **Host HTTP/HTTPS duy nhất:** `{('http', 'localhost', 4173)}`.
- **Fetch requests duy nhất:** `http://localhost:4173/fonts/LiberationSans-Regular.ttf` và `http://localhost:4173/fonts/LiberationSans-Bold.ttf`.
- **External / CDN requests:** `0`.
- **POST / PUT / PATCH / payload upload:** `0`.

---

## 3. Đánh giá thẩm mỹ & bố cục trực quan qua ảnh chụp màn hình

Đã mở và kiểm tra trực tiếp cả **8 ảnh chụp** trong thư mục scratch:
1. `hub-desktop.png` — Tổng thể rất sạch sẽ, bình tĩnh, chuẩn thẩm mỹ văn phòng Việt Nam. Font `Plus Jakarta Sans` & `Inter` hiển thị sắc nét, dấu tiếng Việt thoáng, khoảng trắng hợp lý. Header sạch tuyệt đối, Footer đúng cấu trúc Endorsed Brand. *Ghi chú nhỏ:* tiêu đề Hero rớt từ `"số liệu"` lẻ xuống dòng thứ 3.
2. `privacy-modal-desktop.png` — Native `<dialog>` hiển thị rất chuyên nghiệp: nền backdrop mờ dịu, khối `EndorsedBrandLockup` nổi bật vừa phải, phân cấp tiêu đề/bullet dễ đọc, nút `Đã hiểu, đóng lại` rõ ràng.
3. `about-desktop.png` — Nội dung rõ ràng, 4 thẻ nguyên tắc hài hòa, màu nút chuẩn WCAG. *Phát hiện lỗi UX thật:* do không cuộn về đầu trang khi `hashchange` xảy ra (từ nút `Điều khoản Sử dụng` ở Footer), viewport còn ở giữa trang khiến `<header>` `sticky` xuất hiện đè giữa ảnh.
4. `sheet-desktop.png` — Màu ngữ nghĩa 3 trạng thái (xanh/vàng/đỏ) dịu mắt, dễ phân biệt kèm icon; khung highlight `#1E3A8A` khi bấm nhảy tới dòng `HD014` cực kỳ rõ ràng. *Phát hiện:* `((trống))` lặp ngoặc kép ở banner vàng; nút `Tải bảng kết quả` bị lặp 2 lần gần nhau; sticky header che mất hàng KPI trong ảnh full-page khi trang đang ở vị trí scroll do `scrollIntoView`.
5. `bill-desktop.png` — Bố cục 2 cột rất trực quan, danh sách 4 hóa đơn mẫu rõ ràng, cột tiền `input` và tổng cộng `2.246.000 ₫` thẳng hàng `tabular-nums`, khung xem trước A4 đúng tỷ lệ. *Ghi chú nhỏ:* nhãn xoay `"Lề đóng gáy 20mm"` hơi mờ (`/70`) và sát mép trái.
6. `hub-mobile.png` — Rất đẹp trên `390×844`, 0 tràn ngang, header mobile gọn (`Zalo` + hamburger menu), các thẻ công cụ, sơ đồ 3 bước và FAQ xếp dọc thoáng mắt.
7. `sheet-mobile.png` — Container query (`@container (width < 640px)`) biến từng dòng bảng thành thẻ dữ liệu cực kỳ dễ đọc trên điện thoại! Không bị tràn ngang, nút filter và tìm kiếm bố trí hợp lý.
8. `bill-mobile.png` — Xếp dọc mượt, không tràn ngang. *Ghi chú nhỏ:* trong khung A4 thu nhỏ ở mobile, dòng chân trang `"Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn"` bị `truncate` cắt bớt phần cuối, và chữ xoay `"Lề đóng gáy 20mm"` hơi cấn vào viền trái.

---

## 4. Danh sách Bug & Khuyến nghị chi tiết cho Main Agent

### P1 — Lỗi WCAG cần sửa ngay
1. **Độ tương phản `"(Không có)"` trong dòng lỗi/lệch chỉ đạt `4.33:1` (< `4.5:1`)**
   - **Vị trí:** [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L797) và [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L814)
   - **Hiện trạng:** `<span className="italic text-[#64748B]">(Không có)</span>` nằm trên nền `.row-mismatch` (`#FFF1F2`), tương phản đo được `4.33:1` (fail WCAG AA cả Desktop & Mobile).
   - **Khuyến nghị sửa:** Đổi `text-[#64748B]` thành `text-[#475569]` (Slate 600 — đạt `> 6.8:1` trên `#FFF1F2`, `#FFFBEB` và `#ECFDF5`).

### P2 — Lỗi UX, Microcopy & Nhất quán code
2. **Hiển thị lặp dấu ngoặc `((trống))` trên banner Điểm chạm 3 của `NOLAK Sheet`**
   - **Vị trí:** [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L560), [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L601) và [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L623)
   - **Hiện trạng:** `sheetEngine.ts` gán `rawValue: rawAmount || '(trống)'`, sau đó `NolakSheetTool.tsx:623` bọc thêm `({anom.rawValue})` → hiển thị `Bảng A · Dòng 16 ((trống))`.
   - **Khuyến nghị sửa:** Ở `sheetEngine.ts` đổi thành `'trống'` (hoặc ở `NolakSheetTool.tsx` bỏ cặp ngoặc bọc ngoài khi `rawValue` đã có ngoặc).

3. **Không tự cuộn lên đầu trang khi chuyển route qua `hashchange` (Back/Forward hoặc URL trực tiếp)**
   - **Vị trí:** [App.tsx](file:///home/antigravity/nolak-app/src/App.tsx#L43-L47)
   - **Hiện trạng:** Hàm `navigate()` có gọi `window.scrollTo({ top: 0, behavior: 'smooth' })`, nhưng listener `onHashChange` không cuộn về đầu trang. Khi điều hướng từ cuối trang (ví dụ sau khi mở Terms Modal ở footer), trang mới giữ nguyên vị trí cuộn cũ.
   - **Khuyến nghị sửa:** Thêm `window.scrollTo({ top: 0, behavior: 'auto' })` trong `onHashChange`.

4. **Class `text-left` xung đột với `.num-vnd` trên KPI `"Tổng chênh lệch tuyệt đối"`**
   - **Vị trí:** [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L662) và [index.css](file:///home/antigravity/nolak-app/src/index.css#L72-L76)
   - **Hiện trạng:** `<p className="font-kpi num-vnd ... text-left">` có `text-left` nhưng vì `.num-vnd` không nằm trong `@layer`, CSS thực tế luôn ép `text-align: right`.
   - **Khuyến nghị sửa:** Bỏ class `text-left` thừa (giữ căn phải theo đúng chuẩn Brand Brain cho `.num-vnd`).

5. **Phân biệt hiển thị giá trị lỗi thô (`"chưa rõ"`) khỏi class `.num-vnd`**
   - **Vị trí:** [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L803-L828)
   - **Hiện trạng:** Dữ liệu mẫu `HD014` có ô số tiền là `"chưa rõ"`. Khi render trực tiếp trong `<td className="num-vnd">`, chữ lỗi thô được ép `white-space: nowrap` và gắn class số tiền VNĐ (nên script audit gắn cờ `missing ₫`). Không có `NaN` — đây là hành vi có chủ đích để hiện nguyên gốc ô lỗi.
   - **Khuyến nghị sửa:** Khi `row.amountA === null && row.rawAmountA`, cân nhắc bỏ `num-vnd` trên ô lỗi chữ hoặc gắn `data-invalid-amount="true"` để tách biệt rõ dữ liệu tiền hợp lệ với giá trị lỗi thô; đồng thời cho phép wrap nếu chuỗi lỗi người dùng nhập quá dài.

6. **Sai lệch câu chữ trong minh họa SVG `guide-nolak-bill.svg`**
   - **Vị trí:** [guide-nolak-bill.svg](file:///home/antigravity/nolak-app/public/visuals/guide-nolak-bill.svg#L129)
   - **Hiện trạng:** Ghi `"Chữ ký cách đáy 20mm"`, trong khi [NOLAK_BRAND_BRAIN.md](file:///home/antigravity/NOLAK_BRAND_BRAIN.md#L128) và [nolakCopy.ts](file:///home/antigravity/nolak-app/src/content/nolakCopy.ts#L232) quy định `"cách chân trang 20mm"` (tức bắt đầu từ `y >= 30mm` tính từ đáy trang A4).
   - **Khuyến nghị sửa:** Đổi thành `"Chữ ký cách chân trang 20mm"`.

### P3 — Tinh chỉnh thẩm mỹ & hoàn thiện nhỏ
7. **Nhãn trang trí `"Lề đóng gáy 20mm"` trong xem trước A4 (`NOLAK Bill`) đạt `4.41:1` & hơi sát mép trái trên Mobile**
   - **Vị trí:** [NolakBillTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakBillTool.tsx#L714)
   - **Khuyến nghị sửa:** Bỏ opacity `/70` (`text-[#1E3A8A]/70` → `text-[#1E3A8A]`) để đạt tương phản `> 9:1`; căn giữa theo trục ngang bằng `left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90` để không cấn mép viền trên mobile `390px`.
8. **Chân trang trong khung A4 preview trên mobile `390px` bị `truncate`**
   - **Vị trí:** [NolakBillTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakBillTool.tsx#L842)
   - **Khuyến nghị sửa:** Cho phép chữ co nhẹ bằng `text-[clamp(4.5px,1.5vw,6px)]` hoặc xuống dòng gọn trong xem trước để không cắt mất `nolak.vn` trên màn hình hẹp.
9. **Hai nút `"Tải bảng kết quả"` xuất hiện gần nhau trong `NOLAK Sheet`**
   - **Vị trí:** [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L528-L537) và [NolakSheetTool.tsx](file:///home/antigravity/nolak-app/src/components/NolakSheetTool.tsx#L589-L596)
   - **Khuyến nghị sửa:** Giữ 1 nút chính trong banner hoàn thành Điểm chạm 4 (tránh lặp CTA sát nhau, đặc biệt trên mobile).
10. **Cân đối ngắt dòng Hero Headline (`HomeHub.tsx`)**
    - **Vị trí:** [HomeHub.tsx](file:///home/antigravity/nolak-app/src/components/HomeHub.tsx#L128)
    - **Khuyến nghị sửa:** Thêm `text-balance` vào `<h1>` để tránh từ `"số liệu"` rơi lẻ dòng cuối.
11. **Thẻ heading trong `NativeModalDialog` (`LegalModals.tsx`)**
    - **Vị trí:** [LegalModals.tsx](file:///home/antigravity/nolak-app/src/components/LegalModals.tsx#L87)
    - **Ghi chú:** Dùng `<h1>` trong `<dialog>` hợp lệ với modal cô lập, nhưng đổi sang `<h2>` sẽ đảm bảo toàn tài liệu luôn chỉ có một `<h1>` nếu chạy trình quét heading phẳng.
12. **Xác nhận logic `HD011` (`Trần Minh Hùng` ↔ `Trần Minh Dũng`)**
    - **Vị trí:** [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L679), [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L1075), [sheetEngine.ts](file:///home/antigravity/nolak-app/src/engine/sheetEngine.ts#L1102)
    - **Kết luận:** **Không phải bug tự ghép sai** — engine khớp theo **Mã chứng từ `HD011` + cùng số tiền `5.800.000 ₫`** và chủ động gắn trạng thái **`Khớp gần đúng` (vàng)** kèm ghi chú `"(tên viết khác)"` để kế toán rà soát thay vì báo `Khớp 100%`. Có thể cân nhắc giữ nguyên vì sát nghiệp vụ kế toán thực tế.

---

## 5. Xác nhận phạm vi READ-ONLY
- **Không** chỉnh sửa bất kỳ file nào trong `src/*`, `public/*`, `index.html`, `package.json`, `server.mjs`.
- **Chỉ** tạo 3 tệp theo đúng phạm vi Agent 3:
  1. `/home/antigravity/nolak-app/scripts/qa_frontend_audit.py`
  2. `/home/antigravity/nolak-app/scripts/qa-frontend-audit.mjs`
  3. `/home/antigravity/QA_FRONTEND_REPORT.md`
- Đã xác nhận cổng `4173` được giải phóng sau khi chạy script.
