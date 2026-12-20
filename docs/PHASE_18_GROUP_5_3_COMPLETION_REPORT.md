# PHASE 18 – GROUP 5.3: NOTIFICATION UI & PUBLIC RESERVATION WIDGET UX — COMPLETION REPORT

## 1. Các file đã tạo / sửa

### Modified
- `frontend/src/layouts/components/Header.jsx` — Phân loại thông báo theo `BusinessType` / `enabledModules`, hỗ trợ loading/error/retry/empty states, hiển thị status badge, điều hướng theo `targetUrl` và phát sự kiện deep-link cho `/dashboard/reservations?reservationId=<id>`.
- `frontend/src/layouts/DashboardLayout.css` — Bổ sung `.dash-notif-item__top` và `max-width: calc(100vw - 24px)` cho dropdown responsive.
- `frontend/src/features/restaurant/RestaurantReservationManagementPage.jsx` — Hỗ trợ deep-link `?reservationId=<id>` (từ URL hoặc custom event), gọi `getReservationById` và xử lý an toàn khi ID không tồn tại hoặc không thuộc Profile hiện tại.
- `frontend/src/features/public/PublicTableReservationWidget.jsx` — Hiển thị thông tin giờ mở cửa, ngày nghỉ, giới hạn khách, thời lượng dự kiến, `ApprovalMode`, lọc khung giờ theo `availabilities` + `defaultDiningMinutes`, chặn ngày nghỉ/ngày quá khứ, chống double-submit, loading/error/retry states.
- `frontend/src/features/website/renderer/WebsiteRenderer.css` — Bổ sung style `.wb-resv-mode-pill`, `.wb-resv-loading`, `.wb-resv-info-box`.

### Created
- `frontend/src/features/public/publicReservationUtils.js` — Helper `Asia/Ho_Chi_Minh`, `DAY_LABELS`, `buildPublicReservationTimeSlots`.
- `frontend/src/features/website/__tests__/phase18-group5-3-notif-widget.test.mjs` — Unit/SSR tests cho Notification UI và Public Reservation Widget UX.
- `docs/PHASE_18_GROUP_5_3_COMPLETION_REPORT.md` — Báo cáo hoàn thành Group 5.3.

---

## 2. Notification UI đã hỗ trợ những loại thông báo nào

- **Spa/Salon (`service_booking`)**: Giữ nguyên luồng `entityType: "booking"`, điều hướng tới `/dashboard/bookings`.
- **Restaurant/Café (`table_reservation`)**: Hiển thị thông báo `entityType: "table_reservation"` với tiêu đề, thông tin ngày/giờ/số khách, badge trạng thái (`Chờ duyệt`, `Đã xác nhận`, ...), lọc chặt theo `enabledModules` để không hiển thị chéo giữa Spa và Restaurant.
- Đầy đủ loading state, empty state, error state (kèm nút **Thử lại**), badge số lượng chưa đọc và đóng dropdown sau khi điều hướng.

---

## 3. Deep link hoạt động ra sao

1. Khi click một notification `table_reservation` trong `Header.jsx`, UI điều hướng đến `targetUrl` từ Backend (`/dashboard/reservations?reservationId=<id>`) và phát custom event `longbio:reservation-deeplink`.
2. `RestaurantReservationManagementPage.jsx` đọc `reservationId` từ `window.location.search` (hoặc sự kiện deep-link), gọi `GET /api/restaurant/reservations/:id`.
3. Nếu hợp lệ và thuộc `ProfileId` của owner hiện tại: tự động mở `ReservationDetailModal`.
4. Nếu không tồn tại (`404`), sai UUID (`400`) hoặc không thuộc cửa hàng (`403`): hiển thị thông báo lỗi an toàn trên banner, không crash UI.

---

## 4. Public Reservation Widget đã hoàn thiện những UX nào

- **Hiển thị thông tin cửa hàng từ `/reservation-options`**: giờ mở cửa của ngày đã chọn, danh sách ngày nghỉ hàng tuần (`isDayOff`), `maxPartySize`, `defaultDiningMinutes`, loading/error/retry state.
- **ApprovalMode**:
  - `AUTO_APPROVE`: thông báo xác nhận tự động, nút `"Đặt bàn & Xác nhận ngay"`, kết quả `confirmed` hiển thị `"Đặt bàn đã được xác nhận!"`.
  - `MANUAL_APPROVAL`: thông báo duyệt thủ công, nút `"Gửi yêu cầu đặt bàn"` (khi chưa load `options` trong SSR giữ nhãn mặc định `"Xác nhận đặt bàn"`), kết quả `pending` hiển thị `"Đã gửi yêu cầu đặt bàn — đang chờ chủ quán duyệt"`.
- **Date & Time UX**: chặn ngày quá khứ (`Asia/Ho_Chi_Minh`), chặn ngày nghỉ (`isDayOff`), sinh khung giờ 30 phút nằm trong giờ mở cửa trừ `defaultDiningMinutes`, đánh dấu giờ đã qua trong ngày hôm nay là không khả dụng, empty state khi hết giờ trong ngày, chống double-submit và hiển thị lỗi `409` rõ ràng.

---

## 5. Test Cases & Kết quả PASS/FAIL

- `node frontend/src/features/website/__tests__/phase18-group5-3-notif-widget.test.mjs`: **2/2 PASS** (exit 0):
  1. `Header` Notification UI (Spa vs Restaurant filtering, status badge, loading, empty, error + retry).
  2. `PublicTableReservationWidget` (`AUTO_APPROVE`, `MANUAL_APPROVAL`, opening hours, closed days, past date, `buildPublicReservationTimeSlots`, double-submit guard, options error + retry).

---

## 6. Regression Kết quả

- **Lần chạy đầu**: `phase18-group4-reservations.test.mjs` báo `3/4 PASS` (fail tại assertion `publicHtml.includes("Xác nhận đặt bàn")` trong test `WebsiteRenderer` do nút submit đổi thành `"Gửi yêu cầu đặt bàn"` ngay cả khi `options` chưa load).
- **Khắc phục & Chạy lại**: Cập nhật `PublicTableReservationWidget.jsx` giữ `"Xác nhận đặt bàn"` khi `options === null` (chưa load xong) và hiển thị `"Gửi yêu cầu đặt bàn"` / `"Đặt bàn & Xác nhận ngay"` khi `options` đã có.
- **Kết quả chạy lại sau sửa**:
  - `phase18-group4-reservations.test.mjs`: **4/4 PASS** (exit 0).
  - `phase18-group5-3-notif-widget.test.mjs`: **2/2 PASS** (exit 0).
  - Các suite Phase 18 Group 1–5.2 khác trong cùng đợt regression đều **PASS** (`exit=0`).

---

## 7. Lint / Build / Git Diff

- `npm --prefix frontend run lint`: **0 warnings, 0 errors**.
- `npm --prefix frontend run build`: **PASS** (214 modules, built in 782ms).
- `git diff --check`: **PASS** (exit 0).

---

## 8. Những vấn đề chưa xử lý & 9. Những phần cần Browser Runtime QA

- **Chưa chạy Browser Runtime QA thực tế**: Cần kiểm thử trên trình duyệt thật thao tác click notification dropdown trong `Header`, điều hướng deep-link mở `ReservationDetailModal`, tương tác chọn ngày/giờ/submit trên `PublicTableReservationWidget` ở Desktop/Tablet/Mobile.
- **Chưa chạy SQL Server integration test**: Cần chạy sau khi áp dụng migration Group 4 trên `BioBookingDB`.

---

## 10. Xác nhận Database

- **Không thay đổi Database Schema.**
- **Không chạy SQL migration.**
