# PHASE 20 – GROUP 20.1 COMPLETION REPORT
## Database Multi-Store Foundation & Central Profile Resolver

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-20  
**Cơ sở dữ liệu kiểm chứng:** `BioBookingDB` (SQL Server Express live)

---

## 1. Schema trước và sau Migration

### Trước Migration (`dbo.Profiles`)
- `PK__Profiles__3214EC0702177F71`: `CLUSTERED PRIMARY KEY` trên `(Id)` (`uniqueidentifier`, NOT NULL)
- `UQ__Profiles__349DA5A73053DF77`: `NONCLUSTERED UNIQUE CONSTRAINT` trên `(AccountId)` (`uniqueidentifier`, NOT NULL) — khóa cứng 1 Owner = 1 Profile
- `UQ__Profiles__BC7B5FB64BEF8D51`: `NONCLUSTERED UNIQUE CONSTRAINT` trên `(Slug)` (`varchar(100)`, NOT NULL)
- Foreign keys: `FK_Profiles_Accounts` (`AccountId -> Accounts.Id`), cùng các FK từ `Availabilities`, `Bookings`, `Services`, `WebsiteSites` trỏ về `Profiles.Id`
- `dbo.WebsiteSites`: `UQ_WebsiteSites_ProfileId` (`UNIQUE` trên `ProfileId`)
- Dữ liệu hiện có: `1` dòng trong `dbo.Profiles`, `0` AccountId trùng lặp.

### Sau Migration (`dbo.Profiles`)
- `PK__Profiles__3214EC0702177F71`: giữ nguyên (`Id`)
- `UQ__Profiles__349DA5A73053DF77`: **đã gỡ bỏ**
- `IX_Profiles_AccountId`: **đã tạo mới** (`NONCLUSTERED`, `is_unique = false` trên `AccountId`)
- `UQ__Profiles__BC7B5FB64BEF8D51`: giữ nguyên (`Slug` vẫn UNIQUE toàn cục)
- `FK_Profiles_Accounts` và các FK con: giữ nguyên
- `dbo.WebsiteSites.UQ_WebsiteSites_ProfileId`: giữ nguyên (`1 Profile = 1 WebsiteSite`)
- Dữ liệu hiện có: `1` dòng trong `dbo.Profiles` (giữ nguyên 100% `Id`, `AccountId`, `Slug`, `CreatedAt`).

---

## 2. Constraint / Index đã thay đổi

| Đối tượng | Bảng | Hành động | Trạng thái |
|---|---|---|---|
| `UQ__Profiles__349DA5A73053DF77` | `dbo.Profiles(AccountId)` | `ALTER TABLE ... DROP CONSTRAINT` (truy vấn động qua `sys.key_constraints` + `sys.index_columns`) | Đã gỡ |
| `IX_Profiles_AccountId` | `dbo.Profiles(AccountId)` | `CREATE NONCLUSTERED INDEX` (kiểm tra tồn tại trước khi tạo) | Đã tạo |
| `UQ__Profiles__BC7B5FB64BEF8D51` | `dbo.Profiles(Slug)` | Giữ nguyên | Intact |
| `FK_Profiles_Accounts` | `dbo.Profiles(AccountId)` | Giữ nguyên | Intact |
| `UQ_WebsiteSites_ProfileId` | `dbo.WebsiteSites(ProfileId)` | Giữ nguyên | Intact |

---

## 3. Migration File & Rollback Strategy

- **Migration:** `database/scripts/phase-20-group1-multi-store-foundation.sql`
  - Dùng `sys.key_constraints`, `sys.indexes`, `sys.index_columns`, `sys.columns` để tìm chính xác single-column UNIQUE constraint/index trên `dbo.Profiles(AccountId)` (không hardcode tên constraint).
  - Kiểm tra điều kiện tiên quyết (`DB_NAME() = N'BioBookingDB'`, `dbo.Profiles.AccountId` NOT NULL `uniqueidentifier`), chạy trong `TRANSACTION` với `XACT_ABORT ON`, kiểm tra post-check (`COUNT(*)` trước/sau khớp, không còn UNIQUE trên `AccountId`, có non-unique index trên `AccountId`, còn `UNIQUE(Slug)`, còn `FK_Profiles_Accounts`, còn `UQ_WebsiteSites_ProfileId`).
  - Đã kiểm thử idempotency bằng cách chạy 2 lần liên tiếp trên `BioBookingDB` đều thành công không lỗi.
- **Rollback:** `database/scripts/phase-20-group1-multi-store-foundation.rollback.sql`
  - Kiểm tra `EXISTS (SELECT 1 FROM dbo.Profiles GROUP BY AccountId HAVING COUNT(*) > 1)`: nếu có bất kỳ Owner nào sở hữu nhiều hơn 1 Profile, rollback lập tức `THROW 58213` và hủy giao dịch, **tuyệt đối không tự xóa dữ liệu**.
  - Nếu dữ liệu hợp lệ (<= 1 Profile/Owner), xóa `IX_Profiles_AccountId` và khôi phục `CONSTRAINT UQ_Profiles_AccountId UNIQUE (AccountId)`.

---

## 4. Central Profile Resolver Design

- **File:** `backend/src/utils/profileContextResolver.js`
- **Hàm chính:** `resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId = null, options = {})`
- **Quy tắc xử lý:**
  1. Kiểm tra `accountId` hợp lệ (UUID); nếu thiếu hoặc sai định dạng → `401` (không chạy SQL).
  2. Kiểm tra `userRole === "owner"`; nếu là `"admin"` hoặc role khác → `403` (`PROFILE_ACCESS_DENIED`, không mở rộng quyền Admin sang Profile của Owner khác, không chạy SQL).
  3. **Khi có `requestedProfileId`:**
     - Kiểm tra UUID bằng `UUID_REGEX`; nếu sai định dạng (hoặc non-string) → `400` (`INVALID_PROFILE_ID`, `field: "profileId"`), **không chạy SQL**.
     - Truy vấn ownership: `WHERE Id = @ProfileId AND AccountId = @AccountId`.
     - Nếu không khớp (không tồn tại hoặc thuộc Owner khác) → `404` (`PROFILE_NOT_FOUND`), không rò rỉ dữ liệu của Owner khác.
  4. **Khi không có `requestedProfileId`:**
     - Truy vấn backward-compatibility: `SELECT TOP 1 ... FROM dbo.Profiles WHERE AccountId = @AccountId ORDER BY CreatedAt ASC, Id ASC`.
     - Nếu chưa có Profile: trả `null` khi `options.allowMissing === true`, mặc định ném `404` (`PROFILE_NOT_FOUND`).
  5. **Kết quả trả về:** `{ profileId, accountId, profile }` với các trường cần thiết (`id`, `accountId`, `slug`, `shopName`, `themeColor`, `isPro`, `createdAt`).

---

## 5. Middleware / Request Context Design

- **File:** `backend/src/middlewares/profileContextMiddleware.js`
- **Exports:** `createOwnerProfileContextMiddleware(options)` và `attachOwnerProfileContext`
- **Cơ chế:**
  - Chạy sau `authenticate` (chỉ lấy `req.user.id` và `req.user.role` từ authenticated user).
  - Đọc header tùy chọn `X-Profile-Id` (`req.headers["x-profile-id"]`); từ chối `400 INVALID_PROFILE_ID` nếu gửi nhiều header trùng (`Array.isArray`).
  - Gọi `resolveOwnerProfileContext(...)` và gắn `req.profileId`, `req.profile`, `req.profileContext`.
  - **Không tự động mount** vào toàn bộ routes, không áp dụng cho `/auth/*` hay `/public/*` trong Group 20.1.
- **Error Handler:** Bổ sung `INVALID_PROFILE_ID`, `PROFILE_NOT_FOUND`, `PROFILE_ACCESS_DENIED` vào `SAFE_APP_CODES` trong `backend/src/middlewares/errorHandler.js`.

---

## 6. Danh sách file đã tạo / sửa

### Tạo mới
- `database/scripts/phase-20-group1-multi-store-foundation.sql`
- `database/scripts/phase-20-group1-multi-store-foundation.rollback.sql`
- `backend/src/utils/profileContextResolver.js`
- `backend/src/middlewares/profileContextMiddleware.js`
- `backend/test-phase20-group1-multi-store.mjs`
- `docs/PHASE_20_GROUP_1_COMPLETION_REPORT.md`

### Chỉnh sửa
- `backend/src/middlewares/errorHandler.js` (thêm 3 appCode an toàn cho Profile Context)
- `docs/DEVELOPMENT_ROADMAP.md` (cập nhật trạng thái Phase 20 Group 20.1)

*Không chỉnh sửa bất kỳ file Frontend, Auth, Public API hay 11 service nghiệp vụ nào.*

---

## 7. Tests PASS / FAIL / BLOCKED

| Nhóm kiểm thử | Kết quả | Chi tiết |
|---|---|---|
| Resolver & Middleware Unit Tests (`backend/test-phase20-group1-multi-store.mjs`) | **11/11 PASS** | Đủ 10 kịch bản Resolver + Middleware + `errorHandler` |
| SQL Server Integration (`backend/test-phase20-group1-multi-store.mjs`) | **PASS** | Metadata post-migration + transaction rollback test chèn 2 Profiles cho cùng 1 Owner, `resolveOwnerProfileContext` trên `BioBookingDB`, `Slug` UQ, `AccountId` FK |
| Migration Idempotency (`BioBookingDB`) | **PASS** | Chạy 2 lần liên tiếp thành công, giữ nguyên `1` Profile hiện có |

---

## 8. SQL Server Integration Status

- **Trạng thái:** **VERIFIED LIVE ON `BioBookingDB`** (`localhost\SQLEXPRESS`).
- Đã xác minh trực tiếp bằng `node` + `mssql` trước và sau migration. Dữ liệu test đa cửa hàng chạy trong transaction rollback nên DB sạch sau kiểm thử.

---

## 9. Regression Status

- `node backend/test-phase18-group1-multi-business.mjs`: **PASS** (Auth `/auth/me`, `/profiles/me`, multi-business contracts nguyên vẹn).
- `node backend/test-phase17-group7-public-website.mjs`: **PASS** (3/3 groups — Public routes theo `Slug` và Website Builder/Unpublish nguyên vẹn).
- `git diff --check`: **PASS** (exit code 0).

---

## 10. Những giới hạn còn lại trước Group 20.2

1. `profileService.createProfile` và `/api/profiles/me` vẫn đang giới hạn tạo/đọc 1 Profile theo `AccountId`; chưa có `GET /api/profiles`, `POST /api/profiles` đa cửa hàng hay endpoint `/api/profiles/:profileId` (thuộc **Group 20.2**).
2. 11 service/validator nghiệp vụ (`dashboard`, `service`, `availability`, `booking`, `menu`, `restaurant`, `tableReservation`, `notification`, `website`, `websiteAsset`, `websiteAi`) vẫn đang query `WHERE AccountId = @AccountId` (thuộc **Group 20.3**).
3. Frontend (`AuthContext.jsx`, `api.js`, `Header.jsx`, `DashboardLayout.jsx`) chưa có `profiles[]`, `activeProfileId`, `X-Profile-Id`, Store Switcher (thuộc **Group 20.4**).
4. Tài khoản `Admin` vẫn dùng các route `/api/admin/*` riêng; không đi qua `resolveOwnerProfileContext`.
