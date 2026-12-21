# PHASE 22 – FINAL SQL MIGRATION SAFETY REVIEW (PHASE 18 + PHASE 20 + PHASE 22)

- **Project:** LongBio / BioBooking
- **Target Database:** `LAPTOP-TI04VS2I\SQLEXPRESS` / `BioBookingDB` (SQL Server 2022 Express)
- **Review Date:** 2026-12-21
- **Mode:** Static Read-Only Safety Review. No SQL scripts were executed and no database objects or rows were modified.

---

## 1. Kết quả review từng script

| Script | Độ an toàn | Idempotency | Transaction & Error Handling | Kết luận |
|---|---|---|---|---|
| [phase-20-group1-multi-store-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-20-group1-multi-store-foundation.sql) | An toàn (không `DELETE`/`TRUNCATE`/sửa row; chỉ drop UQ/index đơn cột trên `Profiles(AccountId)` và tạo `IX_Profiles_AccountId`) | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `XACT_STATE()`, post-check đếm dòng `Profiles`, kiểm tra FK & `UQ(Slug)` | **Đã áp dụng trên `BioBookingDB`** (chạy lại vẫn an toàn) |
| [phase-18-group1-multi-business-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group1-multi-business-foundation.sql) | An toàn (additive `BusinessType` `DEFAULT 'spa_salon'`, tạo `ProfileModules`, backfill `service_booking` bằng `INSERT ... WHERE NOT EXISTS`) | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `@@TRANCOUNT`, post-check trust của `CK` & `FK` | **Sẵn sàng thực thi (#1)** |
| [phase-18-group2-menu-management.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group2-menu-management.sql) | An toàn (additive `MenuCategories`, `MenuItems`, `ON DELETE NO ACTION`) | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `@@TRANCOUNT`, post-check FKs & CHECKs | **Sẵn sàng thực thi (#2)** |
| [phase-18-group3-restaurant-settings-tables.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group3-restaurant-settings-tables.sql) | An toàn (additive `RestaurantSettings`, `RestaurantTables`) | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `@@TRANCOUNT`, post-check FKs & CHECKs | **Sẵn sàng thực thi (#3)** |
| [phase-18-group4-table-reservations.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group4-table-reservations.sql) | An toàn (bổ sung `UQ_RestaurantTables_Profile_Id`, tạo `TableReservations`, `TableReservationTables`) | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `@@TRANCOUNT`, post-check composite FKs | **Sẵn sàng thực thi (#4)** |
| [phase-22-group2-bio-content-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-group2-bio-content-foundation.sql) | An toàn dữ liệu (additive 5 cột `Profiles`, mở rộng `CK_Profiles_BusinessType`, tạo `ProfileGalleryItems`), **nhưng thiếu cột `Caption`** | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `XACT_STATE()`, post-check đếm dòng `Profiles` | **Sẵn sàng thực thi (#5), BẮT BUỘC đi kèm #6** |
| [phase-22-reconcile-bio-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-reconcile-bio-foundation.sql) | An toàn (additive bổ sung `Caption NVARCHAR(300) NULL` cho `ProfileGalleryItems`, kiểm tra 5 cột `Profiles` và `CK_Profiles_BusinessType`) | Đạt | `XACT_ABORT ON`, `TRY/CATCH`, `XACT_STATE()`, post-check đếm dòng `Profiles` & `ProfileGalleryItems` | **Sẵn sàng thực thi (#6)** |
| [phase-22-preflight-and-postcheck.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-22-preflight-and-postcheck.sql) | Read-only (`SELECT` thuần túy) | N/A | N/A | **Chạy trước & sau khi migrate** |

---

## 2. Dependency và Execution Order

1. `phase-18-group1-multi-business-foundation.sql` (yêu cầu `dbo.Profiles` — đã có).
2. `phase-18-group2-menu-management.sql` (yêu cầu `Profiles.BusinessType`, `dbo.ProfileModules`, `dbo.WebsiteAssets`).
3. `phase-18-group3-restaurant-settings-tables.sql` (yêu cầu `Profiles.BusinessType`, `dbo.ProfileModules`).
4. `phase-18-group4-table-reservations.sql` (yêu cầu `dbo.RestaurantSettings`, `dbo.RestaurantTables`, `ProfileModules`).
5. `phase-22-group2-bio-content-foundation.sql` (phải chạy **sau** Phase 18.1 để `CK_Profiles_BusinessType` được mở rộng đúng từ 3 giá trị lên 4 giá trị gồm `'personal_brand'`).
6. `phase-22-reconcile-bio-foundation.sql` (phải chạy **sau** `phase-22-group2-bio-content-foundation.sql` để đảm bảo `dbo.ProfileGalleryItems.Caption` tồn tại).

---

## 3. Schema Compatibility với Application Code

- **Profile (`profileService.js`, `profileController.js`):**
  - 5 cột mới (`CoverImageUrl`, `PublicEmail`, `InstagramUrl`, `TikTokUrl`, `WebsiteUrl`) khớp 100% kiểu dữ liệu (`NVARCHAR(500)` / `NVARCHAR(255)`, `NULL`).
  - `BusinessType` hỗ trợ đúng 4 giá trị trong `businessModules.js`: `'spa_salon'`, `'restaurant'`, `'cafe'`, `'personal_brand'`.
- **ProfileModules (`businessModules.js`, `profileService.js`):**
  - `ModuleKey` hỗ trợ đúng 3 giá trị: `'service_booking'`, `'menu_catalog'`, `'table_reservation'`.
- **Gallery (`galleryService.js`, `publicService.js`):**
  - Truy vấn/ghi các cột: `Id`, `ProfileId`, `AssetId`, `ImageUrl`, `Caption`, `DisplayOrder`, `IsActive`, `CreatedAt`.
  - Sau khi chạy `phase-22-group2-bio-content-foundation.sql` + `phase-22-reconcile-bio-foundation.sql`, cột `Caption NVARCHAR(300) NULL` được tạo đầy đủ, khớp 100% với code.
- **Menu, Restaurant Settings, Tables, Table Reservations & Multi-Store (`X-Profile-Id`):**
  - Khớp schema và composite FK theo `ProfileId`; không ảnh hưởng `Accounts`, `Services`, `Bookings`, `Availabilities`, `WebsiteSites`, `WebsitePages`, `WebsiteAssets`.

---

## 4. Data-Loss Risk

- **Mức độ rủi ro mất dữ liệu hiện tại:** **Rất thấp / Không mất dữ liệu.**
  - Không có script nào chứa `TRUNCATE`, `DELETE`, `DROP TABLE`, hoặc `ALTER COLUMN` thu hẹp độ dài/đổi kiểu.
  - Mọi `FOREIGN KEY` đều dùng `ON DELETE NO ACTION`.
  - Toàn bộ migration bọc trong `BEGIN TRANSACTION` với `SET XACT_ABORT ON`: lỗi ở bất kỳ bước nào sẽ rollback toàn bộ, không xảy ra trạng thái nửa vời.
  - `Accounts` (2), `Profiles` (1), `Services` (1), `Availabilities` (7), `WebsiteSites` (1), `WebsitePages` (1) được giữ nguyên vẹn; `Profiles.Slug` và `AccountId` không bị thay đổi.

---

## 5. Idempotency

- Tất cả các script đều kiểm tra `COL_LENGTH(...)`, `OBJECT_ID(...)`, `sys.indexes`, `sys.check_constraints`, `sys.key_constraints`, và `NOT EXISTS` trước khi tạo/chèn dữ liệu. Chạy lại liên tiếp không phát sinh duplicate index, duplicate constraint hay duplicate rows.

---

## 6. Rollback Safety

1. **`phase-20-group1-multi-store-foundation.rollback.sql`:**
   - **An toàn:** Tự động hủy (`THROW 58213`) nếu có bất kỳ `AccountId` nào đang sở hữu nhiều hơn 1 `Profile`.
2. **`phase-22-group2-bio-content-foundation.rollback.sql`:**
   - **Cảnh báo:** Script có chặn rollback nếu `dbo.ProfileGalleryItems` có dữ liệu (`THROW 58312`), **nhưng chưa chặn nếu 5 cột mới trên `dbo.Profiles` (`CoverImageUrl`, `PublicEmail`, `InstagramUrl`, `TikTokUrl`, `WebsiteUrl`) đã có dữ liệu**. Không nên chạy rollback script này sau khi Owner đã nhập dữ liệu Bio mới (trừ khi đã backup hoặc kiểm tra các cột đó đều `NULL`).
3. **Phase 18 (Groups 1–4):**
   - Không có rollback tự động. Sau khi đã có dữ liệu Menu / Bàn / Đặt bàn, việc rollback bằng `DROP TABLE` sẽ làm mất dữ liệu kinh doanh — chỉ khôi phục bằng bản `BACKUP` nếu cần quay lại trạng thái trước migration.

---

## 7. Các lỗi / điểm cần lưu ý trước khi chạy

1. **Lỗi thiếu cột `Caption` trong `phase-22-group2-bio-content-foundation.sql`:** Đã được xử lý an toàn bằng script đối soát `phase-22-reconcile-bio-foundation.sql` (chạy ngay sau script gốc mà không sửa lịch sử script cũ).
2. **Rollback Phase 22.2:** Chỉ dùng khi môi trường chưa phát sinh dữ liệu ở 5 cột mới của `dbo.Profiles`; khuyến nghị luôn tạo `BACKUP DATABASE BioBookingDB` trước khi chạy.

---

## 8. Kết luận

Toàn bộ bộ script sau **ĐỦ ĐIỀU KIỆN THỰC THI** trên SQL Server 2022 Express (`BioBookingDB`) theo đúng thứ tự:
1. `database/scripts/phase-22-preflight-and-postcheck.sql` (Preflight)
2. `database/scripts/phase-18-group1-multi-business-foundation.sql`
3. `database/scripts/phase-18-group2-menu-management.sql`
4. `database/scripts/phase-18-group3-restaurant-settings-tables.sql`
5. `database/scripts/phase-18-group4-table-reservations.sql`
6. `database/scripts/phase-22-group2-bio-content-foundation.sql`
7. `database/scripts/phase-22-reconcile-bio-foundation.sql`
8. `database/scripts/phase-22-preflight-and-postcheck.sql` (Post-check)
