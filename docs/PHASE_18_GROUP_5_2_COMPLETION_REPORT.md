# PHASE 18 – GROUP 5.2: OWNER RESERVATION UX & CALENDAR / TABLE TIMELINE — COMPLETION REPORT

## 1. Files Created / Modified

### Modified
- `frontend/src/services/tableReservationService.js` — Bổ sung `page`/`limit` cho `listReservations` và thêm `getReservationSchedule`.
- `frontend/src/features/restaurant/RestaurantReservationManagementPage.jsx` — Nâng cấp toàn diện với 3 chế độ xem (`list`, `calendar`, `timeline`), counts strip, debounce search, race-condition guard, quick filters, pagination, và tích hợp `ReservationDetailModal`.
- `frontend/src/features/restaurant/RestaurantManagement.css` — Bổ sung styles cho view tabs, counts pills, pagination, detail modal, calendar grid, table timeline và responsive mobile/tablet.

### Created
- `frontend/src/features/restaurant/reservationUtils.js` — Helper ngày/giờ `Asia/Ho_Chi_Minh`, `getCalendarRange` (Day/Week/Month), `enumerateDateRange`, formatters.
- `frontend/src/features/restaurant/ReservationDetailModal.jsx` — Modal chi tiết đặt bàn với `OwnerNote` và thao tác theo trạng thái.
- `frontend/src/features/restaurant/ReservationCalendarView.jsx` — Chế độ xem Lịch đặt bàn theo Ngày / Tuần / Tháng.
- `frontend/src/features/restaurant/ReservationTableTimeline.jsx` — Chế độ xem Tình trạng bàn theo thời gian.
- `frontend/src/features/website/__tests__/phase18-group5-2-owner-ux.test.mjs` — Unit/SSR tests cho Group 5.2.
- `docs/PHASE_18_GROUP_5_2_COMPLETION_REPORT.md` — Báo cáo hoàn thành Group 5.2.

---

## 2. UI Architecture

`RestaurantReservationManagementPage.jsx` đóng vai trò container quản lý state lọc, phân trang, schedule fetch (`AbortController` + request ID ref chống stale response), modal chi tiết và thực thi action; tách 3 phần trình bày độc lập:
- `ReservationDetailModal.jsx`
- `ReservationCalendarView.jsx`
- `ReservationTableTimeline.jsx`

---

## 3. Reservation List

- Hiển thị: Mã đặt bàn (`#...`), Tên khách, SĐT, Ngày đặt, Giờ bắt đầu–kết thúc, Số lượng khách, Bàn được phân bổ, Trạng thái, Ghi chú khách/cửa hàng, Thời điểm tạo (`createdAt`).
- Bộ lọc: Tìm kiếm tên/SĐT (debounce 250ms), Ngày đặt, Trạng thái, Quick filter **Hôm nay**, Quick filter **Chờ duyệt (count)**, nút **Đặt lại bộ lọc**.
- Tự động reset `page = 1` khi thay đổi bộ lọc; sử dụng `pagination` (`page`, `limit`, `total`, `totalPages`) và `counts` trực tiếp từ Backend Group 5.1.
- Có đầy đủ loading, empty state, success banner và error banner.

---

## 4. Detail Modal & 5. OwnerNote Workflow

- Hiển thị đầy đủ các trường thực tế từ API response: `id`, `customerName`, `customerPhone`, `customerEmail`, `reservationDate`, `startTime`–`endTime` (`durationMinutes`), `partySize`, `areaPreference`, `assignedTables`, `customerNote`, `ownerNote`, `createdAt`, `confirmedAt`, `cancelledAt`, `status`.
- Cho phép nhập `OwnerNote` trước khi thực hiện các action hợp lệ theo trạng thái:
  - `pending`: `Xác nhận`, `Từ chối`
  - `confirmed`: `Hoàn thành`, `No-show`, `Hủy`
- Chống double-submit bằng `isBusy` (`Đang xử lý...`), không tự chuyển trạng thái nếu Backend trả `409`, tự động refresh danh sách/counts/schedule và giữ modal đồng bộ.

---

## 6. Calendar View

- Chuyển đổi giữa **Danh sách**, **Lịch đặt bàn**, **Tình trạng bàn**.
- Hỗ trợ **Ngày**, **Tuần**, **Tháng** (dùng `GET /api/restaurant/reservations/schedule`).
- Clear stale `scheduleData` và bật loading khi đổi ngày/khoảng ngày; có `scheduleRequestIdRef` + `AbortController`.
- Phân biệt rõ `confirmed` (đang giữ bàn + danh sách bàn) và `pending` (chưa giữ bàn - chờ duyệt). Click item gọi `getReservationById` để mở Detail Modal đầy đủ.

---

## 7. Table Timeline

- Mỗi bàn là một lane: `TableCode`, `TableName`, `AreaName`, `Capacity`, `Status` (`active`, `maintenance`, `inactive`).
- `confirmed` render block chiếm bàn theo khoảng giờ `startTime–endTime` (hỗ trợ nhiều lượt không giao nhau và lượt liền kề).
- Hiển thị khoảng thời gian chưa có đơn `confirmed` giữa các block.
- Bàn `maintenance` / `inactive` hiển thị rõ trạng thái không khả dụng.
- Đơn `pending` hiển thị ở dải riêng **"Yêu cầu chờ duyệt trong ngày — Chưa giữ bàn"**, không tô như bàn đã bị chiếm.

---

## 8. Responsive Behavior

- **Desktop**: Đầy đủ toolbar, counts strip, timeline horizontal lanes, calendar grid theo tuần/tháng.
- **Tablet**: `.rest-timeline-scroll` cho phép cuộn ngang (`overflow-x: auto`) giữ nguyên cấu trúc timeline.
- **Mobile (`<= 768px`)**: Card list xếp dọc (`.rest-resv-card`), timeline chuyển thành từng card theo bàn (`grid-template-columns: 1fr`), modal vừa màn hình nhỏ.

---

## 9. API Integration

- `GET /api/restaurant/reservations` (pagination + counts + filters).
- `GET /api/restaurant/reservations/:id` (detail modal khi click từ Calendar/Timeline).
- `GET /api/restaurant/reservations/schedule` (Calendar & Table Timeline).
- `PATCH /api/restaurant/reservations/:id/{confirm,reject,cancel,complete,no-show}` (kèm `ownerNote`).

---

## 10. Test Results

- `node frontend/src/features/website/__tests__/phase18-group5-2-owner-ux.test.mjs`: **5/5 PASS** (exit 0) — *SSR / component & service wrapper tests*.
- `node frontend/src/features/website/__tests__/phase18-group4-reservations.test.mjs`: **4/4 PASS** (exit 0).
- `npm --prefix frontend run lint`: **0 warnings, 0 errors**.
- `npm --prefix frontend run build`: **PASS** (213 modules, built in 788ms).
- `git diff --check`: **PASS** (exit 0).

---

## 11. Regression Results

Toàn bộ 10 test suites Phase 18 chạy PASS (**exit=0**):
- `test-phase18-group1-multi-business.mjs`, `test-phase18-group2-menu-management.mjs`, `test-phase18-group3-restaurant.mjs`, `test-phase18-group4-reservations.mjs`, `test-phase18-group5-1-backend.mjs`
- `phase18-group1-multi-business.test.mjs`, `phase18-group2-menu-management.test.mjs`, `phase18-group3-restaurant.test.mjs`, `phase18-group4-reservations.test.mjs`, `phase18-group5-2-owner-ux.test.mjs`

*(Lưu ý: chưa chạy Browser Runtime QA thực tế trên Chrome cho Group 5.2).*

---

## 12. Limitations & 13. Technical Debt

- Chưa chạy Browser Runtime QA tương tác DOM thực tế (click filter, debounce, mở modal trên trình duyệt thật).
- `schedule` API hiện trả về các reservation `pending` và `confirmed`; các trạng thái `completed` / `no_show` / `cancelled` / `rejected` xem trong tab **Danh sách**.

---

## 14. Các công việc còn lại cho Group 5.3

- Cập nhật `Header.jsx` điều hướng notification theo `item.targetUrl` (`/dashboard/reservations?reservationId=...`) và hỗ trợ tự mở Detail Modal trên `RestaurantReservationManagementPage.jsx` khi có query `reservationId`.
- Hoàn thiện UX `PublicTableReservationWidget.jsx` (hiển thị giờ mở cửa/ngày nghỉ theo `availabilities`, đồng bộ nhãn nút theo `approvalMode`).
