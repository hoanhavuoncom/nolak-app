# NOLAK — Bộ công cụ tiện ích văn phòng Zero-Upload

> **Bản chạy trực tiếp (HTTPS miễn phí trên GitHub Pages):** https://hoanhavuoncom.github.io/nolak-app/
> - Mở thẳng **NOLAK Sheet** (Khớp 2 file Excel lệch chuẩn): https://hoanhavuoncom.github.io/nolak-app/#/sheet
> - Mở thẳng **NOLAK Bill** (Gom ảnh hóa đơn A4 xuất PDF trình ký): https://hoanhavuoncom.github.io/nolak-app/#/bill

---

## Nguyên tắc bảo mật 100% Client-side (Zero-Upload)
- Mọi thao tác đọc/so khớp bảng tính (`SheetJS`), xử lý ảnh hóa đơn và tạo file PDF (`pdf-lib` + `@pdf-lib/fontkit`) đều chạy **100% cục bộ trên trình duyệt người dùng**.
- **Không gửi** file Excel, ảnh hóa đơn, MST hay số liệu tài chính lên bất kỳ máy chủ hay API bên thứ ba nào.
- Đóng tab là xóa sạch dữ liệu khỏi bộ nhớ (kèm cơ chế thu hồi `Blob URL` chủ động).
- Bộ phông giao diện (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`) và phông PDF tiếng Việt (`LiberationSans`) được đóng gói hoàn toàn nội bộ.

## Hai công cụ đang hoạt động
1. **`NOLAK Sheet`**
   - Kéo thả 2 file `.xlsx` / `.xls` / `.csv` hoặc thử ngay với bộ dữ liệu mẫu 24 dòng.
   - Thuật toán so khớp tên tiếng Việt không dấu, đảo thứ tự chữ (`"Nguyen Van A"` ↔ `"Nguyễn A Văn"`), có **Guard tên gọi chính** (không tự ghép nhầm `"Nguyễn Văn A"` với `"Nguyễn Văn B"`).
   - Xử lý **5.000 × 5.000 dòng dưới 400ms** ngay trên trình duyệt.
   - Tô màu ngữ nghĩa 3 trạng thái đạt chuẩn WCAG 2.1 (kèm icon cho người mù màu), banner nhảy thẳng tới ô tiền lỗi/trống, xuất `.xlsx` 2 sheet.
2. **`NOLAK Bill`**
   - Kéo thả nhiều ảnh JPG/PNG/WebP (tự cảnh báo khi chọn nhầm ảnh iPhone HEIC).
   - Tự xếp lưới A4 (`2×2` hoặc `2×3`), chừa lề trái **đóng gáy 20mm**, cộng tổng tiền VNĐ chính xác tuyệt đối (`BigInt` scaled).
   - Xuất PDF trình ký có khối 3 chữ ký duyệt cách dải chân trang đơn sắc `10mm` đúng `20mm`, **không đóng dấu chéo đè lên hóa đơn gốc**.

## Tài liệu kèm theo (`docs/`)
- [NOLAK_BRAND_BRAIN.md](docs/NOLAK_BRAND_BRAIN.md) — Nguồn sự thật duy nhất (Brand Brain & Design System v1.0)
- [MARKETING_GROWTH_PLAN.md](docs/MARKETING_GROWTH_PLAN.md) — Phễu chuyển đổi, UTM, KPI và kế hoạch ra mắt 14 ngày
- [QA_FRONTEND_REPORT.md](docs/QA_FRONTEND_REPORT.md) — Báo cáo kiểm thử giao diện, WCAG 2.1 & Zero-Upload Network
- [QA_ENGINE_REPORT.md](docs/QA_ENGINE_REPORT.md) — Báo cáo kiểm thử đơn vị & stress test `5.000×5.000` dòng

## Chạy cục bộ
```bash
bun install
bun run dev      # Khởi chạy môi trường phát triển
bun run test     # Chạy 32 unit test & stress test (Vitest)
bun run build    # Biên dịch TypeScript & đóng gói dist/
```

---

*Sản phẩm **NOLAK** được phát triển và bảo chứng pháp nhân **by Nông Lạc** — **Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc** ([nonglac.vn](https://nonglac.vn)).*
