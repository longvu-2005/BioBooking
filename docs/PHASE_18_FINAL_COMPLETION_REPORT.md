# PHASE 18 – MULTI-BUSINESS EXPANSION: FINAL COMPLETION REPORT

## A. Phase 18 Summary

Phase 18 mở rộng LongBio từ nền tảng Spa/Salon thành nền tảng **Multi-Business SaaS** hỗ trợ đồng thời 3 loại hình kinh doanh (`spa_salon`, `restaurant`, `cafe`), hoàn thành qua các Group:

- **Group 1 & 1.1 – Multi-Business Core Foundation & Hardening**: Registry `BusinessType` (`spa_salon`, `restaurant`, `cafe`), `ProfileModules` (`service_booking`, `menu_catalog`, `table_reservation`), backward-compatibility cho DB chưa chạy migration, Onboarding & Profile Management, `ModuleProtectedRoute` và Sidebar động.
- **Group 2 – Menu Management**: CRUD `MenuCategories` và `MenuItems` tách biệt khỏi `Services`, kiểm tra ownership `WebsiteAssets` (`AssetId`), trạng thái `available` / `sold_out` / `hidden`, Public Menu API (`GET /api/public/:slug/menu`, ẩn item `hidden`, giữ `sold_out`), và giao diện quản lý thực đơn.
- **Group 3 – Restaurant Settings & Table Management**: Cấu hình `RestaurantSettings` (`ApprovalMode`: `AUTO_APPROVE` / `MANUAL_APPROVAL`, `DefaultDiningMinutes`, `AllowTableCombine`, `MaxPartySize`), CRUD `RestaurantTables` (`active`, `maintenance`, `inactive`, `AllowCombine`, `Capacity`, `AreaName`, `SortOrder`), bảo vệ `deleteTable` trong transaction.
- **Group 4 – Table Reservation Engine**: `tableAllocationEngine.js` (single-table best-fit, area preference, combinable tables, `hasTimeOverlap` hỗ trợ đặt liền kề), `tableReservationService.js` (`SERIALIZABLE` + fixed lock order `Profiles -> RestaurantSettings -> RestaurantTables -> TableReservations`, `Asia/Ho_Chi_Minh`, `Availabilities` check), 5 owner actions (`confirm`, `reject`, `cancel`, `complete`, `no_show`), 2 public endpoints (có rate limiting `429 RATE_LIMITED`), và tích hợp `MenuCatalog` + `TableReservation` vào Website Builder (chặn `spa_salon`).
- **Group 5.1 – Backend Schedule, Pagination & Notification Integration**: `GET /api/restaurant/reservations/schedule` (tối đa 31 ngày, phân biệt `confirmed` giữ bàn vs `pending` chờ duyệt), phân trang `GET /api/restaurant/reservations` (`page`, `limit`, `pagination`, `counts`), và mở rộng `notificationService.js` hỗ trợ `TableReservations` (có schema capability check).
- **Group 5.2 – Owner Reservation UX & Calendar / Table Timeline**: Nâng cấp `RestaurantReservationManagementPage.jsx` với 3 tab (`Danh sách`, `Lịch đặt bàn` Ngày/Tuần/Tháng, `Tình trạng bàn` timeline theo bàn), `ReservationDetailModal.jsx` hỗ trợ `OwnerNote` và state transitions, debounce search, quick filters, phân trang và responsive Desktop/Tablet/Mobile.
- **Group 5.3 – Notification UI & Public Reservation Widget UX**: Nâng cấp `Header.jsx` lọc thông báo theo `enabledModules`, deep-link `/dashboard/reservations?reservationId=<id>`, và hoàn thiện `PublicTableReservationWidget.jsx` (hiển thị giờ mở cửa, ngày nghỉ, `ApprovalMode`, lọc khung giờ theo `availabilities` + `defaultDiningMinutes`, chặn ngày nghỉ/quá khứ, chống double-submit).
- **Group 5.4 – Final Regression & Documentation**: Kiểm tra chéo kiến trúc, rà soát toàn bộ 4 SQL migration scripts, chạy full regression Phase 12–18.5.3, kiểm tra chất lượng code và lập báo cáo tổng kết.

---

## B. Architecture Summary

- **Shared Core**: `Accounts`, `Profiles` (`BusinessType`), `ProfileModules`, `Availabilities`, `WebsiteSites`/`WebsitePages`/`WebsitePageVersions`/`WebsiteAssets`, JWT Authentication (`authenticate`), `Header` notification shell, `ModuleProtectedRoute`.
- **Spa/Salon Module (`spa_salon`)**: Sử dụng `service_booking` (`Services`, `Bookings`, `BookingsPage.jsx`, `PublicBookingWidget`, Booking Engine Phase 11 giữ nguyên không thay đổi). Bị chặn sử dụng `MenuCatalog` và `TableReservation` trong Website Builder.
- **Restaurant & Café Modules (`restaurant`, `cafe`)**: Sử dụng `menu_catalog` + `table_reservation`; ẩn toàn bộ `Services`/`Bookings` của Spa/Salon trên Sidebar và Routes.
- **Menu Catalog**: Tách biệt hoàn toàn khỏi `Services`, liên kết `MenuCategories` và `WebsiteAssets` bằng `ProfileId`.
- **Table Reservation**: Tách biệt hoàn toàn khỏi `Bookings`, sử dụng `TableReservations` + `TableReservationTables` + `RestaurantSettings` + `RestaurantTables`.
- **Website Builder Integration**: `MenuCatalog` và `TableReservation` đăng ký trong cả Backend `componentRegistry.js` và Frontend `componentDefinitions.js`, render qua `ComponentRenderer.jsx` (dùng chung cho cả Preview và Public `PublishedJson`).

---

## C. Database Summary

### Trạng thái Migration Scripts Phase 18
| Script | Trạng thái tạo | Đã chạy lên `BioBookingDB` | Đã xác minh trên SQL Server |
|---|---|---|---|
| `database/scripts/phase-18-group1-multi-business-foundation.sql` | Đã tạo | Chưa chạy trong phiên này | Chưa |
| `database/scripts/phase-18-group2-menu-management.sql` | Đã tạo | Chưa chạy trong phiên này | Chưa |
| `database/scripts/phase-18-group3-restaurant-settings-tables.sql` | Đã tạo | Chưa chạy trong phiên này | Chưa |
| `database/scripts/phase-18-group4-table-reservations.sql` | Đã tạo | Chưa chạy trong phiên này | Chưa |

### Thứ tự chạy & Quan hệ kiểm tra (SQL Server 2022 Express)
1. **Group 1**: `Profiles.BusinessType` (`DEFAULT 'spa_salon'`, `CK_Profiles_BusinessType`), `ProfileModules` (`FK_ProfileModules_Profiles`, `UQ_ProfileModules_Profile_Module`, `CK_ProfileModules_ModuleKey`, backfill `service_booking` qua `sp_executesql`).
2. **Group 2**: `MenuCategories` (`FK_MenuCategories_Profiles`, `UQ_MenuCategories_Profile_Id`), `MenuItems` (`FK_MenuItems_Profiles`, composite `FK_MenuItems_Category_SameProfile`, `FK_MenuItems_WebsiteAssets`, `CK_MenuItems_Price`, `CK_MenuItems_AvailabilityStatus`), filtered index `IX_MenuItems_AssetId`.
3. **Group 3**: `RestaurantSettings` (`PK/FK -> Profiles`), `RestaurantTables` (`FK_RestaurantTables_Profiles`, `UQ_RestaurantTables_Profile_Code`, `CK_RestaurantTables_Capacity`, `CK_RestaurantTables_Status`).
4. **Group 4**: `UQ_RestaurantTables_Profile_Id`, `TableReservations` (`FK_TableReservations_Profiles`, `UQ_TableReservations_Profile_Id`, `CK_TableReservations_TimeRange`, `CK_TableReservations_Status`, `IX_TableReservations_Profile_Date_Status`), `TableReservationTables` (composite FKs `FK_TableReservationTables_Reservation_SameProfile` & `FK_TableReservationTables_Table_SameProfile`).

Tất cả 4 script đều dùng `SET XACT_ABORT ON`, `BEGIN TRY / BEGIN TRANSACTION ... COMMIT TRANSACTION`, kiểm tra tồn tại trước khi tạo (idempotent), `ON DELETE NO ACTION`, và in-transaction post-checks trước `COMMIT`.

---

## D. Testing Summary

| Nhóm / Test Suite | Số lượng | PASS | FAIL | BLOCKED | Chưa thực hiện | Ghi chú môi trường |
|---|---|---|---|---|---|---|
| Phase 12–17.2 Scratch Regression (`test-group5-frontend.mjs` .. `test-phase17-group2-draft-save.mjs`, gồm `test-phase14-group6-audit.mjs`) | 20 suites | 20 | 0 | 0 | 0 | Mock DB / SSR / Unit |
| Phase 16 Live SQL API (`test-phase16-group2-apis.mjs`) | 1 suite | 0 | 0 | 1 | 0 | `ETIMEDOUT` `localhost:1433` trong sandbox |
| Phase 17.3–17.7 Repo Regression (`test-phase17-group3..7`, `phase17-group6..7`) | 6 suites | 6 | 0 | 0 | 0 | Mock DB / SSR |
| Phase 18 Backend (`test-phase18-group1`, `group2`, `group3`, `group4`, `group5-1`) | 5 suites | 5 | 0 | 0 | 0 | Mock DB layer |
| Phase 18 Frontend (`phase18-group1`, `group2`, `group3`, `group4`, `group5-2`, `group5-3`) | 6 suites | 6 | 0 | 0 | 0 | Vite SSR / Component tests |
| Backend Syntax (`node --check` toàn bộ `backend/src/**/*.js`) | All files | PASS | 0 | 0 | 0 | `BACKEND_SYNTAX_OK` |
| Frontend Lint (`oxlint`, 120 files) | 120 files | 0 warnings / 0 errors | 0 | 0 | 0 | PASS |
| Frontend Build (`vite build`, 214 modules) | 214 modules | PASS | 0 | 0 | 0 | Built in 910ms |
| `git diff --check` | Working tree | PASS | 0 | 0 | 0 | Exit 0 |
| Live SQL Server Integration (Phase 18 trên `BioBookingDB`) | — | 0 | 0 | 0 | Toàn bộ | Migration Phase 18 chưa chạy lên DB thật |
| Browser Runtime QA (Phase 18 Desktop/Tablet/Mobile) | — | 0 | 0 | 0 | Toàn bộ | Dời sang đợt kiểm thử tổng thể trên trình duyệt thật |

---

## E. Known Limitations

1. **Chưa chạy SQL Integration Test trên `BioBookingDB` thật**: Toàn bộ test backend Phase 18 mới chạy trên Mock DB layer; cần chạy 4 script migration Group 1–4 lên `BioBookingDB` và kiểm thử lại end-to-end với SQL Server 2022 Express.
2. **Chưa chạy Browser Runtime QA**: Các luồng tương tác DOM thực tế (Onboarding/Profile switch, Menu CRUD, Restaurant Settings & Tables, Owner List/Calendar/Timeline, Deep link từ Header Notification, Public Menu & Public Table Reservation Widget trên Bio/Landing Page) chưa được kiểm thử trên Chrome thật.
3. **Notification là Dynamic Aggregate**: `notificationService.js` tổng hợp động `TOP 15` từ `Bookings` / `TableReservations` hiện tại, không phải bảng lịch sử sự kiện bất biến (`immutable event history`); một reservation đổi trạng thái chỉ giữ bản ghi trạng thái mới nhất.
4. **Rate Limiter In-Memory**: `publicReservationRateLimit` trong `publicRoutes.js` dùng `Map` trong memory process, chưa hỗ trợ chia sẻ qua nhiều instance nếu scale ngang.

---

## F. Technical Debt

### High
- Chưa thực thi và xác minh 4 migration Phase 18 trên SQL Server 2022 Express (`BioBookingDB`) kèm concurrency test thật cho `SERIALIZABLE` table allocation.
- Chưa chạy Browser Runtime QA toàn hệ thống (Phase 11–18).

### Medium
- Thiếu bảng `OwnerNotifications` riêng nếu cần lưu audit log tách biệt cho từng lần đổi trạng thái của cùng một đơn đặt bàn.
- Chưa có gửi Email/SMS thông báo tự động cho khách hàng khi đơn đặt bàn chuyển sang `confirmed` hoặc `rejected`.
- Bundle frontend chính (`index-*.js`, ~719.6 kB) vượt ngưỡng cảnh báo 500 kB của Vite, có thể tách chunk (`lazy` route imports) sau.

### Low
- `ReservationCalendarView` / `ReservationTableTimeline` hiện hiển thị `pending` và `confirmed` từ `schedule` API; các trạng thái `completed`/`no_show`/`cancelled`/`rejected` xem ở tab `Danh sách`.

---

## G. Recommended Next Steps

1. **Chạy Migration Phase 18 (Group 1 → 2 → 3 → 4)** theo đúng thứ tự lên `BioBookingDB` và kiểm tra kết quả post-check từng script.
2. **Chạy Integration Test với SQL Server thật** (bao gồm `AUTO_APPROVE` concurrency, `MANUAL_APPROVAL` confirm conflict `409`, và cross-profile isolation).
3. **Thực hiện Browser Runtime QA tổng thể** cho cả 3 loại hình (`spa_salon`, `restaurant`, `cafe`) trên Desktop/Tablet/Mobile, kiểm tra Website Builder + Public Page + Notification deep-link.
4. **Security Audit riêng** (nếu cần trước khi release production) và sau đó mới xem xét các phase tiếp theo (Phase 19 / Subscription).
