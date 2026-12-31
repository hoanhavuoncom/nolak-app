# NOLAK — MASTER AGENT BRAIN & DESIGN SYSTEM RULES (v1.0)

> **Single Source of Truth (Nguồn sự thật duy nhất)** cho toàn bộ thiết kế, kỹ thuật, nội dung UX, pháp lý và kiểm thử hệ sinh thái **NOLAK**.

---

## 1. VAI TRÒ & NGUYÊN TẮC BẢO MẬT 100% CLIENT-SIDE

- **Đơn vị chủ quản (Endorsement):** Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (`nonglac.vn`).
- **Tệp người dùng mục tiêu:** Dân văn phòng, kế toán, HR, sale thị trường tại Việt Nam (22–40 tuổi), quá tải bởi thao tác lặp lại trên Excel/Zalo/hóa đơn và cực kỳ nhạy cảm với rủi ro lộ dữ liệu tài chính.
- **Nguyên tắc bất di bất dịch (100% Client-side / Zero-Upload):**
  - Mọi thao tác đọc/khớp file Excel (`SheetJS` / `xlsx`), xử lý ảnh hóa đơn, tạo PDF (`pdf-lib` / `jsPDF` / `Canvas`), hoặc tính toán số liệu **PHẢI** chạy 100% cục bộ trên trình duyệt người dùng.
  - **TUYỆT ĐỐI KHÔNG** gửi file người dùng, nội dung bảng tính, ảnh hóa đơn hoặc số liệu tài chính lên bất kỳ server hay API bên thứ ba nào.
  - Toàn bộ font chữ UI và font Unicode xuất PDF phải được đóng gói nội bộ (bundled locally), không gọi CDN bên ngoài khi vận hành.
  - Đóng tab là xóa sạch dữ liệu khỏi bộ nhớ (và chủ động thu hồi `Blob URL` sau khi sử dụng/xuất file).

---

## 2. KIẾN TRÚC THƯƠNG HIỆU (ENDORSED BRAND)

- **Tách vai rõ ràng:** **NOLAK** dẫn đầu 100% trải nghiệm công sở – tài chính – dữ liệu; **Nông Lạc** chỉ đóng vai trò bảo chứng pháp nhân.
- **Quy tắc hiển thị dòng bảo chứng `by Nông Lạc`:**
  - **Bắt buộc có tại:**
    1. Footer toàn trang (kèm tên pháp nhân đầy đủ **Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc** + link `https://nonglac.vn`).
    2. Hộp thoại Cam kết Bảo mật (Privacy Modal).
    3. Trang Giới thiệu (`Giới thiệu`).
    4. Dòng chân trang PDF xuất ra từ `NOLAK Bill`.
  - **Tỷ lệ & màu sắc:** Chiều cao chữ `by Nông Lạc` `≤ 28%` chiều cao chữ `NOLAK` (ví dụ: `NOLAK` `40px` / `by Nông Lạc` `11px` → `27.5%`), dùng màu trung tính `#475569`. **CẤM** dùng màu xanh lá nông nghiệp hoặc icon cây/lá cạnh logo NOLAK.
  - **Cấm đặt tại:**
    - Header điều hướng chính (chỉ hiển thị logo `NOLAK` + tên công cụ con như `Sheet`, `Bill`).
    - Favicon (`favicon.svg`, `favicon-16x16.png`, `favicon-32x32.png`).
    - App Icon.
    - Tiêu đề Open Graph rút gọn (`og:title`).
- **Quy tắc đặt tên & Màu định danh nhánh (Product Accent):**
  - Công thức: `NOLAK + [1 danh từ tiếng Anh đơn âm tiết, tối đa 5 ký tự]`.
  - **`NOLAK Sheet`** (Khớp 2 file Excel lệch chuẩn): `#10B981` — Chữ AAA trên nền nhạt: `#065F46` trên `#ECFDF5`.
  - **`NOLAK Bill`** (Gom ảnh hóa đơn lên A4, xuất PDF trình ký): `#2563EB` — Chữ AAA trên nền nhạt: `#1E3A8A` trên `#EFF6FF`.
  - **`NOLAK Text`** (Chuẩn hóa văn bản / tách cột): `#7C3AED` — Chữ AAA trên nền nhạt: `#4C1D95` trên `#F5F3FF`.
  - **`NOLAK Tax`** (Tra cứu MST / Thuế / XML): `#D97706` — Chữ AAA trên nền nhạt: `#78350F` trên `#FFFBEB`.

---

## 3. HỆ THỐNG LOGO SVG CHUẨN (LƯỚI 32×32, KHÔNG TỰ VẼ LẠI)

Luôn sử dụng chính xác vector N+K (lưới `32×32px`, khớp nối `45°`), chuẩn hóa `xmlns="http://www.w3.org/2000/svg"` dạng chuỗi thuần:

- **Bản màu chuẩn (Header / Light UI):**
  ```svg
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32" role="img" aria-label="NOLAK">
    <path d="M4 4 H10 V17 L18 4 H24 V28 H18 V15 L10 28 H4 Z" fill="#1E3A8A"/>
    <path d="M21 16 L28 6 H22.5 L17.5 13.5 Z" fill="#10B981"/>
    <path d="M21 16 L28 26 H22.5 L17.5 18.5 Z" fill="#10B981"/>
  </svg>
  ```
- **Bản nền tối / App Icon (`#1E3A8A` / `#172554`):**
  - Chữ **N** dùng `#FFFFFF`.
  - Nhánh **K** dùng `#34D399` (hoặc `#10B981` trên nền `#1E3A8A`).
- **Bản đơn sắc (In ấn / PDF Watermark):**
  - Chữ **N** dùng `fill="currentColor"`.
  - Nhánh **K** dùng `fill="currentColor" opacity="0.6"`.
- **CẤM:** Kéo dãn tỷ lệ, xoay nghiêng, thêm bóng đổ 3D / gradient hoặc đổi nhánh K sang đỏ / cam.

---

## 4. HỆ MÀU 50–900 & LUẬT TƯƠNG PHẢN WCAG 2.1

- **Nolak Navy (Primary):**
  `50:#EFF6FF`, `100:#DBEAFE`, `200:#BFDBFE`, `300:#93C5FD`, `400:#60A5FA`, `500:#3B82F6`, `600:#2563EB`, `700:#1D4ED8`, `800:#1E3A8A` (Primary), `900:#172554`.
- **Nolak Emerald (Action / Match):**
  `50:#ECFDF5`, `100:#D1FAE5`, `200:#A7F3D0`, `300:#6EE7B7`, `400:#34D399`, `500:#10B981` (Accent), `600:#059669`, `700:#047857`, `800:#065F46`, `900:#064E3B`.
- **Slate Surface (Nền dịu mắt 8h/ngày):**
  - Canvas: `#F8FAFC`
  - Surface: `#FFFFFF`
  - Subtle: `#F1F5F9`
  - Border: `#E2E8F0` / `#CBD5E1`
  - Text Primary: `#0F172A`
  - Text Secondary: `#334155`
  - Text Muted: `#475569`
- **Focus Ring:** `0 0 0 3px rgba(16, 185, 129, 0.35)`.
- **LUẬT CẤM WCAG:**
  - **TUYỆT ĐỐI KHÔNG** đặt chữ/icon trắng (`#FFFFFF`) trên nền `#10B981` (tỷ lệ `2.54:1` — Fail WCAG).
  - Nút CTA chính chữ trắng: Dùng nền `#1E3A8A` (hover `#172554`) hoặc `#047857` (hover `#065F46`).
  - Nếu dùng nền `#10B981` cho nút / badge: Bắt buộc dùng chữ tối `#0F172A` (`7.04:1` — AAA).
- **Màu ngữ nghĩa bảng đối chiếu Excel (`NOLAK Sheet`):**
  - **Khớp 100% (Exact Match):** nền `#ECFDF5`, viền trái `3px solid #10B981`, chữ `#065F46`.
  - **Khớp gần đúng (Fuzzy Match):** nền `#FFFBEB`, viền trái `3px solid #F59E0B`, chữ `#92400E`.
  - **Lỗi / Thiếu dữ liệu (Mismatch):** nền `#FFF1F2`, viền trái `3px solid #E11D48`, chữ `#9F1239` (luôn kèm icon cảnh báo hỗ trợ người mù màu).

---

## 5. KIỂU CHỮ & ĐỊNH DẠNG SỐ LIỆU TÀI CHÍNH

- **Fonts (đóng gói cục bộ qua `@fontsource`):**
  - `Plus Jakarta Sans`: Tiêu đề, KPI.
  - `Inter`: Body, UI, bảng dữ liệu.
  - `JetBrains Mono`: MST, mã phiên, code.
- **An toàn dấu tiếng Việt:**
  - `line-height >= 1.25` cho heading (khuyến nghị `1.3`).
  - `line-height >= 1.5` cho ô bảng tính (khuyến nghị `1.55`) để không cắt dấu kép (`Ặ`, `Ộ`, `Ự`).
  - Không dùng `ALL CAPS` cho câu dài quá 4 từ.
- **Cột số / tiền tệ:**
  - Bắt buộc: `font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap;`
- **Định dạng VNĐ:**
  - Dấu chấm (`.`) phân cách hàng nghìn.
  - Dấu phẩy (`,`) phân cách thập phân.
  - Cách 1 khoảng trắng không ngắt (`\u00A0`) trước ký hiệu `₫` (ví dụ: `14.250.000 ₫`).

---

## 6. GIỌNG VĂN UX MICROCOPY (GIẢI PHÓNG ÁP LỰC CÔNG SỞ)

- **Cá tính:** Đồng nghiệp giỏi công cụ — trầm tĩnh, thẳng thắn, tôn trọng thời gian, không đổ lỗi người dùng.
- **Cấm thuật ngữ kỹ thuật khô khan trên UI:** Không viết `Upload .xlsx`, `Parse client-side`, `Error 422`, `NaN`, `Levenshtein Threshold`, `Generate PDF Blob`.
- **4 điểm chạm bắt buộc:**
  1. **Mới vào trang:** Xóa nghi ngờ bảo mật (*"Kéo thả file vào đây — xử lý ngay trên máy bạn, không gửi lên mạng"*).
  2. **Đang xử lý:** Minh bạch tiến độ (*"Đang so khớp 2.450 dòng và gom tên bị lệch dấu..."*).
  3. **Báo lỗi:** Nói nguyên nhân đời thường + chỉ nút sửa ngay (*"Cột 'Số tiền' có 4 ô bỏ trống hoặc chứa chữ. Bấm để nhảy tới dòng cần sửa"*).
  4. **Hoàn thành:** Chốt kết quả cụ thể (*"Xong! Đã khớp 1.980/2.000 dòng. Tải file kết quả ngay"*).

---

## 7. QUY CHUẨN ĐIỂM CHẠM PDF & MẠNG XÃ HỘI

- **PDF xuất từ `NOLAK Bill` (khổ A4 `210×297mm` = `595.28×841.89pt`):**
  - Lề trái đóng gáy: `20mm`.
  - Lề trên / phải: `12mm`.
  - Vùng chân trang thương hiệu: cao `10mm` (`y: 0..10mm`).
  - Khoảng cách vùng chữ ký duyệt tới vùng chân trang: tối thiểu `18mm` (thiết kế chuẩn `20mm`, tức khối chữ ký bắt đầu từ `y >= 30mm` tính từ đáy trang).
  - **Cấm** đóng dấu chéo đè lên ảnh hóa đơn.
  - Chỉ in 1 dòng đơn sắc xám `#64748B`, cỡ `7.5pt`:
    `[Icon N+K đơn sắc] Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn`
  - Dùng font Unicode nhúng trực tiếp (`LiberationSans-Regular.ttf` / `LiberationSans-Bold.ttf`) để hiển thị chuẩn 100% dấu tiếng Việt và ký hiệu `₫`.
- **Open Graph (chia sẻ Zalo / Facebook):**
  - Kích thước: `1200×630px`, nền `#172554`.
  - Vùng an toàn trung tâm: `960×500px`.
  - Cỡ chữ tiêu đề: `>= 36px`.
  - Không đặt `by Nông Lạc` trong tiêu đề Open Graph rút gọn (`og:title`).
- **Facebook Cover:** `820×312px`.

---

## 8. CHECKLIST NGHIỆM THU BẮT BUỘC

1. 100% xử lý dữ liệu người dùng diễn ra ở client-side (0 request gửi file / số liệu ra ngoài)?
2. Không có chữ trắng đặt trên nền `#10B981`?
3. Mọi cột tiền tệ đã bật `tabular-nums`, căn phải, đúng định dạng VNĐ (`14.250.000 ₫`)?
4. Header sạch sẽ (không dính `by Nông Lạc`), Footer có đủ pháp nhân **Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc** (`nonglac.vn`)?
5. 100% thông báo UI / lỗi dùng tiếng Việt công sở tự nhiên?
