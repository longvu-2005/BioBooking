# PHASE 18 – GROUP 4: TABLE RESERVATION ENGINE — COMPLETION REPORT

## 1. Tổng quan

Phase 18 – Group 4 hoàn thiện hệ thống **Table Reservation Engine** cho mô hình **Restaurant** và **Café**, đồng thời thực hiện hardening cuối của Group 3 và tích hợp **MenuCatalog** + **TableReservation** vào **Website Builder** (chặn `spa_salon`).

Booking Engine Phase 11 (`service_booking` cho `spa_salon`) được giữ nguyên hoàn toàn.

---

## 2. Group 3 Hardening (đã hoàn thành trước khi triển khai Group 4)

- **Frontend (`frontend/src/features/restaurant/RestaurantSettingsPage.jsx`)**: Đưa logic fetch dữ liệu ban đầu vào trong `useEffect` để xử lý cảnh báo ESLint `react(set-state-in-effect)`. Kết quả `npm --prefix frontend run lint`: **0 warnings, 0 errors**.
- **Backend (`backend/src/services/restaurantTableService.js`)**: Bọc `deleteTable` trong `sql.Transaction` với lock `WITH (UPDLOCK, HOLDLOCK)` và kiểm tra capability trước khi truy vấn `TableReservationTables`, đảm bảo an toàn khi migration Group 4 chưa chạy. Kết quả `backend/test-phase18-group3-restaurant.mjs`: **3/3 PASS**.

---

## 3. Database Schema (Chưa thực thi lên SQL Server)

File migration: `database/scripts/phase-18-group4-table-reservations.sql`

> **Lưu ý quan trọng:** Migration mới được tạo và kiểm tra cấu trúc; **chưa thực thi** trên `BioBookingDB` theo đúng quy tắc phạm vi.

Các đối tượng chính trong migration:
1. **`UQ_RestaurantTables_Profile_Id`** trên `dbo.RestaurantTables(ProfileId, Id)` để làm khóa đích cho composite FK.
2. **`dbo.TableReservations`**:
   - Khóa chính `Id` (`INT IDENTITY(1,1)`), `ProfileId` FK -> `dbo.Profiles(Id)`.
   - Thông tin khách: `CustomerName`, `CustomerPhone`, `CustomerEmail`, `PartySize`, `SpecialRequests`.
   - Thời gian & trạng thái: `ReservationDate` (`DATE`), `StartTime` (`TIME(0)`), `EndTime` (`TIME(0)`), `Status` (`pending | confirmed | rejected | cancelled | completed | no_show`), `ApprovalModeSnapshot` (`AUTO_APPROVE | MANUAL_APPROVAL`), `ApprovedAt`, `RejectedAt`, `CancelledAt`, `CompletedAt`, `NoShowAt`, `DecisionNote`, `CancelReason`, `CreatedAt`, `UpdatedAt`.
   - CHECK constraints: `CK_TableReservations_PartySize`, `CK_TableReservations_TimeRange`, `CK_TableReservations_Status`, `CK_TableReservations_ApprovalMode`, plus composite unique `UQ_TableReservations_Profile_Id(ProfileId, Id)`.
   - Indexes: `IX_TableReservations_Profile_Date_Status`, `IX_TableReservations_Profile_CreatedAt`.
3. **`dbo.TableReservationTables`**:
   - Liên kết N-N giữa `TableReservations` và `RestaurantTables` qua composite FK `(ProfileId, ReservationId)` và `(ProfileId, TableId)` đảm bảo bàn được gán luôn thuộc cùng `ProfileId`.
   - `UQ_TableReservationTables_Reservation_Table(ReservationId, TableId)`.
   - Index `IX_TableReservationTables_Profile_Table`.
4. **Transaction & Post-check**: `SET XACT_ABORT ON`, `BEGIN TRY / BEGIN TRANSACTION ... COMMIT TRANSACTION`, kiểm tra tồn tại bảng, FK, CHECK, UNIQUE, INDEX trước khi `COMMIT`.

---

## 4. Reservation State Transitions

Các trạng thái hợp lệ của `TableReservations.Status`:
- `pending`: Tạo mới ở chế độ `MANUAL_APPROVAL` (chưa giữ bàn).
- `confirmed`: Tạo mới ở chế độ `AUTO_APPROVE` (đã phân bổ bàn) hoặc Owner duyệt từ `pending` (phân bổ bàn tại thời điểm confirm).
- `rejected`: Owner từ chối từ `pending`.
- `cancelled`: Hủy từ `pending` hoặc `confirmed` (giải phóng bàn khỏi active overlap check).
- `completed`: Owner đánh dấu hoàn thành từ `confirmed` (chỉ hợp lệ khi đã qua thời điểm kết thúc dự kiến hoặc theo quy tắc thời gian).
- `no_show`: Owner đánh dấu khách không đến từ `confirmed`.

---

## 5. AUTO_APPROVE vs MANUAL_APPROVAL & Table Allocation

Module: `backend/src/utils/tableAllocationEngine.js`

- **`hasTimeOverlap`**: Kiểm tra giao nhau khoảng thời gian `[StartTime, EndTime)` có tính đệm/overlap chuẩn xác.
- **Phân bổ bàn (`allocateTables`)**:
  1. Lọc các bàn đang active (`IsActive = 1`) và không bị trùng lịch với các reservation đang ở trạng thái `confirmed` trong cùng ngày.
  2. Ưu tiên **single-table best-fit** (sức chứa `>= partySize`, chênh lệch nhỏ nhất, ổn định theo `Id ASC`).
  3. Nếu không có bàn đơn đủ chỗ và `AllowTableCombination = 1`, thực hiện **combinable-table allocation** trên các bàn `IsCombinable = 1` còn trống.
- **`AUTO_APPROVE`**: Phân bổ bàn ngay khi khách đặt; nếu không có bàn phù hợp trả `409 Conflict` (`appCode: "NO_AVAILABLE_TABLE"`).
- **`MANUAL_APPROVAL`**: Lưu yêu cầu ở trạng thái `pending` mà không giữ bàn trước; khi Owner `confirm`, hệ thống mới chạy `allocateTables` và trả `409 NO_AVAILABLE_TABLE` nếu tại thời điểm duyệt không còn bàn trống.

---

## 6. Concurrency Strategy

Trong `backend/src/services/tableReservationService.js`:
- Cả `createPublicReservationBySlug` (`AUTO_APPROVE`) và `confirmOwnerReservation` đều chạy trong `sql.Transaction` với mức cô lập **`sql.ISOLATION_LEVEL.SERIALIZABLE`**.
- **Thứ tự khóa cố định (Fixed Lock Order)** để tránh deadlock:
  1. `dbo.Profiles` (`WITH (UPDLOCK, HOLDLOCK)`)
  2. `dbo.RestaurantSettings` (`WITH (HOLDLOCK)`)
  3. `dbo.RestaurantTables` (`WITH (UPDLOCK, HOLDLOCK)`, `ORDER BY Id ASC`)
  4. `dbo.TableReservations` + `dbo.TableReservationTables`
- Kiểm tra trạng thái hiện tại trước khi chuyển trạng thái; nếu xung đột trả `409 Conflict` (`appCode: "RESERVATION_STATUS_CONFLICT"`).
- `backend/src/middlewares/errorHandler.js` đã whitelist `NO_AVAILABLE_TABLE`, `RESERVATION_STATUS_CONFLICT`, và `RATE_LIMITED` trong `SAFE_APP_CODES`.

---

## 7. Backend APIs

### Owner APIs (`/api/restaurant/reservations`)
- `GET /api/restaurant/reservations` (lọc theo ngày, trạng thái)
- `GET /api/restaurant/reservations/:reservationId`
- `POST /api/restaurant/reservations/:reservationId/confirm`
- `POST /api/restaurant/reservations/:reservationId/reject`
- `POST /api/restaurant/reservations/:reservationId/cancel`
- `POST /api/restaurant/reservations/:reservationId/complete`
- `POST /api/restaurant/reservations/:reservationId/no-show`

### Public APIs (`/api/public/:slug`)
- `GET /api/public/:slug/reservation-options`
- `POST /api/public/:slug/reservations` (có rate limiting -> `429` với `RATE_LIMITED`, kiểm tra ngày quá khứ, ngày nghỉ theo `Availabilities`, giờ mở cửa theo `Asia/Ho_Chi_Minh`, `maxPartySize`)

---

## 8. Frontend & Website Builder Integration

- **Owner UI**: `frontend/src/features/restaurant/RestaurantReservationManagementPage.jsx`, route `/dashboard/reservations` trong `frontend/src/routes/AppRoutes.jsx`, kích hoạt module `table_reservation` (bỏ badge `Sắp có`) trong `frontend/src/config/businessModules.js`.
- **Service wrappers**: `frontend/src/services/tableReservationService.js`, `frontend/src/services/publicService.js`.
- **Public / Builder Widgets**:
  - `frontend/src/features/public/PublicTableReservationWidget.jsx`
  - `frontend/src/features/public/PublicMenuCatalogBlock.jsx`
- **Website Builder Integration**:
  - Đăng ký `MenuCatalog` và `TableReservation` trong `backend/src/website/componentRegistry.js` và `frontend/src/features/website/registry/componentDefinitions.js`.
  - Render thống nhất trong `frontend/src/features/website/renderer/ComponentRenderer.jsx` (cả preview và public).
  - Ràng buộc `assertDocumentBusinessTypeAllowed` trong `backend/src/services/websiteService.js`: chặn `spa_salon` lưu document chứa `MenuCatalog` hoặc `TableReservation` (`400 Bad Request`).

---

## 9. Kết quả kiểm thử & Regression

### A. Kiểm thử Group 4
- `node backend/test-phase18-group4-reservations.mjs`: **5/5 PASS** (exit 0)
- `node frontend/src/features/website/__tests__/phase18-group4-reservations.test.mjs`: **4/4 PASS** (exit 0)

### B. Kiểm tra chất lượng code
- `node --check` trên 10 file backend tạo mới/chỉnh sửa (`app.js`, `errorHandler.js`, `tableAllocationEngine.js`, `tableReservationService.js`, `tableReservationController.js`, `tableReservationRoutes.js`, `publicController.js`, `publicRoutes.js`, `websiteService.js`, `componentRegistry.js`): **PASS** (exit 0).
- `npm --prefix frontend run lint`: **0 warnings, 0 errors**.
- `npm --prefix frontend run build`: **PASS** (`vite build`, 209 modules, built in 936ms).
- `git diff --check`: **PASS** (exit 0).

### C. Regression toàn bộ (Phase 12–18)
- **Scratch test suite (Phase 12–17.2)**: **20/20 PASS** (exit 0), bao gồm `test-phase14-group6-audit.mjs` (đã xác nhận parity Registry sau khi thêm `MenuCatalog` và `TableReservation`).
  - Lưu ý: `test-phase16-group2-apis.mjs` phụ thuộc SQL Server thật (`localhost:1433`, `ETIMEDOUT` trong sandbox) nên không chạy được trong môi trường sandbox.
- **Repo test suite (Phase 17.3–18.4)**: **14/14 PASS** (exit 0). Trong quá trình regression phát hiện `phase18-group1-multi-business.test.mjs` vẫn assert badge `"Sắp có"` của Group 1; đã cập nhật assertion phản ánh trạng thái active của module `table_reservation` và chạy lại **3/3 PASS**.
- **Lưu ý môi trường**: Toàn bộ các test backend Phase 18 chạy trên **Mock DB layer** (unit/service/API handler level); chưa chạy integration test trực tiếp trên SQL Server thật (`BioBookingDB`) do migration chưa được thực thi.

---

## 10. SQL Server Limitations, Technical Debt & Missing Features

- **Chưa thực thi SQL migration trên SQL Server thật**: `database/scripts/phase-18-group4-table-reservations.sql` cần được chạy trên `BioBookingDB` trước khi kiểm thử end-to-end với database thật.
- **Browser Runtime QA tổng thể**: Chưa thực hiện kiểm thử giao diện end-to-end trên trình duyệt cho luồng Restaurant/Café (được dời sang đợt QA tổng thể cuối dự án).
- **Rate limiter in-memory**: Rate limiting trên `POST /api/public/:slug/reservations` đang lưu trong memory process (`Map`), chưa dùng store phân tán (như Redis) nếu triển khai multi-instance.
- **Thông báo Email/SMS**: Chưa gửi thông báo tự động cho khách khi Owner Confirm/Reject yêu cầu đặt bàn.
