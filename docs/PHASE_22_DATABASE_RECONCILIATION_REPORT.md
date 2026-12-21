# PHASE 22 – DATABASE SCHEMA RECONCILIATION REPORT

- **SQL Server Instance:** `LAPTOP-TI04VS2I\SQLEXPRESS`
- **Database:** `BioBookingDB`
- **Inspection Date:** 2026-12-21
- **Execution Mode:** Read-only inspection only. No migrations were executed and no data was modified.

---

## 1. Schema hiện tại (Live `BioBookingDB`)

Hiện có **10 bảng** thuộc schema `dbo`:

| Table | Est. Rows | Ghi chú |
|---|---:|---|
| `dbo.Accounts` | 2 | Đã có `SessionVersion` (Phase 10) |
| `dbo.Availabilities` | 7 | `PK`, `UQ_Availabilities_Profile_Day`, `FK_Availabilities_Profiles` |
| `dbo.Bookings` | 0 | `FK_Bookings_Profiles`, `FK_Bookings_Services` |
| `dbo.PasswordResetTokens` | 0 | `FK_PasswordResetTokens_Accounts`, `IX_PasswordResetTokens_TokenHash` |
| `dbo.Profiles` | 1 | 13 cột nền (`Id`, `AccountId`, `Slug`, `ShopName`, `Bio`, `AvatarUrl`, `Address`, `Phone`, `ZaloUrl`, `FacebookUrl`, `ThemeColor`, `IsPro`, `CreatedAt`); đã có non-unique `IX_Profiles_AccountId` và `UQ` trên `Slug` |
| `dbo.Services` | 1 | `FK_Services_Profiles`, `UQ_Services_Id_Profile` |
| `dbo.WebsiteSites` | 1 | `FK_WebsiteSites_Profiles`, `UQ_WebsiteSites_ProfileId` |
| `dbo.WebsitePages` | 1 | `FK_WebsitePages_WebsiteSites`, `UQ_WebsitePages_Site_Slug`, filtered unique indexes `UX_WebsitePages_Site_Bio`, `UX_WebsitePages_Site_Home` |
| `dbo.WebsitePageVersions` | 0 | `FK_WebsitePageVersions_WebsitePages`, `FK_WebsitePageVersions_PublishedBy` |
| `dbo.WebsiteAssets` | 0 | `FK_WebsiteAssets_WebsiteSites`, `UQ_WebsiteAssets_StorageKey` |

---

## 2. Schema mục tiêu (Phase 18 + Phase 20 + Phase 22.2)

1. **Phase 20.1 (Multi-Store):** `dbo.Profiles(AccountId)` không có UNIQUE constraint/index; có non-unique `IX_Profiles_AccountId`; giữ nguyên `UQ` trên `Slug` và `UQ_WebsiteSites_ProfileId`.
2. **Phase 18.1 (Multi-Business):** `dbo.Profiles.BusinessType` (`VARCHAR(30) NOT NULL DEFAULT 'spa_salon'`) + `dbo.ProfileModules` (`ProfileId`, `ModuleKey`, `IsEnabled`).
3. **Phase 18.2 (Menu):** `dbo.MenuCategories` + `dbo.MenuItems` (composite FK `(ProfileId, CategoryId)` và FK `AssetId -> dbo.WebsiteAssets`).
4. **Phase 18.3 (Restaurant Settings & Tables):** `dbo.RestaurantSettings` + `dbo.RestaurantTables`.
5. **Phase 18.4 (Table Reservations):** `UQ_RestaurantTables_Profile_Id` + `dbo.TableReservations` + `dbo.TableReservationTables`.
6. **Phase 22.2 (Bio Content & Gallery):**
   - `dbo.Profiles`: `CoverImageUrl NVARCHAR(500) NULL`, `PublicEmail NVARCHAR(255) NULL`, `InstagramUrl NVARCHAR(500) NULL`, `TikTokUrl NVARCHAR(500) NULL`, `WebsiteUrl NVARCHAR(500) NULL`.
   - `CK_Profiles_BusinessType`: `CHECK (BusinessType IN ('spa_salon', 'restaurant', 'cafe', 'personal_brand'))`.
   - `dbo.ProfileGalleryItems`: `Id`, `ProfileId`, `AssetId`, `ImageUrl`, `Caption NVARCHAR(300) NULL`, `DisplayOrder`, `IsActive`, `CreatedAt` (+ `Title`, `Description`, `Category`, `IsFeatured`, `UpdatedAt` hiện có trong script gốc) + `IX_ProfileGalleryItems_ProfileId_Order`.

---

## 3. Tình trạng Migration trong `database/scripts/`

| Script | Trạng thái trên `BioBookingDB` | Ghi chú |
|---|---|---|
| `phase-10-add-accounts-session-version.sql` | **Đã áp dụng** | `Accounts.SessionVersion` & `CK_Accounts_SessionVersion_Positive` đã tồn tại |
| `phase-12-create-website-builder-tables.sql` | **Đã áp dụng** | `WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets` đã tồn tại |
| `phase-20-group1-multi-store-foundation.sql` | **Đã áp dụng** | `IX_Profiles_AccountId` (non-unique) đã tồn tại; không còn UNIQUE trên `Profiles(AccountId)` |
| `phase-18-group1-multi-business-foundation.sql` | **Chưa áp dụng** | Thiếu `Profiles.BusinessType` và `dbo.ProfileModules` |
| `phase-18-group2-menu-management.sql` | **Chưa áp dụng** | Thiếu `dbo.MenuCategories`, `dbo.MenuItems` (phụ thuộc Phase 18.1) |
| `phase-18-group3-restaurant-settings-tables.sql` | **Chưa áp dụng** | Thiếu `dbo.RestaurantSettings`, `dbo.RestaurantTables` (phụ thuộc Phase 18.1) |
| `phase-18-group4-table-reservations.sql` | **Chưa áp dụng** | Thiếu `dbo.TableReservations`, `dbo.TableReservationTables` (phụ thuộc Phase 18.1 & 18.3) |
| `phase-22-group2-bio-content-foundation.sql` | **Chưa áp dụng** | Thiếu 5 cột `Profiles` mới và `dbo.ProfileGalleryItems` |
| `phase-22-reconcile-bio-foundation.sql` | **Mới tạo (Chưa chạy)** | Script đối soát idempotent bổ sung `Caption` cho `ProfileGalleryItems` & đồng bộ `CK_Profiles_BusinessType` |

---

## 4. Danh sách Schema Differences & Conflict phát hiện

1. **Chưa chạy Phase 18.1–18.4 & Phase 22.2 trên `BioBookingDB`:** Tất cả bảng/cột thuộc Phase 18 và Phase 22.2 chưa tồn tại trên DB thực tế.
2. **CRITICAL MISMATCH trong `phase-22-group2-bio-content-foundation.sql` vs Backend (`galleryService.js` / `publicService.js`):**
   - `phase-22-group2-bio-content-foundation.sql` tạo `dbo.ProfileGalleryItems` với `Title`, `Description`, `Category`, `IsFeatured`, `UpdatedAt` nhưng **thiếu cột `Caption NVARCHAR(300) NULL`**.
   - Trong khi đó, `backend/src/services/galleryService.js` và `backend/src/services/publicService.js` truy vấn trực tiếp cột `Caption`.
   - **Giải pháp an toàn (không sửa source code nghiệp vụ, không xóa cột):** Chạy thêm [phase-22-reconcile-bio-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-reconcile-bio-foundation.sql) ngay sau `phase-22-group2-bio-content-foundation.sql` để bổ sung `Caption NVARCHAR(300) NULL` một cách idempotent.
3. **Thứ tự ràng buộc `CK_Profiles_BusinessType`:**
   - `phase-18-group1-multi-business-foundation.sql` tạo `CK_Profiles_BusinessType` chỉ gồm `('spa_salon', 'restaurant', 'cafe')`.
   - `phase-22-group2-bio-content-foundation.sql` (và `phase-22-reconcile-bio-foundation.sql`) mở rộng constraint này thêm `'personal_brand'`. Vì vậy **Phase 18.1 bắt buộc chạy trước Phase 22.2**.

---

## 5. Migration Scripts cần chạy

1. [phase-18-group1-multi-business-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group1-multi-business-foundation.sql)
2. [phase-18-group2-menu-management.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group2-menu-management.sql)
3. [phase-18-group3-restaurant-settings-tables.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group3-restaurant-settings-tables.sql)
4. [phase-18-group4-table-reservations.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group4-table-reservations.sql)
5. [phase-22-group2-bio-content-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-group2-bio-content-foundation.sql)
6. [phase-22-reconcile-bio-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-reconcile-bio-foundation.sql)
7. Kiểm tra trước/sau bằng [phase-22-preflight-and-postcheck.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-preflight-and-postcheck.sql)

*(Lưu ý: `phase-20-group1-multi-store-foundation.sql` đã có hiệu lực trên DB, có thể bỏ qua hoặc chạy lại vì idempotent. Tuyệt đối KHÔNG chạy `phase-9a2-reset-development-data.sql`.)*

---

## 6. Rủi ro & Cách bảo vệ dữ liệu

- **Dữ liệu hiện có:** Tất cả migration trên đều dùng cơ chế **additive-only** (`ALTER TABLE ... ADD`, `CREATE TABLE` với `IF OBJECT_ID(...) IS NULL`), `ON DELETE NO ACTION` trên mọi FK, và transaction `XACT_ABORT ON` kèm post-check số lượng dòng `dbo.Profiles`. Không có lệnh `DROP TABLE`, `TRUNCATE`, hoặc `DELETE`.
- **An toàn Rollback:**
  - `phase-22-group2-bio-content-foundation.rollback.sql` đã có guard `IF EXISTS (SELECT TOP 1 1 FROM dbo.ProfileGalleryItems) THROW 58312` — **tự động hủy rollback nếu bảng Gallery đã phát sinh dữ liệu**, tránh mất dữ liệu người dùng.
  - Khuyến nghị sao lưu (`BACKUP DATABASE BioBookingDB`) trước khi chạy chuỗi migration trên môi trường có dữ liệu thật.

---

## 7. Thứ tự thực thi khuyến nghị

```text
0. BACKUP BioBookingDB + Chạy phase-22-preflight-and-postcheck.sql (xác nhận trạng thái trước)
1. phase-18-group1-multi-business-foundation.sql
2. phase-18-group2-menu-management.sql
3. phase-18-group3-restaurant-settings-tables.sql
4. phase-18-group4-table-reservations.sql
5. phase-22-group2-bio-content-foundation.sql
6. phase-22-reconcile-bio-foundation.sql
7. Chạy lại phase-22-preflight-and-postcheck.sql (xác nhận toàn bộ flag = 1)
```

---

## 8. Các bước xác nhận sau migration

1. Chạy `database/scripts/phase-22-preflight-and-postcheck.sql` và xác nhận tất cả 6 cờ (`Phase20_1_MultiStoreIndexReady`, `Phase18_1_MultiBusinessReady`, `Phase18_2_MenuReady`, `Phase18_3_RestaurantReady`, `Phase18_4_ReservationsReady`, `Phase22_2_BioAndGalleryReady`) đều bằng `1`.
2. Xác nhận `CK_Profiles_BusinessType` chứa `'personal_brand'` và `is_disabled = 0`, `is_not_trusted = 0`.
3. Xác nhận số dòng `Accounts` (`2`), `Profiles` (`1`), `Services` (`1`), `Availabilities` (`7`), `WebsiteSites` (`1`), `WebsitePages` (`1`) không bị mất hoặc sai lệch.
4. Chạy các test SQL live hiện có (`node backend/test-phase20-group1-multi-store.mjs`, `node backend/test-phase20-group2-profile-apis.mjs`, `node backend/test-phase20-group3-service-propagation.mjs`, `node backend/test-phase21-group2-public-api.mjs`).
