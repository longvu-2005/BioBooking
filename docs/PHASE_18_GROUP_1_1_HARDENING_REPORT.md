# PHASE 18 – GROUP 1.1: MULTI-BUSINESS FOUNDATION HARDENING REPORT

**Dự án:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phase:** 18 – Multi-Business Platform Expansion
**Group:** 1.1 – Multi-Business Foundation Hardening
**Trạng thái:** COMPLETED (Hardening fixes implemented, Group 1.1 tests + Phase 11–17 regression + Lint + Build + Syntax + Diff PASS; SQL Migration **CHƯA CHẠY** lên database thật)

---

## 1. Các vấn đề tìm thấy

1. **Auth & Profile crash trên database chưa chạy migration:**
   - Trong Group 1, `findProfileByAccountId` (`authService.js`) và `getMyProfile` / `updateMyProfile` (`profileService.js`) truy vấn trực tiếp cột `BusinessType` trên `dbo.Profiles`. Nếu migration `phase-18-group1-multi-business-foundation.sql` chưa được chạy, SQL Server sẽ trả lỗi `207 (Invalid column name 'BusinessType')`, làm hỏng login, `/api/auth/me` và `/api/profiles/me`.
   - `fetchProfileModuleRows` trước đây bắt `error.number === 208` thay vì kiểm tra schema bằng metadata tường minh (`COL_LENGTH` / `OBJECT_ID`), có nguy cơ che giấu hoặc thiếu kiểm soát khi phân biệt 2 trạng thái: *bảng chưa tồn tại* vs *bảng tồn tại nhưng chưa có bản ghi*.
2. **Thiếu khởi tạo `ProfileModules` khi đăng ký (`registerOwner`):**
   - `registerOwner` (`authService.js`) tạo `Profile` mới nhưng chưa ghi `'service_booking'` vào `dbo.ProfileModules` trong cùng transaction đăng ký.
3. **Thiếu bảo vệ chuyển đổi `BusinessType` (`BusinessType` Transition Guard):**
   - `updateMyProfile` và `updateMyBusinessModules` trước đây cho phép chuyển từ `spa_salon` sang `restaurant`/`cafe` ngay cả khi cửa hàng đã có `Services` hoặc `Bookings`, dễ làm mất khả năng truy cập dữ liệu nghiệp vụ cũ trên Sidebar.
4. **Lỗi `ReferenceError: btCheck is not defined` phát hiện khi hardening:**
   - Khi cập nhật `updateMyProfile`, một nhánh guard dư từ `createProfile` bị lọt vào `updateMyProfile`, được phát hiện ngay qua test case 10 (Un-migrated DB) và đã loại bỏ triệt để.

---

## 2. File đã chỉnh sửa

- `backend/src/middlewares/errorHandler.js`: bổ sung `"BUSINESS_TYPE_TRANSITION_BLOCKED"` vào `SAFE_APP_CODES`.
- `backend/src/services/profileService.js`:
  - Thay `fetchProfileModuleRows` kiểu bắt lỗi `208` bằng kiểm tra metadata SQL Server tường minh `getMultiBusinessSchemaCapabilities(runner)` (`COL_LENGTH(N'dbo.Profiles', N'BusinessType')` và `OBJECT_ID(N'dbo.ProfileModules', N'U')`).
  - Phân biệt rõ 3 trạng thái:
    1. Migration chưa chạy (`hasBusinessType = false` hoặc `hasProfileModules = false`): login, `/auth/me`, `/profiles/me`, và `PUT /profiles/me` (legacy `spa_salon`) hoạt động bình thường với mặc định `spa_salon` + `["service_booking"]`; thao tác đổi sang `restaurant`/`cafe` hoặc gọi `PATCH /profiles/me/modules` bị từ chối rõ ràng với `503 SERVICE_UNAVAILABLE`.
    2. `ProfileModules` tồn tại nhưng chưa có dòng cho `ProfileId`: `resolveEffectiveModules` trả default modules của `BusinessType` hiện tại.
    3. `ProfileModules` tồn tại và có dòng: lọc đúng các module `IsEnabled = 1` thuộc `supportedModules`.
  - Bổ sung `checkBusinessTypeTransitionAllowed(runner, profileId, currentBusinessType, nextBusinessType)`: chặn chuyển đổi ngành (HTTP `409 BUSINESS_TYPE_TRANSITION_BLOCKED`) nếu Profile đã có dữ liệu nghiệp vụ không tương thích (`Services`, `Bookings`, và sẵn sàng kiểm tra `MenuCategories`/`MenuItems`/`RestaurantTables`/`TableReservations` khi các bảng đó tồn tại), tuyệt đối không tự động xóa dữ liệu.
- `backend/src/services/authService.js`:
  - `findProfileByAccountId` sử dụng `getMultiBusinessSchemaCapabilities` để chỉ select `BusinessType` khi cột đã tồn tại.
  - `registerOwner` khởi tạo `["service_booking"]` trong `dbo.ProfileModules` (khi `schema.hasProfileModules === true`) ngay trong transaction đăng ký.
- `backend/test-phase18-group1-multi-business.mjs`: bổ sung test cases 8, 9, 10 cho transition guard (`409`), sync `/auth/me`, và un-migrated DB (`503` cho switch ngành, `200` cho legacy flow).

---

## 3. Các quyết định kỹ thuật

1. **Không nuốt lỗi SQL:** Loại bỏ `try/catch` bắt mã lỗi bảng/cột trong `fetchProfileModuleRows`; dùng truy vấn metadata `COL_LENGTH` + `OBJECT_ID` trước để mọi lỗi SQL thật (kết nối, deadlock, permission) luôn nổi lên minh bạch.
2. **Bảo toàn dữ liệu khi chuyển `BusinessType`:** Trả `409 BUSINESS_TYPE_TRANSITION_BLOCKED` thay vì xóa ngầm `Services`/`Bookings` hay `MenuItems`/`TableReservations`.
3. **Kiểm tra Migration (`database/scripts/phase-18-group1-multi-business-foundation.sql`):**
   - Đã kiểm tra toàn bộ 182 dòng: idempotent (`COL_LENGTH`, `OBJECT_ID`, `NOT EXISTS`), không reset/DROP/DELETE, không sửa `Services`/`Availabilities`/`Bookings`, backfill không tạo trùng lặp, có post-check trong transaction cho `BusinessType`, `CK_Profiles_BusinessType`, `ProfileModules`, `FK_ProfileModules_Profiles`, `UQ_ProfileModules_Profile_Module`, `CK_ProfileModules_ModuleKey`, `IX_ProfileModules_ProfileId`.

---

## 4. Test Cases & Kết quả thực tế (Mock DB + SSR)

- `node backend/test-phase18-group1-multi-business.mjs`: **7/7 test groups PASS** (`exit=0`, Mock DB + HTTP server; **chưa phải SQL Server thật**):
  - `1 & 8`: Legacy Profile không có dòng `ProfileModules` mặc định `spa_salon` + `["service_booking"]` trên `/api/profiles/me` và `/api/auth/me`.
  - `2`: Tạo Profile `restaurant` khởi tạo đúng `["menu_catalog", "table_reservation"]`.
  - `3`: Cập nhật Profile sang `cafe` và cấu hình `enabledModules` qua `PUT /profiles/me` và `PATCH /profiles/me/modules`.
  - `4-6`: Từ chối `businessType` sai (`400`), `moduleKey` sai (`400`), và module không tương thích ngành (`400`).
  - `7`: Owner isolation (bỏ qua `profileId`/`id` từ client) và chặn role `admin` (`403`).
  - `8-9`: Chặn `BusinessType` transition khi đã có `Services`/`Bookings` (`409 BUSINESS_TYPE_TRANSITION_BLOCKED`, giữ nguyên dữ liệu); cho phép chuyển khi cửa hàng sạch dữ liệu và `/api/auth/me` đồng bộ ngay.
  - `10`: Database chưa chạy migration (`hasBusinessType = false`, `hasProfileModules = false`): `/api/auth/me`, `/api/profiles/me`, `PUT /api/profiles/me` legacy thành công (`200`); `PATCH /api/profiles/me/modules` từ chối an toàn `503 SERVICE_UNAVAILABLE`.
- `node frontend/src/features/website/__tests__/phase18-group1-multi-business.test.mjs`: **3/3 PASS** (`exit=0`).
- **Quality Checks:**
  - Backend syntax (`node --check` 6 files): **PASS** (`exit=0`).
  - Frontend ESLint (`oxlint`): **0 warnings, 0 errors**.
  - Frontend Production Build (`vite build`): **PASS** (`193 modules`, `exit=0`).
  - `git diff --check`: **PASS** (`exit=0`).

---

## 5. Regression Phase 11–17

- **Phase 11–15 (`15` files):** `15/15` **PASS** (`exit=0`).
- **Phase 16 (`7` files):** `6/7` **PASS** (`exit=0`); `test-phase16-group2-apis.mjs` **BLOCKED BY ENVIRONMENT** (`exit=1`, `localhost:1433` `ETIMEDOUT` trong sandbox).
- **Phase 17 (`7` files):** `7/7` **PASS** (`exit=0`).

---

## 6. Vấn đề còn tồn tại

- Chưa kiểm chứng end-to-end trên SQL Server 2022 Express thật (bao gồm migration execution và real-DB auth/profile/transition queries).
- Chưa chạy Browser Runtime QA trên Chrome cho giao diện Onboarding, Profile Management (hiển thị lỗi `409` / `503`) và Sidebar đa ngành.

---

## 7. Trạng thái Migration

- **Migration `database/scripts/phase-18-group1-multi-business-foundation.sql`: CHƯA CHẠY** lên SQL Server `BioBookingDB` (chỉ kiểm tra tĩnh theo đúng quy tắc Group 1.1).
