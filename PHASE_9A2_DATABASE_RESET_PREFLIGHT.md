# LongBio · Phase 9A.2 · Kiểm tra trước khi reset Database

Ngày 13/12/2026 · Development (theo xác nhận của chủ dự án) · Chỉ đọc

**Kết luận — NOT READY để thực hiện reset.** Thứ tự phụ thuộc đã xác định. Reset sẽ xóa **3 bản ghi** gồm **2 tài khoản Owner đang hoạt động và 1 hồ sơ cửa hàng**. Chưa có xác nhận chấp nhận mất vĩnh viễn dữ liệu Development hoặc bằng chứng về bản phục hồi dùng được. Chưa có phê duyệt thao tác ghi. Việc thêm `SessionVersion` là thay đổi schema riêng, chỉ xem xét sau khi nghiệm thu reset.

## 1. Đúng môi trường và đúng Database

| Dấu nhận diện | Giá trị đối chiếu |
|---|---|
| Database | `BioBookingDB` |
| Instance | `SQLEXPRESS` · SQL Server 2022 Express Edition (64-bit) · 16.0.1230.4 |
| SHA-256 của tên server theo biểu thức bên dưới | `455B0DA52AF2A42463AABC1477707DA09443D593E2A90DE8186423B25609D209` |
| Database GUID | `307CDBB5-6E4E-4FC9-9525-95686145FAFB` |
| Family GUID | `0E45ECF5-7B99-4FC5-9B7E-D24615979588` |
| Trạng thái | ONLINE, READ_WRITE, recovery model SIMPLE |
| Quyền kết nối ứng dụng | Thành viên sysadmin. Không thay đổi quyền trong đợt kiểm kê. |

Các định danh khớp lần preflight trước. Fingerprint này nhận diện đích, không chứng minh schema hay dữ liệu còn nguyên. Đối chiếu cả tên, hash và GUID trong chính kết nối dự kiến thao tác. Nếu khác hoặc thiếu bất kỳ giá trị nào, dừng để xác minh lại. Không chuyển sang Database khác.

```sql
SELECT DB_NAME() dbname,
       CONVERT(varchar(64),HASHBYTES('SHA2_256',
       CONVERT(nvarchar(128),SERVERPROPERTY('ServerName'))),2) fp,CASE WHEN SERVERPROPERTY('InstanceName')='SQLEXPRESS' THEN 'SQLEXPRESS' ELSE 'other' END inst,SERVERPROPERTY('Edition') edition,SERVERPROPERTY('ProductVersion') ver,d.state_desc,d.is_read_only,d.recovery_model_desc,IS_SRVROLEMEMBER('sysadmin') sysadmin,
       CONVERT(varchar(36),r.database_guid) dbguid,
       CONVERT(varchar(36),r.family_guid) family
FROM sys.databases d
JOIN sys.database_recovery_status r ON r.database_id=d.database_id
WHERE d.database_id=DB_ID();
```

## 2. Kiểm kê toàn bộ user tables

Số dòng lấy bằng `COUNT_BIG(*)` trên từng bảng trong cùng một câu SELECT. Đây là số liệu tại lúc đọc, chưa khóa luồng ghi của ứng dụng. Tất cả bảng thuộc schema `dbo`.

| Bảng | Object ID | Số cột | Số dòng | Phân loại và xử lý |
|---|---:|---:|---:|---|
| `Accounts` | 901578250 | 8 | 2 | Tài khoản ứng dụng. Xử lý cuối cùng. |
| `Availabilities` | 1349579846 | 7 | 0 | Cấu hình giờ theo cửa hàng. Thuộc phạm vi reset. |
| `Bookings` | 1509580416 | 12 | 0 | Lịch hẹn nghiệp vụ. Xử lý đầu tiên. |
| `PasswordResetTokens` | 1845581613 | 6 | 0 | Token khôi phục theo tài khoản. Xử lý rõ ràng trước Accounts. |
| `Profiles` | 1045578763 | 13 | 1 | Hồ sơ và cấu hình cửa hàng. Xử lý sau các bảng con. |
| `Services` | 1205579333 | 9 | 0 | Danh mục dịch vụ của cửa hàng. Phụ thuộc lịch hẹn. |
| **Tổng** | | **55** | **3** | **6 bảng** |

- **Tài khoản** — 2 Owner, 0 Admin, 2 active, 0 inactive. Không có Admin ứng dụng để giữ. Reset tài khoản ứng dụng không bao gồm SQL Server login, user, role hay quyền.
- **Cấu hình** — Không phát hiện bảng cấu hình toàn cục hoặc bảng danh mục hệ thống cần duy trì. `Availabilities` và cấu hình trong `Profiles` thuộc từng cửa hàng. Không thấy cơ chế seed bắt buộc trong Backend đã rà soát. Không thể xác định giá trị cần lưu riêng của chủ dự án từ số liệu tổng hợp.
- **Mặc định** — Các giá trị mặc định được định nghĩa bằng constraint, không phải hàng dữ liệu cần tạo lại. Giữ nguyên toàn bộ DEFAULT, CHECK, khóa và index. Không tự seed tài khoản sau reset.
- **Identity** — Không có cột IDENTITY trên cả 6 bảng. Seed, increment và giá trị Identity hiện tại đều không áp dụng. Không có sequence. Cả 6 khóa chính dùng `uniqueidentifier` với `NEWID()`. Không reseed và không tái sử dụng GUID cũ.
- **Trigger** — 0 trigger do người dùng định nghĩa trên bảng hoặc cấp Database, 0 trigger cấp server do người dùng định nghĩa. Không có security predicate. Cả 6 bảng không dùng temporal, CDC, replication hay memory optimization theo các cờ đã kiểm tra.

## 3. Quan hệ và thứ tự phụ thuộc

Mũi tên đi từ **bảng con tới bảng cha được tham chiếu**. Hai cạnh từ Bookings đều phải được tôn trọng.

```text
Bookings ───────────────► Services ──────► Profiles ──────► Accounts
    └────────────────────────────────────► Profiles
Availabilities ──────────────────────────► Profiles
PasswordResetTokens ─────────────────────────────────────► Accounts
```

Các tên lặp lại trong sơ đồ là cùng một bảng. Có **6 FK** với 7 cặp cột. Tất cả đều bật, được SQL Server xác nhận dữ liệu hợp lệ (trusted) và có ON UPDATE NO ACTION.

| FK | Bảng con và cột | Bảng cha và cột | ON DELETE |
|---|---|---|---|
| `FK_Availabilities_Profiles` | `Availabilities(ProfileId)` | `Profiles(Id)` | NO_ACTION |
| `FK_Bookings_Profiles` | `Bookings(ProfileId)` | `Profiles(Id)` | NO_ACTION |
| `FK_Bookings_Services` | `Bookings(ServiceId, ProfileId)` | `Services(Id, ProfileId)` | NO_ACTION |
| `FK_PasswordResetTokens_Accounts` | `PasswordResetTokens(AccountId)` | `Accounts(Id)` | CASCADE |
| `FK_Profiles_Accounts` | `Profiles(AccountId)` | `Accounts(Id)` | NO_ACTION |
| `FK_Services_Profiles` | `Services(ProfileId)` | `Profiles(Id)` | NO_ACTION |

**Giới hạn khi xóa trực tiếp** — `Accounts` hiện bị hồ sơ đang tham chiếu chặn nếu xóa toàn bộ trước `Profiles`. `Profiles` có thể bị chặn bởi Bookings, Services và Availabilities. `Services` có thể bị chặn bởi Bookings. Bốn bảng trống hiện không tạo tham chiếu dữ liệu nhưng các FK vẫn tồn tại. FK ghép bảo đảm dịch vụ của Booking thuộc đúng Profile. Riêng PasswordResetTokens có ON DELETE CASCADE, nên xử lý tường minh trước Accounts để dễ kiểm đếm.

## 4. Kế hoạch reset sau khi được duyệt

### 4.1. Điều kiện trước khi bắt đầu

1. Xác nhận rõ phạm vi mất cả hai tài khoản và hồ sơ. Lần preflight trước không tìm thấy lịch sử backup phù hợp. Lượt này không truy vấn Database khác. Khả năng restore hiện **chưa xác minh**. Cần bằng chứng phục hồi phù hợp hoặc xác nhận dữ liệu Development có thể bỏ hoàn toàn và chấp nhận không khôi phục sau commit.
2. Dùng phiên riêng có quyền cần thiết chỉ trên sáu bảng, không có transaction bên ngoài. Kiểm tra fingerprint và danh sách bảng chính xác. Nếu xuất hiện bảng mới, constraint, trigger, cột Identity hoặc số dòng khác, dừng và cập nhật báo cáo trước khi ghi.
3. Tạm dừng nguồn ghi trên mọi instance kể cả đăng ký, Google Login, Public Booking, tác vụ nền và công cụ ngoài. Chờ request đang chạy kết thúc. Chụp metadata đầy đủ và số dòng ngay trước reset, lưu kết quả đối chiếu ngoài Database. Không dùng thao tác động quét rồi xóa mọi bảng.

### 4.2. Thứ tự dự kiến

Một transaction cho phần dữ liệu, không kèm migration. Dùng thao tác xóa theo bảng với danh sách cố định đã duyệt, không dùng TRUNCATE, không tắt constraint hoặc trigger, không bỏ hay tạo lại bảng.

| Bước | Bảng | Số hàng dự kiến | Lý do |
|---:|---|---:|---|
| 1 | dbo.Bookings | 0 | Gỡ phụ thuộc vào Services và Profiles |
| 2 | dbo.Availabilities | 0 | Gỡ phụ thuộc vào Profiles |
| 3 | dbo.Services | 0 | Đã xử lý Bookings |
| 4 | dbo.PasswordResetTokens | 0 | Kiểm soát trực tiếp số hàng trước khi có thể xảy ra cascade |
| 5 | dbo.Profiles | 1 | Các bảng con đã sạch |
| 6 | dbo.Accounts | 2 | Không còn hồ sơ hoặc token tham chiếu |

Giữ transaction ngắn, dùng XACT_ABORT và TRY/CATCH trong bước thực thi sau này. Kiểm tra số dòng từng bước với mốc đã chốt. Nếu lỗi, sai số hoặc có dấu hiệu ghi đồng thời, rollback toàn bộ transaction còn mở và dừng. Không tự động thử lại sau timeout hoặc mất kết nối. Kiểm tra trạng thái transaction và đọc lại dữ liệu từ kết nối mới trước khi quyết định.

### 4.3. Xác minh trước và sau commit

Chạy kiểm tra dưới đây trong transaction trước commit và lặp lại bằng kết nối mới sau commit, khi vẫn đang chặn ghi. Kết quả đạt khi có đúng 6 bảng trong danh mục và cả 6 số đếm bằng 0.

```sql
SELECT SCHEMA_NAME(schema_id) AS schema_name, name, object_id
FROM sys.tables WHERE is_ms_shipped = 0 ORDER BY name;

SELECT 'Accounts' AS t,COUNT_BIG(*) AS n FROM dbo.Accounts
UNION ALL
SELECT 'Availabilities' AS t,COUNT_BIG(*) AS n FROM dbo.Availabilities
UNION ALL
SELECT 'Bookings' AS t,COUNT_BIG(*) AS n FROM dbo.Bookings
UNION ALL
SELECT 'PasswordResetTokens' AS t,COUNT_BIG(*) AS n FROM dbo.PasswordResetTokens
UNION ALL
SELECT 'Profiles' AS t,COUNT_BIG(*) AS n FROM dbo.Profiles
UNION ALL
SELECT 'Services' AS t,COUNT_BIG(*) AS n FROM dbo.Services;
```

So sánh hai chiều metadata trước và sau theo từng trường, không chỉ tổng số. Kiểm tra tên schema, bảng, Object ID, thứ tự cột, kiểu, độ dài, scale, collation, NULL, Identity, computed, tên và định nghĩa DEFAULT/CHECK, FK từng cặp cột theo thứ tự, hành động tham chiếu, trạng thái bật và trusted, index gồm cột khóa, chiều sắp xếp, INCLUDE, filter, tính duy nhất và trạng thái, cùng danh sách trigger. Dùng cùng truy vấn catalog ở cả hai thời điểm. Mốc chi tiết ở phụ lục.

| Thành phần | Trước reset | Sau reset | Sau migration riêng |
|---|---:|---:|---:|
| Bảng / cột | 6 / 55 | 6 / 55 | 6 / 56 |
| Cột Accounts | 8 | 8 | 9 |
| PK / FK | 6 / 6 | 6 / 6 | 6 / 6 |
| Tổng index, kể cả PK và UQ | 17 | 17 | 17 |
| UQ / unique index riêng | 5 / 1 | 5 / 1 | 5 / 1 |
| CHECK / DEFAULT | 11 / 19 | 11 / 19 | 12 / 20 |
| Identity / trigger người dùng | 0 / 0 | 0 / 0 | 0 / 0 |
| Số dòng khi chưa mở lại ghi | 3 | 0 | 0 |

Nếu sai trước commit, rollback và xác nhận số dòng trở về mốc trước reset. Nếu sai sau commit, giữ ứng dụng ngừng ghi và điều tra. Transaction đã commit không còn rollback được. Khôi phục từ bản phục hồi đã kiểm chứng cần phê duyệt riêng. Nếu đã chọn bỏ vĩnh viễn dữ liệu Development thì việc đăng ký lại không phục hồi hàng cũ hay GUID cũ.

## 5. Phase 9A.2 sau khi nghiệm thu reset

**Tương thích về cấu trúc.** Chưa có SessionVersion hay cột tương đương trong Accounts. Không trùng hai tên constraint dự kiến. Giữ nguyên PK clustered trên Id. Thay đổi duy nhất được đề xuất cho đợt migration riêng là:

| Thành phần | Yêu cầu |
|---|---|
| Cột | `dbo.Accounts.SessionVersion INT NOT NULL` |
| DEFAULT | `DF_Accounts_SessionVersion` với giá trị `1` |
| CHECK | `CK_Accounts_SessionVersion` với điều kiện `SessionVersion >= 1`, bật và trusted |
| Dữ liệu | Khởi tạo 1 cho Account hiện có tại thời điểm migration, mặc định 1 cho Account mới không truyền cột |
| Index | Không tạo thêm |

Sau reset thành công sẽ có **0 Account** để khởi tạo. Khi đó số NULL, số 0 và số âm đều phải bằng 0, còn MIN và MAX trả NULL. Không dùng tập rỗng để kết luận default đã hoạt động. Xác minh định nghĩa ngay sau migration, rồi kiểm thử tài khoản mới trên dữ liệu test được duyệt riêng. Nếu xuất hiện Account trước migration trong khi đang chặn ghi, dừng để xác minh. Kiểm thử backfill trên bản sao có dữ liệu nếu cần chứng minh hành vi với hàng hiện hữu.

- `backend/src/services/authService.js:166–175, 509–519` chỉ định cột khi tạo Account email và Google. Cả hai có thể dùng default. Không cần đổi lệnh tạo Profile.
- Khi triển khai JWT, lấy thêm SessionVersion trong OUTPUT và SELECT email/Google tại dòng 241–255, 456–478. Cập nhật ba điểm ký JWT tại dòng 202, 278, 532. Dòng 403 và 602 cần tăng version nguyên tử khi reset/đổi mật khẩu. `adminService.js:144–147` cần tăng version khi khóa đúng Owner.
- `backend/src/middlewares/authMiddleware.js:21–28` hiện dùng claim đã ký. Reset dữ liệu hoặc thêm cột riêng lẻ không thu hồi JWT. Trước khi mở lại môi trường, xử lý các phiên cũ và cache trên thiết bị thử nghiệm theo kế hoạch đã phê duyệt. `authService.js:15` còn giữ OTP trong RAM. Khi reset thật cần loại bỏ trạng thái OTP cũ trên tất cả instance trong cửa sổ bảo trì. Không xóa dữ liệu trình duyệt của ứng dụng khác.
- Sau reset không có Owner hoặc Admin. Đăng ký thường nhận role Owner. Muốn nghiệm thu khóa/mở khóa cần chuẩn bị Admin thử nghiệm riêng sau khi đã xác nhận trạng thái rỗng.
- Migration dùng transaction riêng và dừng nếu schema khác dự kiến. Nếu cần rollback ứng dụng, ưu tiên giữ SessionVersion cùng lịch sử thu hồi. Lỗi migration sau khi reset đã commit không tự phục hồi dữ liệu đã xóa.

## 6. Phụ lục metadata đã xác minh

### 6.1. Cột theo thứ tự vật lý trong catalog

Dấu `?` chỉ cột cho phép NULL. Các cột chuỗi dùng `SQL_Latin1_General_CP1_CI_AS`. Không có cột computed.

**dbo.Accounts**

`Id uniqueidentifier`, `Email nvarchar(255)`, `PasswordHash nvarchar(255)?`, `GoogleId nvarchar(255)?`, `FullName nvarchar(150)`, `Role nvarchar(20)`, `IsActive bit`, `CreatedAt datetime2(7)`.

**dbo.Availabilities**

`Id uniqueidentifier`, `ProfileId uniqueidentifier`, `DayOfWeek tinyint`, `StartTime time(7)`, `EndTime time(7)`, `SlotInterval int`, `IsDayOff bit`.

**dbo.Bookings**

`Id uniqueidentifier`, `ProfileId uniqueidentifier`, `ServiceId uniqueidentifier`, `CustomerName nvarchar(150)`, `CustomerPhone varchar(20)`, `CustomerNote nvarchar(1000)?`, `BookingDate date`, `StartTime time(7)`, `TotalPrice int`, `DurationMinutes int`, `Status varchar(20)`, `CreatedAt datetime2(7)`.

**dbo.PasswordResetTokens**

`Id uniqueidentifier`, `AccountId uniqueidentifier`, `TokenHash nvarchar(128)`, `ExpiresAt datetime2(7)`, `UsedAt datetime2(7)?`, `CreatedAt datetime2(7)`.

**dbo.Profiles**

`Id uniqueidentifier`, `AccountId uniqueidentifier`, `Slug varchar(100)`, `ShopName nvarchar(200)`, `Bio nvarchar(1000)?`, `AvatarUrl nvarchar(500)?`, `Address nvarchar(500)?`, `Phone varchar(20)?`, `ZaloUrl nvarchar(500)?`, `FacebookUrl nvarchar(500)?`, `ThemeColor varchar(30)`, `IsPro bit`, `CreatedAt datetime2(7)`.

**dbo.Services**

`Id uniqueidentifier`, `ProfileId uniqueidentifier`, `Name nvarchar(200)`, `Description nvarchar(1000)?`, `Price int`, `DurationMinutes int`, `ImageUrl nvarchar(500)?`, `IsActive bit`, `CreatedAt datetime2(7)`.

### 6.2. Primary key, unique constraint và toàn bộ index

PK là clustered. UQ là unique constraint với index nonclustered. UX là unique index riêng có filter. IX là index thường. Tất cả được bật, cột khóa ASC, không có INCLUDE.

| Bảng | Loại | Tên | Cột khóa | Filter |
|---|---|---|---|---|
| Accounts | PK | `PK__Accounts__3214EC072A087EF9` | `Id` | — |
| Accounts | UQ | `UQ__Accounts__A9D10534011B262C` | `Email` | — |
| Accounts | UX | `UX_Accounts_GoogleId` | `GoogleId` | `([GoogleId] IS NOT NULL)` |
| Availabilities | PK | `PK__Availabi__3214EC074A3A6EE7` | `Id` | — |
| Availabilities | UQ | `UQ_Availabilities_Profile_Day` | `ProfileId, DayOfWeek` | — |
| Availabilities | IX | `IX_Availabilities_ProfileId` | `ProfileId` | — |
| Bookings | PK | `PK__Bookings__3214EC07ED93E260` | `Id` | — |
| Bookings | IX | `IX_Bookings_Profile_Date_Status` | `ProfileId, BookingDate, Status` | — |
| Bookings | IX | `IX_Bookings_ServiceId` | `ServiceId` | — |
| PasswordResetTokens | PK | `PK__Password__3214EC07950A38B5` | `Id` | — |
| PasswordResetTokens | IX | `IX_PasswordResetTokens_TokenHash` | `TokenHash` | — |
| Profiles | PK | `PK__Profiles__3214EC0702177F71` | `Id` | — |
| Profiles | UQ | `UQ__Profiles__BC7B5FB64BEF8D51` | `Slug` | — |
| Profiles | UQ | `UQ__Profiles__349DA5A73053DF77` | `AccountId` | — |
| Services | PK | `PK__Services__3214EC07898B6811` | `Id` | — |
| Services | UQ | `UQ_Services_Id_Profile` | `Id, ProfileId` | — |
| Services | IX | `IX_Services_ProfileId` | `ProfileId` | — |

### 6.3. CHECK constraints

Tất cả đang bật và trusted.

| Bảng | Tên | Biểu thức SQL Server |
|---|---|---|
| Accounts | `CK_Accounts_Role` | `([Role]='admin' OR [Role]='owner')` |
| Availabilities | `CK_Availabilities_Day` | `([DayOfWeek]>=(0) AND [DayOfWeek]<=(6))` |
| Availabilities | `CK_Availabilities_Interval` | `([SlotInterval]>(0))` |
| Availabilities | `CK_Availabilities_Time` | `([IsDayOff]=(1) OR [StartTime]<[EndTime])` |
| Bookings | `CK_Bookings_Customer` | `(len(ltrim(rtrim([CustomerName])))>(0) AND (len(ltrim(rtrim([CustomerPhone])))>=(8) AND len(ltrim(rtrim([CustomerPhone])))<=(20)))` |
| Bookings | `CK_Bookings_Duration` | `([DurationMinutes]>(0))` |
| Bookings | `CK_Bookings_Price` | `([TotalPrice]>=(0))` |
| Bookings | `CK_Bookings_Status` | `([Status]='cancelled' OR [Status]='completed' OR [Status]='confirmed' OR [Status]='pending')` |
| Profiles | `CK_Profiles_Slug` | `(NOT [Slug] like '%[^a-z0-9-]%' AND len([Slug])>(0))` |
| Services | `CK_Services_Duration` | `([DurationMinutes]>(0))` |
| Services | `CK_Services_Price` | `([Price]>=(0))` |

### 6.4. DEFAULT constraints

| Bảng và cột | Tên | Biểu thức SQL Server |
|---|---|---|
| `Accounts.CreatedAt` | `DF__Accounts__Create__3C69FB99` | `(sysutcdatetime())` |
| `Accounts.Id` | `DF__Accounts__Id__398D8EEE` | `(newid())` |
| `Accounts.IsActive` | `DF__Accounts__IsActi__3B75D760` | `((1))` |
| `Accounts.Role` | `DF__Accounts__Role__3A81B327` | `('owner')` |
| `Availabilities.Id` | `DF__Availabiliti__Id__534D60F1` | `(newid())` |
| `Availabilities.IsDayOff` | `DF__Availabil__IsDay__5535A963` | `((0))` |
| `Availabilities.SlotInterval` | `DF__Availabil__SlotI__5441852A` | `((60))` |
| `Bookings.CreatedAt` | `DF__Bookings__Create__5DCAEF64` | `(sysutcdatetime())` |
| `Bookings.Id` | `DF__Bookings__Id__5BE2A6F2` | `(newid())` |
| `Bookings.Status` | `DF__Bookings__Status__5CD6CB2B` | `('pending')` |
| `PasswordResetTokens.CreatedAt` | `DF__PasswordR__Creat__70DDC3D8` | `(sysutcdatetime())` |
| `PasswordResetTokens.Id` | `DF__PasswordRese__Id__6FE99F9F` | `(newid())` |
| `Profiles.CreatedAt` | `DF__Profiles__Create__44FF419A` | `(sysutcdatetime())` |
| `Profiles.Id` | `DF__Profiles__Id__4222D4EF` | `(newid())` |
| `Profiles.IsPro` | `DF__Profiles__IsPro__440B1D61` | `((0))` |
| `Profiles.ThemeColor` | `DF__Profiles__ThemeC__4316F928` | `('pink')` |
| `Services.CreatedAt` | `DF__Services__Create__4CA06362` | `(sysutcdatetime())` |
| `Services.Id` | `DF__Services__Id__4AB81AF0` | `(newid())` |
| `Services.IsActive` | `DF__Services__IsActi__4BAC3F29` | `((1))` |

### 6.5. Phạm vi kiểm chứng

Đã dùng pool của `backend/src/config/database.js` và chỉ chạy SELECT trong Database đích. Nguồn chính gồm sys.tables, sys.columns, sys.types, sys.identity_columns, sys.indexes, sys.index_columns, sys.foreign_keys, sys.foreign_key_columns, sys.check_constraints, sys.default_constraints, sys.triggers, sys.server_triggers, sys.sequences và sys.security_predicates. Truy vấn cột tổng quát ban đầu bị timeout. Truy vấn giới hạn theo đúng sáu Object ID đã trả đủ 55 cột. Không đọc nội dung cá nhân hoặc token, không ghi SQL, không thay đổi quyền, source hay Git.

**NOT READY cho thao tác ghi.** Chỉ chuyển sang bước thực hiện khi đã chốt phương án khôi phục hoặc chấp nhận mất dữ liệu Development, xác minh lại đích, kiểm soát nguồn ghi và nhận phê duyệt rõ ràng. Phê duyệt reset và phê duyệt migration là hai quyết định riêng.
