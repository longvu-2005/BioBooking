# PHASE 18 – GROUP 2: MENU MANAGEMENT – COMPLETION REPORT

**Dự án:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phase:** 18 – Multi-Business Platform Expansion
**Group:** 2 – Menu Management (Restaurant & Café)
**Trạng thái:** COMPLETED (Migration script created, Backend & Public Menu APIs + Frontend UI + Module Route Guard + Unit/Mock-DB/SSR tests + Lint + Build + Syntax + Diff PASS; SQL Migration **CHƯA CHẠY** lên DB thật và Browser QA chưa chạy)

---

## 1. Files đã tạo mới / chỉnh sửa

### Tạo mới
- `database/scripts/phase-18-group2-menu-management.sql`: SQL migration tạo `dbo.MenuCategories` và `dbo.MenuItems` (kèm composite FK bảo đảm `CategoryId` cùng `ProfileId`, `AssetId` FK -> `WebsiteAssets`, `CHECK Price >= 0`, `CHECK AvailabilityStatus`, indexes, post-checks).
- `backend/src/utils/menuValidator.js`: kiểm tra quyền Owner + module `menu_catalog` (`getOwnerMenuContext`), validate payload Category, MenuItem, reorder IDs.
- `backend/src/services/menuCategoryService.js`: CRUD Category, toggle `isActive`, `deleteCategory` (`409 CATEGORY_HAS_ITEMS` nếu còn món, hỗ trợ `?unassign=true` chuyển món về `CategoryId = NULL`), `reorderCategories` (transaction).
- `backend/src/services/menuItemService.js`: CRUD MenuItem, tìm kiếm/lọc theo danh mục/trạng thái, `updateMenuItemAvailability`, `reorderMenuItems` (transaction), kiểm tra `CategoryId` & `AssetId` ownership; xóa MenuItem không xóa `WebsiteAssets`.
- `backend/src/controllers/menuController.js` & `backend/src/routes/menuRoutes.js`: route `/api/menu/*`.
- `backend/test-phase18-group2-menu-management.mjs`: test Backend Group 2 (5/5 test groups PASS, Mock DB + HTTP server).
- `frontend/src/services/menuService.js`: API wrapper cho `/api/menu/*`.
- `frontend/src/routes/ModuleProtectedRoute.jsx`: route guard kiểm tra `enabledModules` theo `requiredModule`.
- `frontend/src/features/menu/MenuManagement.css`, `MenuManagementPage.jsx`, `MenuCategoryManagement.jsx`, `MenuItemManagement.jsx`, `MenuCategoryFormModal.jsx`, `MenuItemFormModal.jsx` (tái sử dụng `AssetLibraryModal`).
- `frontend/src/features/website/__tests__/phase18-group2-menu-management.test.mjs`: test Frontend Group 2 (5/5 PASS).
- `docs/PHASE_18_GROUP_2_COMPLETION_REPORT.md`: báo cáo hoàn thành Group 2.

### Chỉnh sửa
- `backend/src/app.js`: mount `/api/menu`.
- `backend/src/middlewares/errorHandler.js`: thêm `"CATEGORY_HAS_ITEMS"`, `"MODULE_DISABLED"` vào `SAFE_APP_CODES`.
- `backend/src/services/publicService.js`, `publicController.js`, `publicRoutes.js`: thêm `GET /api/public/:slug/menu`.
- `backend/src/services/websiteAssetService.js`: export `buildOwnerAssetUrl`; cập nhật `getPublicAssetFile` cho phép ảnh thuộc `MenuItems` active (`available`/`sold_out`) và `deleteAsset` chặn `409 ASSET_IN_USE` khi ảnh đang gắn với `MenuItems`.
- `frontend/src/services/publicService.js`: thêm `getPublicMenu`.
- `frontend/src/config/businessModules.js`: đánh dấu `menu_catalog.implemented = true`, bỏ badge `Sắp có` ở mục `Thực đơn`.
- `frontend/src/routes/AppRoutes.jsx`: bảo vệ `/dashboard/menu` bằng `<ModuleProtectedRoute requiredModule="menu_catalog"><MenuManagementPage /></ModuleProtectedRoute>`.

---

## 2. Database Schema & Migration

Script: `database/scripts/phase-18-group2-menu-management.sql` (**CHƯA CHẠY** lên `BioBookingDB` thật).
- Yêu cầu Phase 18 Group 1 (`BusinessType`, `ProfileModules`) đã tồn tại trước khi chạy.
- **`dbo.MenuCategories`**: `Id` (PK), `ProfileId` (FK -> `Profiles(Id)` `ON DELETE NO ACTION`), `Name NVARCHAR(150)`, `Description NVARCHAR(500) NULL`, `SortOrder INT DEFAULT 0`, `IsActive BIT DEFAULT 1`, `CreatedAt`, `UpdatedAt`, `UQ_MenuCategories_Profile_Id (ProfileId, Id)`, `IX_MenuCategories_Profile_Sort`.
- **`dbo.MenuItems`**: `Id` (PK), `ProfileId` (FK -> `Profiles(Id)` `ON DELETE NO ACTION`), `CategoryId UNIQUEIDENTIFIER NULL`, `Name NVARCHAR(200)`, `Description NVARCHAR(2000) NULL`, `Price DECIMAL(18,2) CHECK (Price >= 0)`, `AssetId UNIQUEIDENTIFIER NULL` (FK -> `WebsiteAssets(Id)` `ON DELETE NO ACTION`), `AvailabilityStatus VARCHAR(20) CHECK IN ('available','sold_out','hidden')`, `IsFeatured BIT DEFAULT 0`, `SortOrder INT DEFAULT 0`, `CreatedAt`, `UpdatedAt`, composite FK `FK_MenuItems_Category_SameProfile (ProfileId, CategoryId) REFERENCES dbo.MenuCategories (ProfileId, Id) ON DELETE NO ACTION`, indexes `IX_MenuItems_Profile_Category_Sort` và `IX_MenuItems_AssetId`.

---

## 3. API Contracts & Business Rules

### Owner APIs (`/api/menu`, yêu cầu JWT Owner + module `menu_catalog`)
- Categories: `GET /api/menu/categories`, `POST /api/menu/categories`, `PUT /api/menu/categories/:id`, `DELETE /api/menu/categories/:id` (`409 CATEGORY_HAS_ITEMS` hoặc `?unassign=true`), `PATCH /api/menu/categories/:id/status`, `PATCH /api/menu/categories/reorder`.
- Items: `GET /api/menu/items` (`categoryId`, `status`, `search`), `GET /api/menu/items/:id`, `POST /api/menu/items`, `PUT /api/menu/items/:id`, `DELETE /api/menu/items/:id`, `PATCH /api/menu/items/:id/availability`, `PATCH /api/menu/items/reorder`.

### Public API
- `GET /api/public/:slug/menu` (no auth): trả danh mục `IsActive = 1` và các món `AvailabilityStatus IN ('available', 'sold_out')` (ẩn hoàn toàn `hidden` và món thuộc danh mục tắt), kèm `imageUrl: "/api/public/assets/:assetId"`, không lộ dữ liệu Owner.

---

## 4. Test Results & Quality Checks

- **Group 2 Backend (`backend/test-phase18-group2-menu-management.mjs`):** `5/5` test groups PASS (`exit=0`, Mock DB + HTTP server; **không phải SQL Server thật**).
- **Group 2 Frontend (`frontend/src/features/website/__tests__/phase18-group2-menu-management.test.mjs`):** `5/5` PASS (`exit=0`).
- **Regression Phase 11–18.1:**
  - Phase 11–15 (`15` files): `15/15` PASS (`exit=0`).
  - Phase 16 (`7` files): `6/7` PASS (`exit=0`); `test-phase16-group2-apis.mjs` **BLOCKED BY ENVIRONMENT** (`exit=1`, `localhost:1433` `ETIMEDOUT` trong sandbox).
  - Phase 17 (`7` files): `7/7` PASS (`exit=0`).
  - Phase 18 Group 1 & 1.1 (`2` files): `2/2` PASS (`exit=0`).
- **Backend syntax (`node --check` 11 files):** PASS (`exit=0`).
- **Frontend ESLint (`oxlint`):** `0 warnings, 0 errors` (103 files).
- **Frontend Build (`vite build`):** PASS (`201 modules`, `exit=0`).
- **`git diff --check`:** PASS (`exit=0`).

---

## 5. Blockers, Migration Status & Technical Debt

- **Migration Status:** `phase-18-group1-multi-business-foundation.sql` và `phase-18-group2-menu-management.sql` **CHƯA CHẠY** lên `BioBookingDB` thật.
- **Chưa kiểm chứng:** SQL Server integration thật cho `MenuCategories`/`MenuItems` (kể cả composite FK) và Browser Runtime QA trên Chrome.
- **Technical Debt:** Cần chạy migration Group 1 & Group 2 theo đúng thứ tự trước khi test live trên SQL Server; `vite` bundle chính (`~660 kB`) có thể tối ưu code-splitting ở phase sau.
