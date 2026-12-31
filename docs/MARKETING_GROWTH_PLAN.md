# NOLAK — KẾ HOẠCH TĂNG TRƯỞNG & TRACKING PRIVACY-FIRST (14 NGÀY RA MẮT)

> **Định vị tăng trưởng:** Biến mỗi thao tác lặp lại cuối tháng của kế toán, HR và sale thị trường Việt Nam thành một vòng lặp lan truyền tự nhiên (**0 đồng chi phí quảng cáo ban đầu**, **100% tôn trọng nguyên tắc Zero-Upload**).
>
> **Pháp nhân bảo chứng:** Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (`nonglac.vn`) — *by Nông Lạc*.

---

## 1. PHỄU CHUYỂN ĐỔI KHÉP KÍN (CLOSED-LOOP GROWTH FUNNEL)

```mermaid
flowchart LR
  A["Kênh kéo traffic\nZalo · Facebook · PDF Watermark"] --> B["Hub NOLAK\n(page_view + UTM)"]
  B --> C["Chọn công cụ\n(tool_selected: sheet / bill)"]
  C --> D["Kích hoạt thật\n(file_processed_count)"]
  D --> E["Nhận kết quả nhanh\n(match_completed_ms / pdf_exported)"]
  E --> F["Lan truyền tự nhiên\nPDF Watermark (nolak.vn) + Nút Chia sẻ Zalo"]
  F --> A
  E --> G["Quay lại kỳ lương/chốt sổ sau\n(Retention 30 ngày)"]
```

### Điểm bùng phát tâm lý người dùng tại mỗi tầng phễu
1. **Nhận biết (Awareness):** Nhấn đúng nỗi đau công sở (*"Cả buổi tối sửa VLOOKUP tên không dấu?"*, *"Chụp 20 hóa đơn gửi sếp bị lệch trang?"*) + hình OG `1200×630px` nét trên Zalo.
2. **Xóa rào cản nghi ngờ (Trust):** Huy hiệu *"Xử lý ngay trên máy — không gửi lên mạng"* + nút mở **Cam kết Bảo mật** (bảo chứng `by Nông Lạc`) + nút **"Thử ngay với bộ dữ liệu mẫu"** giúp người dùng tin trước khi kéo file thật.
3. **Kích hoạt (Activation — Time-to-Value < 30 giây):** Chạy đối chiếu `5.000` dòng dưới `1 giây` hoặc xếp `4` hóa đơn A4 kèm cộng VNĐ tự động.
4. **Lan truyền (Viral Loop):**
   - **Vòng lặp 1 (Nội bộ phòng kế toán/hành chính):** Mỗi PDF trình ký xuất từ `NOLAK Bill` có đúng 1 dòng chân trang đơn sắc `7.5pt` `#64748B`:
     `Gom bởi NOLAK Bill (by Nông Lạc) · Xử lý nội bộ · nolak.vn` — trưởng phòng, kế toán trưởng và đồng nghiệp thấy trực tiếp trên bản in/PDF trình ký sạch sẽ, không dấu chéo.
   - **Vòng lặp 2 (Nhóm Zalo công ty/ngành):** Nút **Chia sẻ Zalo** đính sẵn UTM `utm_source=zalo_share_peer&utm_medium=social_viral&utm_campaign=nolak_launch`.

---

## 2. QUY CHUẨN GẮN UTM (UTM TAXONOMY)

Quy tắc: **chữ thường không dấu**, nối bằng dấu `_`, tuyệt đối không gắn tên công ty khách hàng hay dữ liệu nhạy cảm vào URL.

| Kênh | `utm_source` | `utm_medium` | `utm_campaign` | `utm_content` (ví dụ) |
| :--- | :--- | :--- | :--- | :--- |
| Nhóm Zalo kế toán/HR | `zalo_group` | `social_organic` | `nolak_launch` | `seed_sheet_day01` |
| Chia sẻ từ nút trong app | `zalo_share_peer` | `social_viral` | `nolak_launch` | `header_btn` / `bill_done` |
| Facebook Group kế toán | `fb_group_ketoan` | `social_organic` | `nolak_launch` | `video_vlookup_day03` |
| Fanpage NOLAK | `fb_page_nolak` | `social_organic` | `nolak_launch` | `cover_link` / `post_bill_day05` |
| PDF Watermark (`NOLAK Bill`) | `pdf_watermark` | `product_viral` | `nolak_bill_footer` | `a4_footer_v1` |
| Link đối tác / cộng tác | `partner_<ten>` | `referral` | `nolak_launch` | `post_review` |

**Mẫu URL chuẩn:**
- `https://nolak.vn/?utm_source=zalo_group&utm_medium=social_organic&utm_campaign=nolak_launch&utm_content=seed_sheet_day01#/sheet`
- `https://nolak.vn/?utm_source=fb_group_ketoan&utm_medium=social_organic&utm_campaign=nolak_launch&utm_content=post_bill_day05#/bill`

---

## 3. HỆ THỐNG TRACKING PRIVACY-FIRST (`src/lib/analytics.ts`)

**Cam kết kỹ thuật:** Module tracking tích hợp sẵn tường lửa (`sanitizeTrackingPayload`) chỉ chấp nhận đúng **6 sự kiện ẩn danh**, tự động cắt bỏ mọi key ngoài danh sách và chặn chuỗi chứa đuôi file (`.xlsx`, `.csv`, `.pdf`, `.png`, `.heic`), số tiền VNĐ, email, mã số thuế hoặc nội dung ô bảng tính. Sẵn sàng nối vào `window.dataLayer` (GTM/GA4), `window.gtag` hoặc `window.plausible` khi chủ sở hữu triển khai script đo lường, nhưng **mặc định không tự phát request ra ngoài**.

| Sự kiện | Tham số được phép | Mục đích đo lường |
| :--- | :--- | :--- |
| `page_view` | `page_path`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term` | Đếm lưu lượng & quy nguồn kênh |
| `tool_selected` | `tool_id` (`sheet` / `bill`) | Đo tỷ lệ chọn công cụ từ Hub |
| `file_processed_count` | `tool_id`, `file_count`, `row_bucket` (`1-50` .. `5000+`) | Đo kích hoạt thật (Activation) |
| `match_completed_ms` | `duration_ms`, `row_bucket`, `exact_ratio_bucket` | Đo tốc độ trải nghiệm (TTV) |
| `pdf_exported` | `page_count`, `receipt_count`, `grid_mode` | Đo hoàn thành & tần suất tạo PDF viral |
| `share_zalo_clicked` | `share_surface` | Đo ý định chia sẻ đồng nghiệp |

---

## 4. BỘ KPI THEO DÕI & CÔNG THỨC

| Chỉ số KPI | Công thức (dựa trên 6 sự kiện ẩn danh) | Mục tiêu 14 ngày đầu | Mục tiêu 90 ngày |
| :--- | :--- | :--- | :--- |
| **Activation Rate** | `file_processed_count` / `page_view` (duy nhất phiên) | `≥ 35%` | `≥ 45%` |
| **Sheet Export / Bill PDF Rate** | `pdf_exported` (hoặc export `.xlsx`) / `tool_selected` | `≥ 25%` | `≥ 38%` |
| **Time-to-Value (TTV) `NOLAK Sheet`** | Trung vị `match_completed_ms.duration_ms` | `< 800 ms` | `< 500 ms` |
| **Viral Coefficient (`K`) từ PDF Watermark & Zalo** | `(Lượt vào utm_source=zalo_share_peer + pdf_watermark) / Tổng phiên kích hoạt` | `K ≥ 0,18` | `K ≥ 0,35` |
| **End-of-Month Retention (Ngày 25–05)** | Phiên quay lại từ bookmark / direct trong kỳ chốt sổ kế tiếp | Đo baseline | `≥ 30%` |
| **Tỷ lệ Zero-Upload Compliance** | Số request POST/PUT chứa dữ liệu file hoặc số liệu | **`0` (Tuyệt đối)** | **`0` (Tuyệt đối)** |

---

## 5. KẾ HOẠCH 14 NGÀY RA MẮT (TẬP TRUNG CỘNG ĐỒNG VIỆT NAM)

### Giai đoạn 1 — Gieo niềm tin & Bằng chứng kỹ thuật (Ngày 1–4)
- **Ngày 1 (Khởi động mềm - Soft Launch):** Đăng bài vào 3 nhóm Zalo kế toán nội bộ thân thiết kèm video quay màn hình 35 giây **bật tab Network (F12)** chứng minh `0` file gửi lên mạng khi khớp dữ liệu mẫu trên `NOLAK Sheet` (`utm_source=zalo_group`, `utm_content=f12_proof_day01`).
- **Ngày 2 (Case thực chiến tên lệch dấu):** Đăng ảnh chụp trước/sau xử lý `"Nguyen Van A"` ↔ `"Nguyễn A Văn"` và guard chặn ghép nhầm `"Nguyễn Văn A"` ≠ `"Nguyễn Văn B"` trên 2 hội nhóm Facebook Kế toán – Kiểm toán (`fb_group_ketoan`).
- **Ngày 3 (Tập trung Sale thị trường & Admin):** Giới thiệu `NOLAK Bill` với mẹo *"Gom 12 hóa đơn tiếp khách thành 2 trang A4 lề 20mm đóng gáy, không bị cắt chữ khi bấm ghim"* (`utm_content=bill_binding_day03`).
- **Ngày 4 (Tổng hợp phản hồi đầu tiên):** Sửa nhanh microcopy/trường hợp file Excel thực tế người dùng góp ý (ví dụ: dòng tiêu đề lệch hàng, tên cột lạ).

### Giai đoạn 2 — Đẩy vòng lặp lan truyền (Ngày 5–9)
- **Ngày 5 (Mồi PDF mẫu trình ký):** Chia sẻ 1 file PDF mẫu xuất từ `NOLAK Bill` (4 hóa đơn mẫu Canvas) lên nhóm HR/Admin để trưởng phòng cảm nhận độ sạch sẽ không dấu chéo (`utm_content=sample_pdf_day05`).
- **Ngày 6 (Mẹo xử lý ảnh iPhone HEIC):** Bài ngắn hướng dẫn cài định dạng tương thích hoặc chuyển JPG nhanh khi nộp chứng từ cuối tháng (`utm_content=heic_tip_day06`).
- **Ngày 7 (Chủ đề bảo mật cuối tuần):** Bài phân tích *“Vì sao bạn không nên tải bảng lương lên công cụ chuyển đổi online lạ?”* dẫn về trang **Cam kết Bảo mật** bảo chứng bởi Công ty Cổ phần Phát triển Công nghệ và Dữ liệu Nông Lạc (`nonglac.vn`).
- **Ngày 8 (Mini-series ngắn trên TikTok/Reels/Zalo Video):** Video 20 giây quay tốc độ khớp `5.000` dòng dưới `1 giây` không cần viết `VLOOKUP` (`utm_source=short_video`).
- **Ngày 9 (Micro-referral đồng nghiệp):** Nhắc nhẹ trong bài chia sẻ: *"Tặng đồng nghiệp phòng kế toán đường link này để bớt tăng ca tối nay"* → đo `share_zalo_clicked` và `zalo_share_peer`.

### Giai đoạn 3 — Bắt đỉnh chốt sổ cuối tháng (Ngày 10–14)
- **Ngày 10 (Tài liệu hướng dẫn 1 trang):** Đóng gói 2 sơ đồ `guide-nolak-sheet.svg` & `guide-nolak-bill.svg` thành bộ ảnh hướng dẫn chia sẻ được ngay trong Zalo công ty.
- **Ngày 11 (Hợp tác quản trị viên group):** Liên hệ 3–5 admin cộng đồng Kế toán / HR / Hành chính nhân sự gửi công cụ miễn phí 100%, không cần đăng ký tài khoản (`utm_medium=referral`).
- **Ngày 12 (Livestream/Q&A ngắn 15 phút):** Xử lý trực tiếp tình huống gom hóa đơn hoàn ứng và rà soát chênh lệch công nợ bằng dữ liệu giả lập.
- **Ngày 13 (Rà soát phễu & KPI Tuần 2):** Phân tích `Activation Rate`, `match_completed_ms`, `pdf_exported`, xác định kênh mang nhiều phiên kích hoạt nhất (`zalo_group` vs `fb_group_ketoan` vs `zalo_share_peer`).
- **Ngày 14 (Chốt sóng ra mắt & Khảo sát tính năng tiếp theo):** Mời người dùng bình chọn ưu tiên giữa **`NOLAK Text`** (chuẩn hóa chữ/tách cột) và **`NOLAK Tax`** (tra cứu MST/đọc XML) để mở khóa Wave phát triển kế tiếp.
