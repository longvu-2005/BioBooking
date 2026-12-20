# PHASE 18 – GROUP 1: MULTI-BUSINESS CORE FOUNDATION – COMPLETION REPORT

**Dự án:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phase:** 18 – Multi-Business Platform Expansion
**Group:** 1 – Multi-Business Core Foundation
**Trạng thái:** COMPLETED (Migration script created & reviewed, Backend & Frontend implemented, Unit/Mock-DB/SSR tests + Lint + Build + Syntax + Diff PASS; SQL Server migration & Browser QA chưa thực thi trên DB/trình duyệt thật)

---

## 1. Files đã tạo mới / chỉnh sửa

### Tạo mới
- `database/scripts/phase-18-group1-multi-business-foundation.sql`: SQL migration additive cho `dbo.Profiles.BusinessType` và bảng `dbo.ProfileModules`.
- `backend/src/config/businessModules.js`: Centralized Business Module Registry (`spa_salon`, `restaurant`, `cafe`; `service_booking`, `menu_catalog`, `table_reservation`).
- `frontend/src/config/businessModules.js`: Frontend Business Module Registry & `getModuleNavDefinitions`.
- `backend/test-phase18-group1-multi-business.mjs`: Backend unit/HTTP integration tests (Mock DB, 5/5 test groups PASS).
- `frontend/src/features/website/__tests__/phase18-group1-multi-business.test.mjs`: Frontend Sidebar SSR & Profile API wrapper tests (3/3 PASS).
- `docs/PHASE_18_GROUP_1_COMPLETION_REPORT.md`: Tài liệu báo cáo Group 1.

### Chỉnh sửa
- `backend/src/services/profileService.js`: trả `businessType` + `enabledModules`, đồng bộ `dbo.ProfileModules`, xử lý fallback tương thích cho Profile cũ hoặc DB chưa migrate (`error.number === 208`), thêm `updateMyBusinessModules` và `getBusinessMetadata`.
- `backend/src/controllers/profileController.js`: validate `businessType` & `enabledModules` qua `businessModules.js`, thêm `updateMyBusinessModules` và `getBusinessTypes`.
- `backend/src/routes/profileRoutes.js`: thêm `GET /api/profiles/business-types` và `PATCH /api/profiles/me/modules`.
- `backend/src/services/authService.js`: cập nhật `findProfileByAccountId` sử dụng `formatProfileResponse` và `fetchProfileModuleRows` từ `profileService.js` để `/auth/me` & `/auth/login` trả đồng bộ `businessType` & `enabledModules`.
- `frontend/src/services/profileService.js`: thêm `getBusinessTypes` và `updateMyBusinessModules`.
- `frontend/src/layouts/components/Sidebar.jsx`: hiển thị navigation động theo `enabledModules` của Profile (`spa_salon` giữ nguyên Dịch vụ / Lịch hẹn / Khung giờ hoạt động; `restaurant`/`cafe` hiển thị Thực đơn / Quản lý bàn / Đặt bàn với badge `Sắp có`).
- `frontend/src/layouts/DashboardLayout.jsx` & `frontend/src/routes/AppRoutes.jsx`: chuẩn bị route titles và `<ComingSoonPage>` cho `/dashboard/menu`, `/dashboard/tables`, `/dashboard/reservations`.
- `frontend/src/features/onboarding/OnboardingPage.jsx` & `frontend/src/features/onboarding/components/BusinessInformationStep.jsx`: cho phép chọn `Loại hình kinh doanh` khi tạo Profile.
- `frontend/src/features/profile/ProfileManagementPage.jsx`: hiển thị và cho phép cấu hình `Loại hình kinh doanh` + `Module chức năng đang bật`.

---

## 2. Database Migration

Script: `database/scripts/phase-18-group1-multi-business-foundation.sql` (**chỉ tạo & kiểm tra tĩnh, chưa chạy lên SQL Server thật**).
- Mở rộng `dbo.Profiles` (additive): thêm `BusinessType VARCHAR(30) NOT NULL CONSTRAINT DF_Profiles_BusinessType DEFAULT ('spa_salon')` + `CK_Profiles_BusinessType CHECK (BusinessType IN ('spa_salon', 'restaurant', 'cafe'))`.
- Tạo bảng `dbo.ProfileModules`: `Id` (PK), `ProfileId` (FK -> `dbo.Profiles(Id) ON DELETE NO ACTION`), `ModuleKey VARCHAR(50)`, `IsEnabled BIT`, `CreatedAt`, `UpdatedAt`, `UQ_ProfileModules_Profile_Module (ProfileId, ModuleKey)`, `CK_ProfileModules_ModuleKey`, index `IX_ProfileModules_ProfileId`.
- Backfill idempotent `'service_booking'` cho các `Profiles` có `BusinessType = 'spa_salon'` bằng `WHERE NOT EXISTS`.
- Bao bọc trong `BEGIN TRY / BEGIN TRANSACTION` + `XACT_ABORT ON` + in-transaction post-checks trước `COMMIT`.

---

## 3. API thay đổi

- `GET /api/profiles/business-types`: trả catalog `businessTypes` và `modules` từ Business Module Registry.
- `POST /api/profiles`: nhận thêm `businessType` (mặc định `'spa_salon'`) và `enabledModules` (tùy chọn).
- `GET /api/profiles/me`, `GET /api/auth/me`, `POST /api/auth/login`: `data.profile` trả thêm `businessType` và `enabledModules`.
- `PUT /api/profiles/me`: hỗ trợ cập nhật `businessType` và `enabledModules` (giữ nguyên giá trị hiện tại nếu client cũ không gửi).
- `PATCH /api/profiles/me/modules`: endpoint riêng cập nhật `businessType` và/hoặc `enabledModules` của chính Owner (`req.user.id`).

---

## 4. Business Module Registry

- Tập trung tại `backend/src/config/businessModules.js` và `frontend/src/config/businessModules.js`:
  - `spa_salon` → `supportedModules: ["service_booking"]`
  - `restaurant` → `supportedModules: ["menu_catalog", "table_reservation"]`
  - `cafe` → `supportedModules: ["menu_catalog", "table_reservation"]`
- Mọi request có `businessType` ngoài whitelist, `moduleKey` ngoài registry, hoặc module không thuộc `supportedModules` của `businessType` đều bị từ chối với HTTP `400`.

---

## 5. Frontend thay đổi

- `Sidebar.jsx` đọc `profile` từ `AuthContext`, gọi `getModuleNavDefinitions(profile)`:
  - `spa_salon` (hoặc `profile === null` / thiếu field): giữ nguyên `Dịch vụ`, `Lịch hẹn`, `Khung giờ hoạt động`.
  - `restaurant` / `cafe`: hiển thị `Thực đơn`, `Quản lý bàn`, `Đặt bàn` (gắn nhãn `Sắp có` trỏ về `ComingSoonPage`, chưa tạo trang CRUD giả).
- `OnboardingPage.jsx` & `ProfileManagementPage.jsx`: bổ sung chọn loại hình kinh doanh và bật/tắt module tương ứng.

---

## 6. Test Results (Phase 18 Group 1)

- `node backend/test-phase18-group1-multi-business.mjs`: **5/5 test groups PASS** (`exit=0`, Mock DB + HTTP server):
  1. Legacy Profile mặc định `spa_salon` + `["service_booking"]` trên `/api/profiles/me` và `/api/auth/me`; `/api/profiles/business-types` trả 3 loại hình.
  2. Tạo Profile `restaurant` thành công với `["menu_catalog", "table_reservation"]`.
  3. Cập nhật Profile sang `cafe` và cấu hình `enabledModules` qua `PUT /profiles/me` và `PATCH /profiles/me/modules`.
  4. Từ chối `businessType` không hợp lệ (`400`), `moduleKey` không hợp lệ (`400`), và module không tương thích với `businessType` (`400`).
  5. Owner isolation: client gửi `profileId`/`id` của shop khác không làm thay đổi shop khác; `admin` bị chặn `403`.
- `node frontend/src/features/website/__tests__/phase18-group1-multi-business.test.mjs`: **3/3 PASS** (`exit=0`):
  - Sidebar render đúng module Spa cho `null` và `spa_salon`.
  - Sidebar render đúng `Thực đơn`, `Quản lý bàn`, `Đặt bàn` (`Sắp có`) cho `restaurant`/`cafe`.
  - `profileService` wrappers gọi đúng `/profiles/business-types` và `/profiles/me/modules`.

---

## 7. Regression & Quality Checks

- **Phase 11–15 (`15` files):** `15/15` PASS (`exit=0`).
- **Phase 16 (`7` files):** `6/7` PASS (`exit=0`); `test-phase16-group2-apis.mjs` **BLOCKED BY ENVIRONMENT** (`exit=1`, `localhost:1433` `ETIMEDOUT` trong sandbox).
- **Phase 17 (`7` files):** `7/7` PASS (`exit=0`).
- **Backend syntax (`node --check` 5 files mới/sửa):** PASS (`exit=0`).
- **Frontend ESLint (`npm --prefix frontend run lint`):** **0 warnings, 0 errors**.
- **Frontend Build (`npm --prefix frontend run build`):** PASS (`193 modules`, `exit=0`).
- **`git diff --check`:** PASS (`exit=0`).

---

## 8. Những phần chưa kiểm chứng & Vấn đề còn tồn tại

1. **SQL Migration chưa chạy lên `BioBookingDB` thật:** Script `phase-18-group1-multi-business-foundation.sql` chưa được thực thi trên SQL Server 2022 Express (theo quy tắc Group 1).
2. **Browser Runtime QA chưa chạy:** Chưa kiểm thử tương tác trực tiếp trên Chrome cho Onboarding / Profile Management / Sidebar sau chuyển loại hình.
3. **Lưu ý thiết kế:** Khi chưa chạy migration lên DB thật, các câu query `SELECT ... BusinessType FROM dbo.Profiles` trên SQL Server thật sẽ cần migration được chạy trước khi deploy code Group 1 lên môi trường chạy thật.

---

## 9. Hướng triển khai Group 2

- **Phase 18 – Group 2: Restaurant & Café Menu Management:**
  - Thực thi/xác nhận migration Group 1 trên `BioBookingDB`, sau đó tạo migration & CRUD cho `dbo.MenuCategories`, `dbo.MenuItems` (kèm ảnh `WebsiteAssets`, trạng thái `available`/`sold_out`/`hidden`, Public API `GET /api/public/:slug/menu`), và giao diện `/dashboard/menu`.
