# PHASE 18 – GROUP 3: RESTAURANT SETTINGS & TABLE MANAGEMENT – COMPLETION REPORT

**Dự án:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phase:** 18 – Multi-Business Platform Expansion
**Group:** 3 – Restaurant Settings & Table Management (`restaurant` & `cafe`)
**Trạng thái:** COMPLETED (Migration script created, Backend & Frontend + Module Guard + Unit/Mock-DB/SSR tests + Build + Syntax + Diff PASS; SQL Migration **CHƯA CHẠY** lên DB thật và Browser QA chưa chạy)

---

## 1. Files đã tạo mới / chỉnh sửa

### Tạo mới
- `database/scripts/phase-18-group3-restaurant-settings-tables.sql`: SQL migration tạo `dbo.RestaurantSettings` và `dbo.RestaurantTables`.
- `backend/src/utils/restaurantValidator.js`: `getOwnerRestaurantContext` (yêu cầu Owner + `businessType` thuộc `restaurant`/`cafe` + module `table_reservation`), `validateSettingsPayload`, `validateTablePayload`.
- `backend/src/services/restaurantSettingsService.js`: `getSettings` (trả default an toàn khi chưa có bản ghi), `upsertSettings` (atomic `sql.Transaction` + `WITH (UPDLOCK, HOLDLOCK)` chống tạo bản ghi trùng khi đồng thời).
- `backend/src/services/restaurantTableService.js`: CRUD bàn, `updateTableStatus`, `reorderTables` (transaction), kiểm tra `TableCode` unique theo `ProfileId` (`409 TABLE_CODE_DUPLICATE`), và bảo vệ xóa khi có `TableReservationTables` (`409 TABLE_IN_USE`).
- `backend/src/controllers/restaurantController.js` & `backend/src/routes/restaurantRoutes.js`: API `/api/restaurant/settings` và `/api/restaurant/tables/*`.
- `backend/test-phase18-group3-restaurant.mjs`: Backend unit/HTTP integration tests (Mock DB, 3/3 test groups PASS).
- `frontend/src/services/restaurantService.js`: API wrapper cho `/api/restaurant/*`.
- `frontend/src/features/restaurant/RestaurantManagement.css`, `RestaurantSettingsPage.jsx`, `RestaurantTableManagementPage.jsx`, `RestaurantTableFormModal.jsx`.
- `frontend/src/features/website/__tests__/phase18-group3-restaurant.test.mjs`: Frontend SSR & API wrapper tests (5/5 PASS).
- `docs/PHASE_18_GROUP_3_COMPLETION_REPORT.md`: báo cáo hoàn thành Group 3.

### Chỉnh sửa
- `backend/src/app.js`: mount `/api/restaurant`.
- `backend/src/middlewares/errorHandler.js`: thêm `"TABLE_CODE_DUPLICATE"`, `"TABLE_IN_USE"` vào `SAFE_APP_CODES`.
- `frontend/src/config/businessModules.js`: kích hoạt điều hướng `Quản lý bàn` (`/dashboard/tables`) và `Cài đặt nhà hàng` (`/dashboard/restaurant/settings`), giữ `Đặt bàn` (`/dashboard/reservations`) ở trạng thái `soon: true` chờ Group 4.
- `frontend/src/layouts/components/Sidebar.jsx` & `frontend/src/layouts/DashboardLayout.jsx`: bổ sung icon `FiSliders` và tiêu đề route `/dashboard/restaurant/settings`.
- `frontend/src/routes/AppRoutes.jsx`: bảo vệ `/dashboard/tables` và `/dashboard/restaurant/settings` bằng `<ModuleProtectedRoute requiredModule="table_reservation">`.

---

## 2. Database Schema & Migration

Script: `database/scripts/phase-18-group3-restaurant-settings-tables.sql` (**CHƯA CHẠY** lên `BioBookingDB` thật).
- Điều kiện tiên quyết: Phase 18 Group 1 (`BusinessType`, `ProfileModules`) phải được chạy trước.
- **`dbo.RestaurantSettings`**: `ProfileId` (PK, FK -> `Profiles(Id)` `ON DELETE NO ACTION`), `ApprovalMode` (`AUTO_APPROVE` | `MANUAL_APPROVAL`, default `'MANUAL_APPROVAL'`), `DefaultDiningMinutes` (`15..720`, default `90`), `AllowTableCombine` (`BIT`, default `0`), `MaxPartySize` (`1..200`, default `20`), `CreatedAt`, `UpdatedAt`.
- **`dbo.RestaurantTables`**: `Id` (PK), `ProfileId` (FK -> `Profiles(Id)` `ON DELETE NO ACTION`), `TableCode NVARCHAR(50) NOT NULL`, `TableName NVARCHAR(150) NULL`, `AreaName NVARCHAR(100) NULL`, `Capacity INT CHECK (Capacity > 0)`, `AllowCombine BIT DEFAULT 0`, `Status` (`active` | `maintenance` | `inactive`, default `'active'`), `SortOrder INT DEFAULT 0`, `CreatedAt`, `UpdatedAt`, `UQ_RestaurantTables_Profile_Code (ProfileId, TableCode)`, index `IX_RestaurantTables_Profile_Status_Sort`.
- Không sửa `Services`, `Availabilities`, `Bookings`, `MenuCategories`, `MenuItems`, hay thêm cột reservation vào `RestaurantTables`.

---

## 3. API & Business Rules

- **Settings:** `GET /api/restaurant/settings`, `PUT /api/restaurant/settings`.
- **Tables:** `GET /api/restaurant/tables`, `GET /api/restaurant/tables/:id`, `POST /api/restaurant/tables`, `PUT /api/restaurant/tables/:id`, `DELETE /api/restaurant/tables/:id`, `PATCH /api/restaurant/tables/:id/status`, `PATCH /api/restaurant/tables/reorder`.
- **Quy tắc:**
  - Chỉ Owner thuộc loại hình `restaurant` / `cafe` và bật module `table_reservation` mới được truy cập (`403 MODULE_DISABLED` cho `spa_salon` hoặc shop tắt module).
  - `ProfileId` lấy từ JWT Owner, bỏ qua mọi `profileId` từ client.
  - `TableCode` unique trong cùng `ProfileId`, cho phép trùng `TableCode` giữa hai cửa hàng khác nhau.
  - Chưa triển khai logic gán/ghép bàn hoặc đặt bàn.

---

## 4. Test Results & Quality Checks

- **Group 3 Backend (`backend/test-phase18-group3-restaurant.mjs`):** `3/3` test groups PASS (`exit=0`, Mock DB + HTTP server; **không phải SQL Server thật**).
- **Group 3 Frontend (`frontend/src/features/website/__tests__/phase18-group3-restaurant.test.mjs`):** `5/5` PASS (`exit=0`).
- **Regression Phase 11–18.2:**
  - Phase 11–15 (`15` files): `15/15` PASS (`exit=0`).
  - Phase 16 (`7` files): `6/7` PASS (`exit=0`); `test-phase16-group2-apis.mjs` **BLOCKED BY ENVIRONMENT** (`exit=1`, `localhost:1433` `ETIMEDOUT` trong sandbox).
  - Phase 17 (`7` files): `7/7` PASS (`exit=0`).
  - Phase 18 Group 1, 1.1 & Group 2 (`4` files): `4/4` PASS (`exit=0`).
- **Backend syntax (`node --check` 7 files):** PASS (`exit=0`).
- **Frontend ESLint (`oxlint`):** `0 errors`, `1 warning` (`react(set-state-in-effect)` tại `RestaurantSettingsPage.jsx:60`).
- **Frontend Build (`vite build`):** PASS (`206 modules`, `exit=0`).
- **`git diff --check`:** PASS (`exit=0`).

---

## 5. Migration Status, Vấn đề còn lại & Phần dành cho Group 4

- **Migration Status:** `phase-18-group1-multi-business-foundation.sql`, `phase-18-group2-menu-management.sql`, và `phase-18-group3-restaurant-settings-tables.sql` đều **CHƯA CHẠY** lên `BioBookingDB` thật.
- **Vấn đề còn lại:** Chưa chạy SQL Server integration thật và Browser Runtime QA trên Chrome.
- **Dành cho Group 4 (Table Reservation Engine):**
  - Tạo `dbo.TableReservations` và `dbo.TableReservationTables`.
  - Triển khai `AUTO_APPROVE` (kiểm tra trùng giờ, sức chứa, ghép bàn đồng thời trong `SERIALIZABLE` transaction) và `MANUAL_APPROVAL` (tạo `pending`, chủ quán chọn bàn duyệt/từ chối).
  - Triển khai trang `/dashboard/reservations` và Public API `/api/public/:slug/reservations`.
