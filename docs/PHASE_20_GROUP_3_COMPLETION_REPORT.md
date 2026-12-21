# PHASE 20 – GROUP 20.3 COMPLETION REPORT
## Multi-Store Service Layer Propagation

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-21

---

## 1. Danh sách Service / Validator đã khảo sát

Đã rà soát toàn bộ `backend/src/**/*.js` cho các truy vấn `dbo.Profiles` và `AccountId = @AccountId`:
- `dashboardService.js`
- `serviceService.js`
- `availabilityService.js`
- `bookingService.js`
- `notificationService.js`
- `menuValidator.js`, `menuCategoryService.js`, `menuItemService.js`
- `restaurantValidator.js`, `restaurantSettingsService.js`, `restaurantTableService.js`, `tableReservationService.js`
- `websiteService.js`
- `websiteAssetService.js`
- `websiteAiService.js`
- `profileService.js` (đã xử lý ở Group 20.2)
- `authService.js`, `adminService.js`, `publicService.js` (xem mục 3)

---

## 2. Danh sách Service / Validator đã refactor

Tất cả 10 nhóm Owner service/validator dưới đây đều đã sử dụng `resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId, ...)` để xác thực quyền sở hữu (`WHERE Id = @ProfileId AND AccountId = @AccountId`) và hỗ trợ `X-Profile-Id` (cũng như fallback `ORDER BY CreatedAt ASC, Id ASC` khi không có header):

1. `backend/src/services/dashboardService.js` (`getOverview`) + `dashboardController.js`
2. `backend/src/services/serviceService.js` (`listServices`, `getServiceById`, `createService`, `updateService`, `toggleServiceStatus`, `deleteService`) + `serviceController.js`
3. `backend/src/services/availabilityService.js` (`getMyAvailabilities`, `upsertMyAvailabilities`) + `availabilityController.js`
4. `backend/src/services/bookingService.js` (`listOwnerBookings`, `updateBookingStatus`) + `bookingController.js`
5. `backend/src/services/notificationService.js` (`listOwnerNotifications`) + `notificationController.js`
6. `backend/src/utils/menuValidator.js` (`getOwnerMenuContext`) + `menuCategoryService.js` + `menuItemService.js` + `menuController.js`
7. `backend/src/utils/restaurantValidator.js` (`getOwnerRestaurantContext`) + `restaurantSettingsService.js` + `restaurantTableService.js` + `tableReservationService.js` (các hàm Owner) + `restaurantController.js` + `tableReservationController.js`
8. `backend/src/services/websiteService.js` (`getOwnerProfile` cho toàn bộ 13 API Owner: Site, Pages, Draft, Publish, Unpublish, Versions, Restore, Preview, From-Template) + `websiteController.js`
9. `backend/src/services/websiteAssetService.js` (`uploadAsset`, `listAssets`, `getAssetById`, `getOwnerAssetFile` khi dùng Bearer JWT, `deleteAsset`) + `websiteAssetController.js`
10. `backend/src/services/websiteAiService.js` (`loadOwnerAiContext` cho `generateWebsiteProposal`, `chatEditWebsiteProposal`) + `websiteAiController.js`

Đồng thời mở rộng `resolveOwnerProfileContext` (`backend/src/utils/profileContextResolver.js`) hỗ trợ `hasBusinessType` và `includeDetails`, và `profileContextMiddleware.js` gắn `req.requestedProfileId` để giữ tương thích 100% với fallback khi không gửi `X-Profile-Id`.

---

## 3. Danh sách Service chưa refactor và lý do

- `authService.js` (`findProfileByAccountId`): Giữ nguyên cho Login / Google Login / `/auth/me` theo đúng phạm vi Group 20.3 ("Không thay đổi Login/Register/Google Login").
- `adminService.js`: Giữ nguyên cơ chế quản trị toàn hệ thống của Admin (`/api/admin/*`).
- `publicService.js` và các hàm Public trong `bookingService.js` (`createPublicBooking`, `getAvailableSlots`), `tableReservationService.js` (`getPublicReservationOptionsBySlug`, `createPublicReservationBySlug`), `websiteAssetService.js` (`getPublicAssetFile`): Resolve theo `Profiles.Slug` hoặc `AssetId` đã xuất bản, không phụ thuộc `X-Profile-Id`.
- `profileService.js` (`/me`, `/me/modules`): Giữ nguyên backward compatibility cho single-store; quản lý nhiều cửa hàng đã có Group 20.2 (`/api/profiles`, `/api/profiles/:profileId`).

---

## 4. Route đã mount Profile Context Middleware (`attachOwnerProfileContext`)

Đã mount `router.use(attachOwnerProfileContext)` ngay sau `router.use(authenticate)` tại:
- `backend/src/routes/dashboardRoutes.js`
- `backend/src/routes/serviceRoutes.js`
- `backend/src/routes/availabilityRoutes.js`
- `backend/src/routes/bookingRoutes.js`
- `backend/src/routes/notificationRoutes.js`
- `backend/src/routes/menuRoutes.js`
- `backend/src/routes/restaurantRoutes.js`
- `backend/src/routes/tableReservationRoutes.js`
- `backend/src/routes/websiteRoutes.js` (mount sau `authenticate` nên bao phủ `/ai/*`, `/sites*`, `/pages*`, `/assets*`, nhưng không ảnh hưởng `/templates*` và `/assets/:assetId/file?token=...`).

Không mount vào `app.js` toàn cục; `/api/auth/*`, `/api/public/*`, `/api/admin/*`, `/api/profiles/*` không bị ép qua middleware này.

---

## 5. Những truy vấn `AccountId` cũ còn tồn tại

- `authService.js:78`: `findProfileByAccountId` (Login / `/auth/me` — giữ nguyên theo phạm vi).
- `profileService.js`: các endpoint legacy `/me` (`getMyProfile`, `updateMyProfile`, `updateMyBusinessModules`) và `checkSlugAvailability(..., excludeAccountId)`.
- `adminService.js`: JOIN thống kê Owner ↔ Shops cho Admin.
- `profileContextResolver.js`: Fallback `WHERE AccountId = @AccountId ORDER BY CreatedAt ASC, Id ASC` khi request không gửi `X-Profile-Id`.

---

## 6. Kết quả kiểm tra Ownership & Isolation

- Owner A (`A1: spa_salon`, `A2: restaurant`) và Owner B (`B1: cafe`):
  - Dữ liệu `Services`, `Bookings`, `MenuCategories`, `RestaurantSettings`, `RestaurantTables`, `TableReservations`, `Dashboard`, `Notifications`, `WebsiteSites`, `WebsitePages`, `WebsiteAssets` được cô lập hoàn toàn theo `ProfileId` / `SiteId`.
  - Cross-store (A2 truy cập Page/Asset của A1 hoặc thực hiện AI chat lên `pageId` của A1) bị từ chối `404`.
  - Cross-owner (A gửi `X-Profile-Id` của B1, hoặc B gửi `X-Profile-Id` của A1/A2) bị từ chối `404 PROFILE_NOT_FOUND`.
  - `X-Profile-Id` sai định dạng bị từ chối `400 INVALID_PROFILE_ID`.
  - Thiếu `X-Profile-Id` tự động fallback về `A1` (`CreatedAt ASC, Id ASC`).
  - Public APIs, Auth APIs, Admin APIs không bị ảnh hưởng bởi `X-Profile-Id`.

---

## 7. Tests PASS / FAIL / BLOCKED

- `backend/test-phase20-group3-propagation.mjs`: **PASS** (17/17 kịch bản HTTP propagation + Live SQL Server `BioBookingDB` transaction rollback test cho `Services` & `WebsiteSites`).
- `backend/test-phase18-group2-menu-management.mjs`: **PASS** (5/5).
- `backend/test-phase17-group3-publish.mjs`: **PASS**.
- `backend/test-phase17-group4-version-history.mjs`: **PASS**.
- `backend/test-phase17-group5-restore-version.mjs`: **PASS**.
- `backend/test-phase17-group7-public-website.mjs`: **PASS** (3/3).
- `backend/test-phase18-group1-multi-business.mjs`: **PASS** (7/7).
- `backend/test-phase18-group3-restaurant.mjs`: **PASS**.
- `backend/test-phase18-group4-reservations.mjs`: **PASS**.
- `backend/test-phase18-group5-1-backend.mjs`: **PASS**.
- `backend/test-phase19-group2-ai-provider.mjs`: **PASS** (mock provider; live Gemini API key trước đó báo invalid ở Group 19.8 nên chỉ chạy mock unit test).
- `backend/test-phase19-group3-ai-generation.mjs`: **PASS**.
- `backend/test-phase19-group4-ai-chat-editing.mjs`: **PASS**.
- `backend/test-phase20-group1-multi-store.mjs`: **PASS**.
- `backend/test-phase20-group2-profile-apis.mjs`: **PASS**.
- Syntax check toàn bộ `backend/src/**/*.js`: **PASS** (`0`).
- `git diff --check`: **PASS** (`0`).

*(Lưu ý: `test-phase18-group2-menu-management.mjs` đã được sửa lỗi nhỏ ở `menuItemService.js` và chạy lại đạt `5/5 PASS`; các suite Phase 17/18/19 còn lại đã PASS ngay trước lần sửa 1 dòng đó ở `menuItemService.js`.)*

---

## 8. Những rủi ro còn lại

1. Frontend (`AuthContext`, `api.js`, Store Switcher) chưa gửi `X-Profile-Id` nên UI thực tế vẫn đang thao tác trên cửa hàng đầu tiên cho đến khi hoàn thành **Group 20.4**.
2. `GET /api/auth/me` vẫn chỉ trả 1 `profile` đầu tiên; Group 20.4 cần gọi `GET /api/profiles` để nạp danh sách cửa hàng cho Store Switcher.
3. Khi đổi `BusinessType`, dữ liệu cũ không bị xóa tự động — các API thuộc module cũ sẽ trả `403 MODULE_DISABLED` cho đến khi bật lại module tương ứng.
