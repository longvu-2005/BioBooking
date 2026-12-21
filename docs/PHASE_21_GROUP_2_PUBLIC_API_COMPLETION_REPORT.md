# PHASE 21.2 – PUBLIC BIO API & BUSINESS CONTEXT COMPLETION REPORT

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-21

---

## 1. API Response Contract Trước & Sau (`GET /api/public/:slug`)

### Trước Phase 21.2
- `profile`: `{ slug, shopName, bio, avatarUrl, address, phone, zaloUrl, facebookUrl, themeColor, isPro }`
- `services`: luôn query `dbo.Services`
- `availabilities`: lịch hoạt động theo tuần
- Không có `businessType`, `enabledModules`, `menu`, `reservationOptions`.

### Sau Phase 21.2 (Tương thích ngược 100%)
- `profile`: giữ nguyên toàn bộ field cũ + bổ sung `businessType`, `enabledModules`.
- Bổ sung top-level: `businessType`, `enabledModules`.
- `services`: chỉ query khi `enabledModules.includes("service_booking")` (trả `[]` nếu tắt).
- `availabilities`: lịch hoạt động công khai theo tuần (`dayOfWeek`, `startTime`, `endTime`, `slotInterval`, `isDayOff`).
- `menu`: `{ categories, items }` khi `enabledModules.includes("menu_catalog")`, ngược lại `null`.
- `reservationOptions`: `{ settings: { approvalMode, defaultDiningMinutes, allowTableCombine, maxPartySize }, areas }` khi `enabledModules.includes("table_reservation")`, ngược lại `null`.

---

## 2. Data Source Thực Tế & Module-Aware Behavior

- **Business Context (`resolvePublicBusinessContext`):** Đọc `Profiles.BusinessType` và `dbo.ProfileModules` (qua `getMultiBusinessSchemaCapabilities`, `fetchProfileModuleRows`, `resolveEffectiveModules`). Nếu DB chưa chạy migration Phase 18 hoặc bảng `MenuCategories`/`RestaurantSettings`/`RestaurantTables` chưa tồn tại (SQL error `208`), fallback an toàn không làm sập API.
- **Public Booking Guards:** `getPublicSlotsBySlug` (`GET /api/public/:slug/slots`) và `createPublicBookingBySlug` (`POST /api/public/:slug/bookings`) hiện kiểm tra `enabledModules.includes("service_booking")`; nếu bị tắt → trả `403 MODULE_DISABLED`.
- **Public Reservation Guards:** `tableReservationService` (`resolvePublicRestaurantBySlug`) tiếp tục từ chối (`404`) khi `table_reservation` không được bật.
- **Public Menu (`GET /api/public/:slug/menu`):** Trả thêm `businessType` và `enabledModules` trong `profile`, dùng chung `loadPublicMenuData`.

---

## 3. Security & Profile Isolation

- Mọi truy vấn scope chặt theo `ProfileId` lấy từ `findActiveProfileBySlug` (`WHERE LOWER(p.Slug) = @Slug AND a.IsActive = 1`).
- Không trả `AccountId`, `Email`, `DraftJson`, hay dữ liệu quản trị nội bộ.
- Tài khoản bị khóa (`IsActive = 0`) hoặc `slug` không tồn tại vẫn trả `404`.

---

## 4. Test Results

- `node backend/test-phase21-group2-public-api.mjs`: **PASS** (đủ 12 kịch bản `spa_salon`, `restaurant`, `cafe`, module disabled, empty data, multi-store isolation, locked account, missing slug, module-disabled booking/reservation + Live SQL `BioBookingDB` transaction test).
- `node backend/test-phase17-group7-public-website.mjs`: **PASS** (`0`).
- `node backend/test-phase18-group2-menu-management.mjs`: **PASS** (`5/5`, `0`).
- `node backend/test-phase18-group4-reservations.mjs`: **PASS** (`5/5`, `0`).
- `node --check backend/src/services/publicService.js`: **PASS** (`0`).
- `git diff --check`: **PASS** (`0`).

---

## 5. Giới hạn còn tồn tại (thuộc Phase 21.3+)

- Frontend `PublicBioPage.jsx` và `PublicMenuCatalogBlock.jsx` chưa được cập nhật để hiển thị Menu & Đặt bàn trên Legacy Bio theo `businessType`/`enabledModules` mới (sẽ triển khai ở **Phase 21.3**).
