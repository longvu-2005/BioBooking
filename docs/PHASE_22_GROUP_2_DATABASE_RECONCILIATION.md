# PHASE 22.2 – GROUP 0: DATABASE ENVIRONMENT RECONCILIATION

**Ngày kiểm tra:** 2026-12-21  
**Trạng thái:** RECONCILED (Cùng 1 SQL Server instance & database; Phase 18 migrations chưa được thực thi trên DB local)

---

## 1. Xác minh Cấu hình Kết nối (`backend/.env` vs Live SQL Server)

- **Cấu hình `backend/.env` (đã ẩn secret):**
  - `DB_SERVER`: `localhost`
  - `DB_INSTANCE`: `SQLEXPRESS`
  - `DB_PORT`: `1433`
  - `DB_DATABASE`: `BioBookingDB`
- **Database thực tế Backend và Script Audit 22.1 kết nối:**
  - `@@SERVERNAME`: `LAPTOP-TI04VS2I\SQLEXPRESS`
  - `DB_NAME()`: `BioBookingDB`
- **Kết luận khớp môi trường:** Không có `ENVIRONMENT_MISMATCH` — Backend, script audit 22.1 và script đối chiếu Group 0 đều kết nối cùng một instance `LAPTOP-TI04VS2I\SQLEXPRESS` và database `BioBookingDB`.

---

## 2. Đối chiếu `sys.tables` và `database/scripts/*.sql`

### Bảng hiện có trong `BioBookingDB` (`sys.tables` — 10 bảng)
| Bảng | Số dòng xấp xỉ | Trạng thái |
|---|---|---|
| `Accounts` | 2 | **VERIFIED_PRESENT** |
| `Availabilities` | 7 | **VERIFIED_PRESENT** |
| `Bookings` | 0 | **VERIFIED_PRESENT** |
| `PasswordResetTokens` | 0 | **VERIFIED_PRESENT** |
| `Profiles` | 1 (`Id, AccountId, Slug, ShopName, Bio, AvatarUrl, Address, Phone, ZaloUrl, FacebookUrl, ThemeColor, IsPro, CreatedAt`) | **VERIFIED_PRESENT** |
| `Services` | 1 | **VERIFIED_PRESENT** |
| `WebsiteAssets` | 0 | **VERIFIED_PRESENT** |
| `WebsitePages` | 1 | **VERIFIED_PRESENT** |
| `WebsitePageVersions` | 0 | **VERIFIED_PRESENT** |
| `WebsiteSites` | 1 | **VERIFIED_PRESENT** |

### Đối chiếu Migration Scripts trong `database/scripts/`
| Script | Trạng thái trên `BioBookingDB` | Phân loại |
|---|---|---|
| `phase-10-add-accounts-session-version.sql` | `Accounts.SessionVersion` tồn tại | **VERIFIED_PRESENT** |
| `phase-12-create-website-builder-tables.sql` | `WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets` tồn tại | **VERIFIED_PRESENT** |
| `phase-20-group1-multi-store-foundation.sql` | `IX_Profiles_AccountId` tồn tại, `UQ(AccountId)` đã gỡ | **VERIFIED_PRESENT** |
| `phase-18-group1-multi-business-foundation.sql` | Thiếu `Profiles.BusinessType` và bảng `dbo.ProfileModules` | **VERIFIED_MISSING** |
| `phase-18-group2-menu-management.sql` | Thiếu `dbo.MenuCategories`, `dbo.MenuItems` | **VERIFIED_MISSING** |
| `phase-18-group3-restaurant-settings-tables.sql` | Thiếu `dbo.RestaurantSettings`, `dbo.RestaurantTables` | **VERIFIED_MISSING** |
| `phase-18-group4-table-reservations.sql` | Thiếu `dbo.TableReservations`, `dbo.TableReservationTables` | **VERIFIED_MISSING** |

### Giải thích mâu thuẫn với báo cáo Phase 18–21
- Repository không có bảng `__MigrationHistory`; các báo cáo Phase 18 ghi nhận "SQL migrations created and audited, pending execution on `BioBookingDB`", và các test Phase 18–21 cho Menu/Restaurant/Reservation chạy trên **in-memory Express HTTP mock pools** kết hợp cơ chế kiểm tra schema động (`COL_LENGTH`, `OBJECT_ID`, catch SQL `208`) khi chạy trên `BioBookingDB` local.
- Theo đúng quy tắc Group 0: **không tự động chạy lại migration Phase 18 và không tự động chạy migration mới lên `BioBookingDB` trong bước này.**
