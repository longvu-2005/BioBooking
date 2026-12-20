# PHASE 18 – GROUP 5.1: BACKEND SCHEDULE, PAGINATION & NOTIFICATION INTEGRATION — COMPLETION REPORT

## 1. Files Created / Modified

### Modified
- `backend/src/routes/tableReservationRoutes.js` — Bổ sung route `GET /api/restaurant/reservations/schedule` (đặt trước `/:id`).
- `backend/src/controllers/tableReservationController.js` — Bổ sung handler `getSchedule` và cập nhật `listReservations` trả về `{ reservations, pagination, counts }`.
- `backend/src/services/tableReservationService.js` — Bổ sung `getOwnerReservationSchedule`, nâng cấp `listOwnerReservations` hỗ trợ `page`/`limit` và `counts` theo `ProfileId`.
- `backend/src/services/notificationService.js` — Mở rộng `listOwnerNotifications` hỗ trợ `TableReservations` cho `restaurant`/`cafe` (có schema capability check), giữ nguyên `Bookings` cho `spa_salon`.

### Created
- `backend/test-phase18-group5-1-backend.mjs` — Bộ test Backend cho Schedule API, Pagination & Status Counts, và Notification Integration (Mock DB).
- `docs/PHASE_18_GROUP_5_1_COMPLETION_REPORT.md` — Báo cáo hoàn thành Group 5.1.

*(Không chỉnh sửa Frontend, `tableAllocationEngine.js`, Booking Engine Phase 11 hoặc Database schema/migration).*

---

## 2. API Contracts

### A. `GET /api/restaurant/reservations/schedule`
- **Query**:
  - `date=YYYY-MM-DD` (một ngày), hoặc
  - `startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` (khoảng ngày, tối đa 31 ngày; mặc định hôm nay theo `Asia/Ho_Chi_Minh`).
- **Response `200`**:
  ```json
  {
    "success": true,
    "data": {
      "range": { "startDate": "2026-12-21", "endDate": "2026-12-21", "days": 1 },
      "tables": [
        {
          "id": "...",
          "tableCode": "B01",
          "tableName": "Bàn cửa sổ",
          "areaName": "Tầng 1",
          "capacity": 4,
          "allowCombine": true,
          "status": "active",
          "sortOrder": 1
        }
      ],
      "reservations": [
        {
          "reservationId": "...",
          "customerName": "Nguyễn An",
          "partySize": 4,
          "reservationDate": "2026-12-21",
          "startTime": "18:00",
          "endTime": "19:30",
          "durationMinutes": 90,
          "status": "confirmed",
          "isHoldingTable": true,
          "areaPreference": "Tầng 1",
          "assignedTables": [{ "id": "...", "tableCode": "B01", "tableName": "Bàn cửa sổ", "areaName": "Tầng 1", "capacity": 4 }]
        }
      ],
      "availabilities": [
        { "dayOfWeek": 1, "startTime": "09:00", "endTime": "22:00", "isDayOff": false }
      ]
    }
  }
  ```

### B. `GET /api/restaurant/reservations`
- **Query**: `status`, `date`, `search`, `page` (mặc định `1`), `limit` (mặc định `20`, tối đa `100`).
- **Response `200`**: Giữ nguyên `data.reservations`, bổ sung:
  - `data.pagination`: `{ page, limit, total, totalPages }`
  - `data.counts`: `{ pending, confirmed, rejected, cancelled, completed, noShow }`

### C. `GET /api/notifications`
- Giữ nguyên cấu trúc `{ success: true, data: { notifications: [...] } }`.
- Mỗi item bổ sung `entityType` (`"booking"` hoặc `"table_reservation"`) và `targetUrl` (`/dashboard/bookings` hoặc `/dashboard/reservations?reservationId=...`).
- Với `table_reservation`, `id` có dạng `resv:<reservationId>:<status>`, kèm `reservationId`.

---

## 3. Schedule Behavior

- Chỉ lấy `RestaurantTables`, `TableReservations`, `Availabilities` thuộc `ProfileId` của owner hiện tại.
- Validate ngày lịch (`YYYY-MM-DD`), từ chối `startDate > endDate` (`400`), giới hạn khoảng ngày tối đa `31` ngày (`400`).
- Chỉ trả reservation ở trạng thái `pending` và `confirmed` trong khoảng ngày; không trả thông tin nhạy cảm (`CustomerPhone`, `CustomerEmail`, `CustomerNote`, `OwnerNote`).
- `confirmed` có `isHoldingTable: true` và `assignedTables` lấy trực tiếp từ `dbo.TableReservationTables`.
- `pending` có `isHoldingTable: false` và `assignedTables: []` (không coi là đang giữ bàn).
- `cancelled`, `rejected`, `completed`, `no_show` không được coi là đang giữ bàn.
- Bàn `active`, `maintenance`, `inactive` đều được trả về với đúng `status`.

---

## 4. Pagination Behavior

- Mặc định khi không truyền `page`/`limit`: `page = 1`, `limit = 20` (tương thích ngược với caller đọc `data.reservations`).
- Validate `page >= 1`, `1 <= limit <= 100` (trả `400` nếu sai).
- `ORDER BY ReservationDate DESC, StartTime DESC, CreatedAt DESC, Id ASC` kết hợp `OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY` đảm bảo thứ tự ổn định, không trùng hoặc sót bản ghi giữa các trang.
- `counts` (`pending`, `confirmed`, `rejected`, `cancelled`, `completed`, `noShow`) được tính theo toàn bộ **cửa hàng (`ProfileId`)** (không bị thu hẹp theo `status`/`date`/`search` filter đang chọn) để owner luôn thấy tổng số đơn cần xử lý.

---

## 5. Notification Behavior

- **Spa/Salon** (`service_booking` bật): tiếp tục truy vấn `dbo.Bookings` như trước, không thay đổi hành vi, trả `entityType: "booking"`, `targetUrl: "/dashboard/bookings"`.
- **Restaurant/Café** (`table_reservation` bật): kiểm tra `OBJECT_ID(N'dbo.TableReservations', N'U') IS NOT NULL` trước khi truy vấn. Nếu bảng chưa tồn tại hoặc module tắt thì trả `[]`, không phát sinh lỗi SQL Error 208.
- Tổng hợp động `TOP 15` từ `dbo.TableReservations` sắp xếp theo `COALESCE(UpdatedAt, CreatedAt) DESC, Id DESC`, dùng `id = "resv:<id>:<status>"` ổn định để tránh trùng khi gọi API lặp lại.
- **Lưu ý minh bạch**: Backend tổng hợp động từ trạng thái hiện tại của `TableReservations`, không lưu bảng event history riêng nên mỗi reservation chỉ đại diện cho trạng thái mới nhất của bản ghi đó.

---

## 6. Security and Ownership

- Tất cả endpoint đi qua `authenticate` (JWT).
- `getSchedule` và `listReservations` qua `getOwnerRestaurantContext`: bắt buộc `userRole === "owner"`, `BusinessType` thuộc `restaurant`/`cafe`, module `table_reservation` đang bật, lọc mọi query theo `ProfileId`.
- `listOwnerNotifications` bắt buộc `userRole === "owner"`, lọc theo `ProfileId` của tài khoản đang đăng nhập.
- Toàn bộ input SQL đều được parameterize.

---

## 7. Tests & Actual Results

- **`node backend/test-phase18-group5-1-backend.mjs`**: **3/3 PASS** (exit 0) — *chạy trên Mock DB layer*:
  1. Schedule API (single day, date range, invalid date, `startDate > endDate`, range > 31 days, Spa/Salon `403`, `confirmed` vs `pending`, `assignedTables`, `active`/`maintenance`/`inactive`, không trả sensitive fields).
  2. Pagination & Status Counts (default query, page 1/2 không trùng, empty result, filters `status`/`date`/`search`, invalid `page`/`limit`, `counts` chính xác).
  3. Notification integration (Spa `Bookings`, Restaurant `TableReservations`, stable ID khi gọi lặp, `targetUrl`, module disabled `[]`, thiếu schema `TableReservations` trả `[]` không lỗi SQL).
- **`node --check`** trên 4 file backend sửa đổi: **PASS** (exit 0).
- **`git diff --check`**: **PASS** (exit 0).

---

## 8. Regression Results

Toàn bộ 9 test suites Phase 18 (chạy sau lần chỉnh sửa cuối cùng):
- `test-phase18-group1-multi-business.mjs`: **exit=0**
- `test-phase18-group2-menu-management.mjs`: **exit=0**
- `test-phase18-group3-restaurant.mjs`: **exit=0**
- `test-phase18-group4-reservations.mjs`: **exit=0**
- `test-phase18-group5-1-backend.mjs`: **exit=0**
- `phase18-group1-multi-business.test.mjs`: **exit=0**
- `phase18-group2-menu-management.test.mjs`: **exit=0**
- `phase18-group3-restaurant.test.mjs`: **exit=0**
- `phase18-group4-reservations.test.mjs`: **exit=0**

*(Không chỉnh sửa Frontend trong Group 5.1 nên không cần sửa/chạy lại Frontend lint/build; các test Phase 18 backend chạy trên Mock DB, chưa chạy SQL Server integration trên `BioBookingDB` do migration Group 4 chưa thực thi).*

---

## 9. Limitations

- Chưa kiểm thử trực tiếp trên SQL Server thật (`BioBookingDB`).
- Notification chưa có bảng lưu event history độc lập: nếu cùng một đơn vừa tạo mới rồi chuyển trạng thái, danh sách động chỉ hiển thị trạng thái mới nhất của đơn đó.

---

## 10. Technical Debt

- Nếu về sau cần lưu lịch sử thông báo tách biệt cho mọi chuyển đổi trạng thái trên cùng 1 reservation (ví dụ giữ cả thông báo "đơn mới" và "đã xác nhận" cùng lúc), cần bổ sung bảng `dbo.OwnerNotifications` ở một phase sau.

---

## 11. Những việc còn lại cho Group 5.2 và 5.3

- **Group 5.2 (Owner Reservation UX & Calendar/Table Timeline)**:
  - Nâng cấp `RestaurantReservationManagementPage.jsx`: dùng `pagination` & `counts`, debounce search, quick filters, nhập/hiển thị `ownerNote` & thao tác trực tiếp trong modal chi tiết.
  - Xây dựng giao diện Lịch đặt bàn & Tình trạng bàn theo Ngày / Tuần / Tháng dựa trên `GET /api/restaurant/reservations/schedule`.
- **Group 5.3 (Notification UI & Public Widget UX)**:
  - Cập nhật `Header.jsx` điều hướng theo `item.targetUrl` (`/dashboard/reservations?reservationId=...`) và hỗ trợ mở đúng chi tiết reservation.
  - Hoàn thiện `PublicTableReservationWidget.jsx` (hiển thị giờ mở cửa/ngày nghỉ theo `availabilities`, đồng bộ nhãn nút theo `approvalMode`).
