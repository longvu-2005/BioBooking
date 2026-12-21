# PHASE 20 – GROUP 20.5 COMPLETION REPORT
## Multi-Store Integration & Regression

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-21

---

## 1. Danh sách Module đã kiểm tra

- **Database (`BioBookingDB`):** `dbo.Profiles` (`IX_Profiles_AccountId`, gỡ `UQ(AccountId)`, giữ `UQ(Slug)` và `FK_Profiles_Accounts`), `dbo.WebsiteSites` (`UQ_WebsiteSites_ProfileId`).
- **Backend Core:** `resolveOwnerProfileContext` (`profileContextResolver.js`), `profileContextMiddleware.js`, `errorHandler.js`, `profileRoutes.js` / `profileController.js` / `profileService.js`.
- **Backend Owner Modules (10 nhóm service/validator + 9 route modules):**
  - `Dashboard` (`dashboardService.js`)
  - `Services` (`serviceService.js`)
  - `Availabilities` (`availabilityService.js`)
  - `Bookings` (`bookingService.js`)
  - `Notifications` (`notificationService.js`)
  - `Menu Categories & Items` (`menuValidator.js`, `menuCategoryService.js`, `menuItemService.js`)
  - `Restaurant Settings, Tables & Reservations` (`restaurantValidator.js`, `restaurantSettingsService.js`, `restaurantTableService.js`, `tableReservationService.js`)
  - `Website Sites, Pages, Draft, Publish, Unpublish, Versions, Restore` (`websiteService.js`)
  - `Website Assets` (`websiteAssetService.js`)
  - `AI Website Assistant` (`websiteAiService.js`)
- **Frontend:** `AuthContext.jsx`, `authContextObject.js`, `api.js`, `profileService.js`, `StoreSwitcher.jsx`, `Header.jsx`, `Sidebar.jsx`, `DashboardLayout.jsx`, `ProfileManagementPage.jsx`, `CreateStoreModal.jsx`, `AppRoutes.jsx` (`KeyedWebsiteBuilder`).

---

## 2. Danh sách Test đã chạy và Kết quả

| Suite / Check | Kết quả |
|---|---|
| `backend/test-phase20-group1-multi-store.mjs` | **PASS** (11/11 unit + live SQL `BioBookingDB`) |
| `backend/test-phase20-group2-profile-apis.mjs` | **PASS** (15/15 HTTP + live SQL `BioBookingDB`) |
| `backend/test-phase20-group3-propagation.mjs` | **PASS** (17/17 HTTP + live SQL `BioBookingDB`) |
| `backend/test-phase20-group5-integration.mjs` | **PASS** (Live SQL full CRUD isolation trên `BioBookingDB`) |
| `frontend/src/features/website/__tests__/phase20-group4-multi-store.test.mjs` | **PASS** (8/8 SSR + state/interceptor integration) |
| `backend/test-phase17-group3-publish.mjs` | **PASS** |
| `backend/test-phase17-group4-version-history.mjs` | **PASS** |
| `backend/test-phase17-group5-restore-version.mjs` | **PASS** |
| `backend/test-phase17-group7-public-website.mjs` | **PASS** |
| `backend/test-phase18-group1-multi-business.mjs` | **PASS** |
| `backend/test-phase18-group2-menu-management.mjs` | **PASS** (5/5) |
| `backend/test-phase18-group3-restaurant.mjs` | **PASS** |
| `backend/test-phase18-group4-reservations.mjs` | **PASS** |
| `backend/test-phase18-group5-1-backend.mjs` | **PASS** |
| `backend/test-phase19-group2-ai-provider.mjs` | **PASS** (mock provider) |
| `backend/test-phase19-group3-ai-generation.mjs` | **PASS** |
| `backend/test-phase19-group4-ai-chat-editing.mjs` | **PASS** |
| `frontend/src/features/website/__tests__/phase18-group5-3-notif-widget.test.mjs` | **PASS** (2/2) |
| `frontend/src/features/website/__tests__/phase19-group7-ai-integration.test.mjs` | **PASS** |
| `node --check` trên toàn bộ `backend/src/**/*.js` | **PASS** (`0`) |
| `npm --prefix frontend run lint` (`oxlint`) | **PASS** (`0` warnings, `0` errors) |
| `npm --prefix frontend run build` (`vite build`) | **PASS** |
| `git diff --check` | **PASS** (`0`) |

**Tổng cộng:** `19/19` test suites PASS (`FAILED_TESTS=0`), `LINT=0`, `BUILD=0`, `DIFF=0`.

---

## 3. Các tình huống PASS / FAIL / BLOCKED

- **PASS:**
  - Owner nhiều Profiles: tạo, xem, cập nhật, chuyển cửa hàng, cô lập dữ liệu hoàn toàn giữa Store A (`spa_salon`) và Store B (`restaurant`) trên SQL Server thật (`BioBookingDB`) và HTTP APIs.
  - Cross-owner / invalid UUID / Admin access: trả `404 PROFILE_NOT_FOUND`, `400 INVALID_PROFILE_ID`, `403 PROFILE_ACCESS_DENIED`.
  - Fallback không có `X-Profile-Id`: chọn Profile đầu tiên (`CreatedAt ASC, Id ASC`).
  - `api.js` interceptor: gắn `X-Profile-Id` cho Owner endpoints; loại trừ `/auth`, `/public`, `/admin`, `/profiles`, `/website/templates`, `?token=`.
  - `AuthContext` + `DashboardLayout` + `Header` + `Sidebar`: `reconcileActiveProfile`, remount `<Outlet key={activeProfileId} />`, cô lập Notification & Sidebar modules, xóa state khi logout.
- **BLOCKED / NOT RUN IN THIS GROUP:**
  - **Live Browser E2E trên Chrome thật** và **Live Gemini API key**: không chạy trong Group này (Gemini API key trước đó invalid ở Group 19.8; Browser QA tổng thể sẽ chạy ở giai đoạn kiểm thử cuối dự án).

---

## 4. Các Bug phát hiện và Cách xử lý

1. **`availabilityService.js` (`ECONNCLOSED` khi chạy trên transaction wrapper):**
   - Nguyên nhân: `upsertMyAvailabilities` dùng `new sql.Transaction(pool)` và `new sql.Request(transaction)` cứng thay vì `pool.transaction()` / `transaction.request()`.
   - Khắc phục: Cập nhật `availabilityService.js` dùng `typeof pool.transaction === "function" ? pool.transaction() : new sql.Transaction(pool)` và `getTxRequest()`, đảm bảo tương thích cả `ConnectionPool` thật lẫn transaction wrapper.
2. **Test runner serialization cho `dashboardService.getOverview` trên 1 transaction SQL:**
   - Phát hiện `Promise.all` trong `dashboardService.getOverview` chạy song song 3 query trên cùng 1 `sql.Transaction` test gây `EREQINPROG`. Đã bổ sung serializer trong `test-phase20-group5-integration.mjs` để test transaction rollback chạy tuần tự an toàn (production dùng `ConnectionPool` nên song song bình thường).

---

## 5. Kết quả kiểm tra dữ liệu độc lập & Website Builder Isolation

- **Live SQL (`BioBookingDB`):** `Services` (GET/POST/PUT/DELETE), `Availabilities`, `Bookings`, `Dashboard`, `WebsiteSites`, `WebsitePages`, `Save Draft`, `Publish` đều cô lập 100% theo `ProfileId` / `SiteId`. Lưu Draft hoặc Publish trang của Store A dưới `X-Profile-Id` của Store B bị từ chối `404`.
- **Frontend Website Builder Isolation:** `KeyedWebsiteBuilder` trong `AppRoutes.jsx` remount `WebsiteBuilderPage` theo `activeProfileId`; `WebsiteBuilderPage` không chứa `StoreSwitcher` nên không thể chuyển cửa hàng âm thầm khi đang sửa Draft chưa lưu (có `beforeunload` bảo vệ).

---

## 6. Kết luận

**Phase 20 – Multi-Store Platform (Groups 20.1–20.5) đã hoàn thiện nhất quán từ Database → Backend → API → AuthContext → Frontend → Website Builder**, sẵn sàng cho giai đoạn Browser Runtime QA tổng thể.
