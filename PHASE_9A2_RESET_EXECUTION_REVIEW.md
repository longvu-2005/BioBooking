# LongBio · Phase 9A.2 · Review kịch bản reset Development

**READY FOR REVIEW · Bản đề xuất sửa lần 2. Chưa được phép chạy.** Chủ dự án đã chấp nhận mất vĩnh viễn 3 dòng theo [báo cáo preflight](PHASE_9A2_DATABASE_RESET_PREFLIGHT.md). Phạm vi này không bao gồm bổ sung SessionVersion hoặc sửa quyền. Kết quả kiểm tra dưới đây là kiểm tra tĩnh. Không kết nối SQL Server, không thực thi cả chế độ đọc thử.

**Vị trí đề xuất** — `database/scripts/phase-9a2-reset-development-data.sql`. Thư mục `database/scripts` chưa tồn tại. Theo yêu cầu, chỉ tạo báo cáo này tại gốc dự án. Toàn bộ script độc lập nằm trong khối T-SQL cuối báo cáo. Không tạo thư mục hay file SQL.

## 1. Phạm vi và mốc bắt buộc

Đích là **BioBookingDB • SQLEXPRESS • Development • SQL Server 2022 Express**. Môi trường do chủ dự án xác nhận. Các định danh và số liệu sau lấy từ báo cáo trước, chưa đo lại trong lượt này. Không dùng hash của batch 262 dòng cho batch mới vì projection đã thay đổi.

| Định danh | Giá trị bắt buộc |
|---|---|
| SHA-256 của ServerName chuyển thành NVARCHAR(128) | `455B0DA52AF2A42463AABC1477707DA09443D593E2A90DE8186423B25609D209` |
| Database GUID | `307CDBB5-6E4E-4FC9-9525-95686145FAFB` |
| Family GUID | `0E45ECF5-7B99-4FC5-9B7E-D24615979588` |

| Thứ tự | Bảng | Object ID | Cột | Trước / số dòng được phép xóa | Sau |
|---:|---|---:|---:|---:|---:|
| 1 | dbo.Bookings | 1509580416 | 12 | 0 | 0 |
| 2 | dbo.Availabilities | 1349579846 | 7 | 0 | 0 |
| 3 | dbo.Services | 1205579333 | 9 | 0 | 0 |
| 4 | dbo.PasswordResetTokens | 1845581613 | 6 | 0 | 0 |
| 5 | dbo.Profiles | 1045578763 | 13 | 1 | 0 |
| 6 | dbo.Accounts | 901578250 | 8 | 2 Owner active, 0 Admin | 0 |

**Quan hệ con → cha**. Tất cả FK phải bật, trusted, ON UPDATE NO ACTION. Bảy cặp cột tạo thành sáu FK.

| FK | Bảng con → bảng cha | ON DELETE |
|---|---|---|
| FK_Bookings_Profiles | Bookings.ProfileId → Profiles.Id | NO ACTION |
| FK_Bookings_Services | Bookings.(ServiceId, ProfileId) → Services.(Id, ProfileId) | NO ACTION |
| FK_Availabilities_Profiles | Availabilities.ProfileId → Profiles.Id | NO ACTION |
| FK_Services_Profiles | Services.ProfileId → Profiles.Id | NO ACTION |
| FK_Profiles_Accounts | Profiles.AccountId → Accounts.Id | NO ACTION |
| FK_PasswordResetTokens_Accounts | PasswordResetTokens.AccountId → Accounts.Id | CASCADE |

Đã kiểm tra thứ tự từ con đến cha. PasswordResetTokens phải trống từ đầu và được xử lý riêng trước Accounts để không có hàng nào bị xóa ngầm qua cascade. Không có Identity để reseed.

## 2. Nguồn ghi và điều kiện vận hành

- `backend/src/config/database.js` dùng pool mssql tối đa 10 kết nối, timeout request 5 giây. `backend/src/server.js` khởi động HTTP và kiểm tra DB. Không sử dụng pool ứng dụng để chạy script quản trị.
- API có thể ghi đồng thời. `backend/src/services/authService.js:166,185,403,496,509,556,602` xử lý đăng ký, Google, reset và cập nhật Account. `adminService.js:144` đổi trạng thái Owner. `profileService.js:81,210` tạo hoặc cập nhật Profile.
- `serviceService.js:122,155,193,237`, `availabilityService.js:105,122`, `bookingService.js:270,383` có thao tác ghi nghiệp vụ. Đặc biệt `backend/src/routes/publicRoutes.js:8` cho phép tạo Booking không cần phiên Owner.
- Không tìm thấy seed bắt buộc hoặc scheduler ghi định kỳ trong Backend đã rà soát. Không có yêu cầu chạy seed sau reset. Không xác minh được request đang chạy, SQL Agent, công cụ ngoài hay các instance khác từ source. Khi được phép thực thi, giữ nguyên cửa sổ bảo trì, dừng nguồn ghi và DDL đồng thời, chờ request cũ kết thúc cho đến khi kết nối mới xác nhận thành công.
- OTP trong RAM ở `authService.js:15` và phiên JWT phía client không được xóa bằng reset SQL. Xử lý trạng thái ứng dụng riêng trước khi mở lại. Tạo dữ liệu thử hoặc Admin mới là việc ngoài phạm vi.

## 3. Đối chiếu từng phần và lỗi đã sửa trong đề xuất

Mốc so sánh là các mục 1–3 và 6.1–6.4 của preflight. Số dòng cũ dưới đây tính từ đầu khối SQL 262 dòng. Các kiểm tra mới là logic đề xuất, chưa đối chiếu với máy chủ đang chạy.

| Mã | Hạn chế ở batch cũ | Điều chỉnh và điều kiện dừng |
|---|---|---|
| R01 | Dòng 62–120 kiểm tra tên và Object ID, nhưng sau khi lấy khóa chỉ lặp một phần kiểm tra | Kiểm tra lại tên DB, instance, hai GUID, fingerprint, trạng thái DB, quyền metadata, tập đúng 6 bảng dbo, Object ID, trạng thái temporal, CDC, replication, memory optimized và ledger ở mỗi lượt. Không được có SessionVersion, trigger người dùng trong DB, security predicate hay sequence. |
| R02 | Dòng 96–120 chỉ đếm số cột và xét một số cờ | So 55 dòng theo đúng thứ tự catalog trong mỗi bảng, tên cột, kiểu hệ thống, độ dài byte, scale, NULL, collation chuỗi, cấm identity/computed. Dùng thứ tự tương đối vì preflight không ghi số column_id từng cột. Giá trị column_id thực tham gia hash. |
| R03 | Dòng 148–161 chỉ kiểm tra tổng index và các loại khóa | Đối chiếu 17 index qua 21 vị trí cột khóa. Kiểm tra tên bảng, tên index, tên và loại constraint tương ứng, thứ tự, ASC, không INCLUDE, không hypothetical, bật, loại clustered/nonclustered, uniqueness và filter. Không chấp nhận đổi tên, đổi thứ tự hoặc thêm cột. |
| R04 | Dòng 122–146 đã kiểm tra 7 cặp nhưng so tên theo collation mặc định | So tên nhị phân và đúng ordinal từng cặp, 6 FK, trạng thái bật và trusted, hành động khi cập nhật và khi xóa. Kiểm tra cả hai cột của FK ghép. |
| R05 | CHECK và DEFAULT trước đây chỉ kiểm tổng và trạng thái, hash chỉ phát hiện khác biệt từ DRY_RUN | Đối chiếu từng tên, bảng, biểu thức nguyên văn của 11 CHECK và 19 DEFAULT. CHECK phải bật, trusted. DEFAULT phải gắn đúng cột và đúng default_object_id. |
| R06 | Dòng 210–222 không có phép kiểm độc lập cho Admin hoặc Profile mồ côi | Kiểm tra tổng 2 Accounts, đúng 2 `owner` active, không có Admin, 1 Profile và đúng 1 dòng JOIN Profile với Account theo khóa chính. Bốn bảng khác đều bằng 0. |
| R07 | Dòng 202–207 và 244 đã kiểm tra rỗng nhưng điều kiện COMMIT chỉ theo pass và trạng thái giao dịch | Thêm cờ `@EmptyVerified` mặc định 0, chỉ bật sau khi cả sáu phép đếm đã đạt 0. Yêu cầu cờ này ngay tại cổng COMMIT. |
| R08 | Khai báo hash đầu vào varbinary(32) có thể cắt phần thừa trước khi kiểm độ dài | Dùng varbinary(max) cho giá trị do người vận hành nhập, xét đúng 32 byte. Loại mode hoặc cụm xác nhận dư dấu cách cuối. |
| R09 | Dòng 163–194 thiếu thuộc tính trong hash | Mở rộng projection theo mục 4. Không dùng lại digest của phiên bản trước. |

**Đối chiếu khóa.** Mỗi bảng có một PK clustered trên Id. Năm UQ nonclustered là Accounts.Email, Profiles.Slug, Profiles.AccountId, Availabilities.(ProfileId, DayOfWeek), Services.(Id, ProfileId). UX riêng là UX_Accounts_GoogleId với filter `([GoogleId] IS NOT NULL)`. Năm IX thường còn lại được liệt kê theo tên và từng cột trong batch. Tổng 6 + 5 + 1 + 5 = 17. Ba khóa nhiều cột thêm 4 vị trí nên có 21 dòng index_columns.

**Cách so sánh.** Các bảng VALUES lấy trực tiếp từ phụ lục, không ghi vào bảng tạm. Với mỗi nhóm, số lượng thực phải bằng số dòng kỳ vọng duy nhất và `expected EXCEPT actual` phải rỗng. Do đó không thể thay một phần tử bằng phần tử khác dù tổng không đổi. Tên và biểu thức được so theo byte Unicode, kể cả chữ hoa, dấu ngoặc và khoảng trắng. Biểu thức tương đương nhưng khác cách SQL Server lưu văn bản cũng làm dừng để review. Ví dụ độ dài NVARCHAR(255) được kiểm bằng 510 byte. Kiểu INT, BIT, UNIQUEIDENTIFIER, DATE và TINYINT có độ dài cố định, TIME(7) và DATETIME2(7) kiểm thêm scale.

## 4. Phạm vi của SHA-256

Hash schema là SHA-256 của JSON từ catalog, sắp theo Object ID và các khóa thứ tự trong từng nhóm. Hash ghép khóa bản ghi là giá trị độc lập. Không có hash metadata lưu từ lần preflight gốc nên phải kiểm baseline tường minh trước khi chấp nhận digest DRY_RUN.

| Nhóm | Đã hash trong bản 262 dòng | Bổ sung ở bản này |
|---|---|---|
| Bảng | object_id, name, schema_id, modify_date | Tên schema, temporal_type, is_memory_optimized, is_replicated, is_tracked_by_cdc, ledger_type |
| Cột | column_id, name, user_type_id, max_length, precision, scale, is_nullable, collation_name, default_object_id | system_type_id, tên kiểu, identity, computed, sparse, hidden, masked, generated_always_type, encryption_type, rowguidcol |
| Index và khóa | ID, tên, type, unique, PK/UQ, disabled, filter_definition, index_column_id, column_id, key_ordinal, descending, included | has_filter, data_space_id, fill_factor, padding, ignore_dup_key, row/page locks, hypothetical, partition_ordinal, tên/loại/ID key constraint |
| FK | ID, tên, bảng tham chiếu, hành động, disabled/trusted, thứ tự và ID hai cột | key_index_id và is_not_for_replication |
| DEFAULT | ID, tên, parent_column_id, definition | Giữ nguyên, bổ sung đối chiếu liên kết với sys.columns ngoài hash |
| CHECK | ID, tên, definition, disabled/trusted | parent_column_id và is_not_for_replication |

**Chưa bao phủ** quyền, owner, extended properties, định nghĩa trigger, chính sách bảo mật, filegroup thực tế, partition scheme/boundary, compression, full-text, thống kê, các module ngoài bảng và các cờ index chuyên biệt khác. Một số đối tượng như trigger người dùng cấp Database/bảng, sequence, identity, computed và security predicate được kiểm vắng mặt riêng. Không xác minh trigger cấp server ở batch này. Có thể mở rộng bằng projection ổn định của sys.partitions, sys.data_spaces, sys.extended_properties và module liên quan khi có baseline tin cậy. modify_date có thể làm hash đổi dù định nghĩa được phục hồi như cũ. Hash bằng nhau chỉ chứng minh các thuộc tính đã chiếu cho cùng kết quả, không bảo đảm toàn bộ schema bất biến.

## 5. Cửa sổ bảo trì và kiểm tra luồng

**Điều kiện dừng trước EXECUTE** — Nếu chưa chặn mọi nguồn ghi, chưa xác nhận không còn request hoặc transaction ghi đang chạy, chưa đóng băng DDL hoặc chưa có phê duyệt thực thi riêng thì dừng. TABLOCKX chỉ giúp ổn định sáu bảng sau khi đã lấy đủ khóa. Nó không ngăn ghi trước lúc lấy khóa, sau commit hoặc thay thế cửa sổ bảo trì.

1. Chặn lưu lượng tới tất cả instance, kể cả Public Booking, auth, đăng ký, Google, Admin. Chờ xử lý xong hoặc hủy có kiểm soát các request đang chạy, xác nhận transaction đã kết thúc rồi dừng ứng dụng. Tạm dừng scheduler, worker, seed, import, CI/CD, SQL Agent, công cụ DBA và tất cả client ngoài ứng dụng có khả năng ghi. Giữ trạng thái này từ trước DRY_RUN cuối đến sau VERIFY_EMPTY.
2. Dùng một kết nối quản trị riêng có đủ quyền xem metadata, không retry, không tự nối lại, không transaction bên ngoài. Không chạy một phần batch. Chỉ sau phê duyệt tương ứng mới dùng ba chế độ dưới đây.
3. Nếu có sai khác, không nới guard để vượt kiểm tra. Nếu timeout, hủy batch, mất kết nối hoặc không nhận kết quả, dừng và nhờ DBA kiểm tra tình trạng giao dịch. Không tự chạy lại DML.
4. Sau RESET_COMMITTED, đóng kết nối và mở kết nối vật lý mới tới cùng đích. Dùng bản mặc định, chỉ đổi mode sang VERIFY_EMPTY và nhập schema hash của DRY_RUN đã duyệt. Cần EMPTY_VERIFIED, đúng digest và cả sáu số 0. SPID có thể tái sử dụng. Chưa mở lại nguồn ghi khi chưa xác minh xong.

| Mode | Nhánh bình thường khi điều kiện đạt |
|---|---|
| DRY_RUN mặc định | @Write=0, không mở transaction, không yêu cầu TABLOCKX, thoát vòng trước mọi DELETE, bỏ qua COMMIT. Chỉ đọc, trả hai hash để review. |
| EXECUTE | Phải đọc lại toàn batch, đặt mode, xác nhận đúng cụm ở 52002 và nhập hai hash dạng 0x… sau phê duyệt. Mở transaction, lấy đủ 6 khóa, kiểm tra lại đích, metadata, dữ liệu, hash. Chỉ pass 0 có DML. Mỗi DELETE được kiểm @@ROWCOUNT ngay sau đó theo thứ tự 0,0,0,0,1,2. Pass 1 kiểm lại metadata, hash và 6 số 0, đặt cờ, BREAK. Chỉ COMMIT khi @Write=1, @Pass=1, @EmptyVerified=1, XACT_STATE()=1 và @@TRANCOUNT=1. |
| VERIFY_EMPTY | @Write=0, phê duyệt trống và hash schema đã duyệt. Chỉ đọc, kiểm metadata và 6 số 0, BREAK trước kiểm tra 3 dòng ban đầu và trước mọi DML. |

Không có nhánh bình thường nào tới COMMIT khi một bảng còn dữ liệu trong phạm vi nhìn thấy và các khóa còn hiệu lực. Kiểm tra trước COMMIT và kiểm tra sau COMMIT là hai mốc khác nhau. XACT_ABORT ON, TRY/CATCH, rollback khi XACT_STATE khác 0 và THROW lại. Không hứa CATCH xử lý được lỗi bind/biên dịch, timeout hoặc ngắt client. Sau COMMIT không có rollback giao dịch.

## 6. Kiểm thử tĩnh và giới hạn còn lại

- Kiểm tra cú pháp ngoại tuyến bằng Microsoft ScriptDom TSql160Parser trên khối gốc và bản đề xuất. Không gửi câu lệnh tới SQL Server. Đối chiếu literal VALUES với phụ lục preflight, kiểm đường đi tới DML/COMMIT và vị trí @@ROWCOUNT. Kết quả cụ thể ở phần ghi nhận cuối.
- 52000–52007 chặn sai session, mode, quyền và đích. 52008–52010, 52023–52026 chặn sai baseline. 52011–52014 chặn sai hash, count hoặc dữ liệu. 52015–52022 chặn sai trạng thái giao dịch và số dòng tác động. Lỗi gốc SQL Server có thể xảy ra trước THROW tùy thời điểm bind/kiểm quyền.
- **Tồn tại T01** — Hash dữ liệu chỉ gồm khóa và quan hệ sở hữu, không gồm nội dung hồ sơ, không chứng minh ba hàng hiện tại chính là các hàng ở lần preflight gốc. Nếu nghi ngờ thay đổi, dừng để đối chiếu độc lập.
- **Tồn tại T02** — Chưa kiểm thử khả năng nhìn thấy toàn bộ metadata, quyền DML, SQL binding, timeout, deadlock, rollback hoặc chế độ đọc trên máy chủ. Thiếu quyền có thể che khuất metadata. Không tự đổi quyền. Không coi parser là kiểm thử tích hợp.
- **Tồn tại T03** — Không kiểm soát được các tiến trình ngoài batch. Không có xác minh trực tiếp backup/restore trong lượt này. Việc chấp nhận mất dữ liệu không thay thế phê duyệt chạy. Không có cơ chế khôi phục sau commit trong script. Việc đóng băng ghi và xác nhận kết nối mới là trách nhiệm vận hành.
- **Tồn tại T04** — Phạm vi hash còn giới hạn như mục 4. Không triển khai migration SessionVersion, không xử lý JWT, OTP RAM hoặc seed.

## 7. Batch độc lập đề xuất · chỉ để review

Vị trí dự kiến `database/scripts/phase-9a2-reset-development-data.sql`. Không tạo file hoặc thư mục. Giữ nguyên DRY_RUN.

```sql
-- LongBio Development | One batch | Review entire batch before changing any setting.
-- Never run selected lines. Disable automatic reconnect/retry. Use a dedicated connection.
-- Do not use this batch on a shared connection. No USE or GO directives.
DECLARE @Mode varchar(128) = 'DRY_RUN'; -- DRY_RUN | EXECUTE | VERIFY_EMPTY
DECLARE @Approval nvarchar(256) = N''; -- leave blank for both read-only modes
DECLARE @ReviewedSchema varbinary(max) = NULL; -- 0x... from reviewed DRY_RUN
DECLARE @ReviewedRows varbinary(max) = NULL;   -- 0x... from reviewed DRY_RUN

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 52000, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET ROWCOUNT 0;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF @Mode IS NULL OR DATALENGTH(@Mode)<>LEN(@Mode) OR @Mode COLLATE Latin1_General_100_BIN2
    NOT IN ('DRY_RUN','EXECUTE','VERIFY_EMPTY')
    THROW 52001, 'Invalid mode.', 1;

DECLARE @Write bit = CASE WHEN @Mode = 'EXECUTE' THEN 1 ELSE 0 END;
IF @Write = 1 AND (
    ISNULL(@Approval,N'') COLLATE Latin1_General_100_BIN2 <> N'RESET BioBookingDB DEV 3 ROWS'
    OR DATALENGTH(@Approval)<>DATALENGTH(N'RESET BioBookingDB DEV 3 ROWS')
    OR DATALENGTH(@ReviewedRows) <> 32 OR @ReviewedRows IS NULL
    OR DATALENGTH(@ReviewedSchema) <> 32 OR @ReviewedSchema IS NULL
)
    THROW 52002, 'Explicit approval and both reviewed SHA-256 values required.', 1;
IF @Write = 0 AND ISNULL(DATALENGTH(@Approval),0) <> 0
    THROW 52003, 'Clear approval for read-only checks.', 1;
IF @Mode = 'VERIFY_EMPTY' AND ISNULL(DATALENGTH(@ReviewedSchema),0) <> 32
    THROW 52004, 'Supply the original reviewed schema hash.', 1;

DECLARE @ServerHash varbinary(32) = HASHBYTES('SHA2_256',
    CONVERT(nvarchar(128), SERVERPROPERTY('ServerName')));
IF DB_NAME() COLLATE Latin1_General_100_BIN2 <> N'BioBookingDB'
    OR ISNULL(CONVERT(nvarchar(128), SERVERPROPERTY('InstanceName')),N'')
       COLLATE Latin1_General_100_BIN2 <> N'SQLEXPRESS'
    OR @ServerHash IS NULL
    OR @ServerHash <> 0x455B0DA52AF2A42463AABC1477707DA09443D593E2A90DE8186423B25609D209
    OR NOT EXISTS (
        SELECT 1 FROM sys.database_recovery_status r
        JOIN sys.databases d ON d.database_id = r.database_id
        WHERE r.database_id = DB_ID() AND d.state = 0 AND d.is_read_only = 0
          AND r.database_guid = '307CDBB5-6E4E-4FC9-9525-95686145FAFB'
          AND r.family_guid = '0E45ECF5-7B99-4FC5-9B7E-D24615979588'
    )
    THROW 52005, 'Target mismatch or metadata unavailable.', 1;
IF ISNULL(HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','VIEW DEFINITION'),0) <> 1
    THROW 52006, 'Database metadata must be visible.', 1;

DECLARE @Pass int = 0, @SchemaHash varbinary(32), @RowsHash varbinary(32);
DECLARE @Bookings bigint,
        @Availabilities bigint,
        @Services bigint,
        @PasswordResetTokens bigint,
        @Profiles bigint,
        @Accounts bigint;

DECLARE @EmptyVerified bit=0;
BEGIN TRY
    -- Check names and physical objects before accessing any application rows.
    IF (SELECT COUNT_BIG(*) FROM sys.tables WHERE is_ms_shipped = 0) <> 6
       OR EXISTS (
          SELECT CONVERT(varbinary(max),expected.tbl),expected.oid FROM (VALUES
            (N'Accounts',901578250),(N'Profiles',1045578763),
            (N'Services',1205579333),(N'Bookings',1509580416),
            (N'Availabilities',1349579846),(N'PasswordResetTokens',1845581613)
          ) AS expected(tbl,oid)
          EXCEPT
          SELECT CONVERT(varbinary(max),name),object_id
          FROM sys.tables WHERE SCHEMA_NAME(schema_id) COLLATE Latin1_General_100_BIN2=N'dbo' AND is_ms_shipped = 0
       )
       OR EXISTS (
          SELECT 1 FROM sys.tables WHERE is_ms_shipped = 0
          AND (temporal_type <> 0 OR is_memory_optimized = 1 OR is_replicated = 1
               OR is_tracked_by_cdc = 1 OR ledger_type <> 0)
       )
       OR EXISTS (SELECT 1 FROM sys.security_predicates)
        THROW 52007, 'Unexpected tables, objects, policies or tracking.', 1;

    IF @Write = 1
    BEGIN
        BEGIN TRANSACTION;
        -- Lock all six targets before authoritative checks. No writes yet.
        SELECT @Bookings = COUNT_BIG(*) FROM dbo.Bookings WITH (TABLOCKX,HOLDLOCK);
        SELECT @Availabilities = COUNT_BIG(*) FROM dbo.Availabilities WITH (TABLOCKX,HOLDLOCK);
        SELECT @Services = COUNT_BIG(*) FROM dbo.Services WITH (TABLOCKX,HOLDLOCK);
        SELECT @PasswordResetTokens = COUNT_BIG(*) FROM dbo.PasswordResetTokens WITH (TABLOCKX,HOLDLOCK);
        SELECT @Profiles = COUNT_BIG(*) FROM dbo.Profiles WITH (TABLOCKX,HOLDLOCK);
        SELECT @Accounts = COUNT_BIG(*) FROM dbo.Accounts WITH (TABLOCKX,HOLDLOCK);
    END;

    -- One pass for read-only modes. In EXECUTE repeat every check after deletion.
    WHILE @Pass <= 1
    BEGIN
        -- Revalidate after locking and before commit, even if the first check passed.
        SET @ServerHash=HASHBYTES('SHA2_256',CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')));
        IF DB_NAME() COLLATE Latin1_General_100_BIN2 <> N'BioBookingDB'
            OR ISNULL(CONVERT(nvarchar(128), SERVERPROPERTY('InstanceName')),N'')
               COLLATE Latin1_General_100_BIN2 <> N'SQLEXPRESS'
            OR @ServerHash IS NULL
            OR @ServerHash <> 0x455B0DA52AF2A42463AABC1477707DA09443D593E2A90DE8186423B25609D209
            OR NOT EXISTS (
                SELECT 1 FROM sys.database_recovery_status r
                JOIN sys.databases d ON d.database_id = r.database_id
                WHERE r.database_id = DB_ID() AND d.state = 0 AND d.is_read_only = 0
                  AND r.database_guid = '307CDBB5-6E4E-4FC9-9525-95686145FAFB'
                  AND r.family_guid = '0E45ECF5-7B99-4FC5-9B7E-D24615979588'
            )
            THROW 52005, 'Target mismatch or metadata unavailable.', 1;
        IF ISNULL(HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','VIEW DEFINITION'),0) <> 1
            THROW 52006, 'Database metadata must be visible.', 1;
            IF (SELECT COUNT_BIG(*) FROM sys.tables WHERE is_ms_shipped = 0) <> 6
               OR EXISTS (
                  SELECT CONVERT(varbinary(max),expected.tbl),expected.oid FROM (VALUES
                    (N'Accounts',901578250),(N'Profiles',1045578763),
                    (N'Services',1205579333),(N'Bookings',1509580416),
                    (N'Availabilities',1349579846),(N'PasswordResetTokens',1845581613)
                  ) AS expected(tbl,oid)
                  EXCEPT
                  SELECT CONVERT(varbinary(max),name),object_id
                  FROM sys.tables WHERE SCHEMA_NAME(schema_id) COLLATE Latin1_General_100_BIN2=N'dbo' AND is_ms_shipped = 0
               )
               OR EXISTS (
                  SELECT 1 FROM sys.tables WHERE is_ms_shipped = 0
                  AND (temporal_type <> 0 OR is_memory_optimized = 1 OR is_replicated = 1
                       OR is_tracked_by_cdc = 1 OR ledger_type <> 0)
               )
               OR EXISTS (SELECT 1 FROM sys.security_predicates)
                THROW 52007, 'Unexpected tables, objects, policies or tracking.', 1;
        IF (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) <> 6
           OR ISNULL(OBJECT_ID(N'dbo.Accounts',N'U'),0) <> 901578250
           OR ISNULL(OBJECT_ID(N'dbo.Profiles',N'U'),0) <> 1045578763
           OR ISNULL(OBJECT_ID(N'dbo.Services',N'U'),0) <> 1205579333
           OR ISNULL(OBJECT_ID(N'dbo.Bookings',N'U'),0) <> 1509580416
           OR ISNULL(OBJECT_ID(N'dbo.Availabilities',N'U'),0) <> 1349579846
           OR ISNULL(OBJECT_ID(N'dbo.PasswordResetTokens',N'U'),0) <> 1845581613
           OR EXISTS (SELECT 1 FROM sys.triggers WHERE is_ms_shipped = 0)
           OR EXISTS (SELECT 1 FROM sys.security_predicates)
           OR EXISTS (SELECT 1 FROM sys.sequences WHERE is_ms_shipped = 0)
           OR EXISTS (SELECT 1 FROM sys.columns WHERE object_id = 901578250
                      AND name = N'SessionVersion')
           OR EXISTS (
              SELECT 1 FROM sys.tables t JOIN sys.columns c ON c.object_id=t.object_id
              WHERE t.is_ms_shipped=0 AND (c.is_identity=1 OR c.is_computed=1)
           )
           OR EXISTS (
              SELECT 1 FROM sys.tables t JOIN sys.columns c ON c.object_id=t.object_id
              WHERE t.is_ms_shipped=0 GROUP BY t.object_id
              HAVING COUNT(*) <> CASE t.object_id
                  WHEN 901578250 THEN 8 WHEN 1045578763 THEN 13
                  WHEN 1205579333 THEN 9 WHEN 1509580416 THEN 12
                  WHEN 1349579846 THEN 7 WHEN 1845581613 THEN 6 ELSE -1 END
           )
            THROW 52008, 'Unexpected schema, identity, trigger or policy.', 1;

        IF (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_ms_shipped=0) <> 6
           OR (SELECT COUNT(*) FROM sys.foreign_key_columns k JOIN sys.foreign_keys f
               ON k.constraint_object_id=f.object_id WHERE f.is_ms_shipped=0) <> 7
            THROW 52009, 'Foreign key count mismatch.', 1;
        IF (SELECT COUNT(*) FROM sys.check_constraints WHERE is_ms_shipped=0) <> 11
           OR EXISTS (SELECT 1 FROM sys.check_constraints WHERE is_ms_shipped=0
                      AND (is_disabled=1 OR is_not_trusted=1 OR definition IS NULL))
           OR (SELECT COUNT(*) FROM sys.default_constraints WHERE is_ms_shipped=0) <> 19
           OR EXISTS (SELECT 1 FROM sys.default_constraints
                      WHERE is_ms_shipped=0 AND definition IS NULL)
           OR NOT EXISTS (
              SELECT 1 FROM sys.tables t JOIN sys.indexes i ON i.object_id=t.object_id
              WHERE t.is_ms_shipped=0 AND i.index_id>0
              HAVING COUNT(*)=17 AND SUM(CONVERT(int,i.is_primary_key))=6
                 AND SUM(CONVERT(int,i.is_unique_constraint))=5
                 AND SUM(CONVERT(int,i.is_unique))=12 AND MAX(CONVERT(int,i.is_disabled))=0
           )
            THROW 52010, 'Index or constraint mismatch.', 1;
        IF (SELECT COUNT(*) FROM sys.index_columns k JOIN sys.tables t
            ON t.object_id=k.object_id WHERE t.is_ms_shipped=0) <> 21
            THROW 52024, 'Unexpected index column count.', 1;
        -- Fixed cardinalities plus distinct expected rows make EXCEPT a full set check.
        IF EXISTS (
            SELECT CONVERT(varbinary(max),e.tbl),
                   e.pos,
                   CONVERT(varbinary(max),e.col),
                   CONVERT(varbinary(max),e.typ),
                   e.bytes,
                   e.sc,
                   e.nul
            FROM (VALUES
                (N'Accounts',1,N'Id',N'uniqueidentifier',16,0,0),
                (N'Accounts',2,N'Email',N'nvarchar',510,0,0),
                (N'Accounts',3,N'PasswordHash',N'nvarchar',510,0,1),
                (N'Accounts',4,N'GoogleId',N'nvarchar',510,0,1),
                (N'Accounts',5,N'FullName',N'nvarchar',300,0,0),
                (N'Accounts',6,N'Role',N'nvarchar',40,0,0),
                (N'Accounts',7,N'IsActive',N'bit',1,0,0),
                (N'Accounts',8,N'CreatedAt',N'datetime2',8,7,0),
                (N'Availabilities',1,N'Id',N'uniqueidentifier',16,0,0),
                (N'Availabilities',2,N'ProfileId',N'uniqueidentifier',16,0,0),
                (N'Availabilities',3,N'DayOfWeek',N'tinyint',1,0,0),
                (N'Availabilities',4,N'StartTime',N'time',5,7,0),
                (N'Availabilities',5,N'EndTime',N'time',5,7,0),
                (N'Availabilities',6,N'SlotInterval',N'int',4,0,0),
                (N'Availabilities',7,N'IsDayOff',N'bit',1,0,0),
                (N'Bookings',1,N'Id',N'uniqueidentifier',16,0,0),
                (N'Bookings',2,N'ProfileId',N'uniqueidentifier',16,0,0),
                (N'Bookings',3,N'ServiceId',N'uniqueidentifier',16,0,0),
                (N'Bookings',4,N'CustomerName',N'nvarchar',300,0,0),
                (N'Bookings',5,N'CustomerPhone',N'varchar',20,0,0),
                (N'Bookings',6,N'CustomerNote',N'nvarchar',2000,0,1),
                (N'Bookings',7,N'BookingDate',N'date',3,0,0),
                (N'Bookings',8,N'StartTime',N'time',5,7,0),
                (N'Bookings',9,N'TotalPrice',N'int',4,0,0),
                (N'Bookings',10,N'DurationMinutes',N'int',4,0,0),
                (N'Bookings',11,N'Status',N'varchar',20,0,0),
                (N'Bookings',12,N'CreatedAt',N'datetime2',8,7,0),
                (N'PasswordResetTokens',1,N'Id',N'uniqueidentifier',16,0,0),
                (N'PasswordResetTokens',2,N'AccountId',N'uniqueidentifier',16,0,0),
                (N'PasswordResetTokens',3,N'TokenHash',N'nvarchar',256,0,0),
                (N'PasswordResetTokens',4,N'ExpiresAt',N'datetime2',8,7,0),
                (N'PasswordResetTokens',5,N'UsedAt',N'datetime2',8,7,1),
                (N'PasswordResetTokens',6,N'CreatedAt',N'datetime2',8,7,0),
                (N'Profiles',1,N'Id',N'uniqueidentifier',16,0,0),
                (N'Profiles',2,N'AccountId',N'uniqueidentifier',16,0,0),
                (N'Profiles',3,N'Slug',N'varchar',100,0,0),
                (N'Profiles',4,N'ShopName',N'nvarchar',400,0,0),
                (N'Profiles',5,N'Bio',N'nvarchar',2000,0,1),
                (N'Profiles',6,N'AvatarUrl',N'nvarchar',1000,0,1),
                (N'Profiles',7,N'Address',N'nvarchar',1000,0,1),
                (N'Profiles',8,N'Phone',N'varchar',20,0,1),
                (N'Profiles',9,N'ZaloUrl',N'nvarchar',1000,0,1),
                (N'Profiles',10,N'FacebookUrl',N'nvarchar',1000,0,1),
                (N'Profiles',11,N'ThemeColor',N'varchar',30,0,0),
                (N'Profiles',12,N'IsPro',N'bit',1,0,0),
                (N'Profiles',13,N'CreatedAt',N'datetime2',8,7,0),
                (N'Services',1,N'Id',N'uniqueidentifier',16,0,0),
                (N'Services',2,N'ProfileId',N'uniqueidentifier',16,0,0),
                (N'Services',3,N'Name',N'nvarchar',400,0,0),
                (N'Services',4,N'Description',N'nvarchar',2000,0,1),
                (N'Services',5,N'Price',N'int',4,0,0),
                (N'Services',6,N'DurationMinutes',N'int',4,0,0),
                (N'Services',7,N'ImageUrl',N'nvarchar',1000,0,1),
                (N'Services',8,N'IsActive',N'bit',1,0,0),
                (N'Services',9,N'CreatedAt',N'datetime2',8,7,0)
            ) AS e(tbl,pos,col,typ,bytes,sc,nul)
            EXCEPT
            SELECT CONVERT(varbinary(max),t.name),
                   ROW_NUMBER() OVER (PARTITION BY t.object_id ORDER BY c.column_id),
                   CONVERT(varbinary(max),c.name),
                   CONVERT(varbinary(max),ty.name),
                   c.max_length,
                   c.scale,
                   c.is_nullable
            FROM sys.tables t JOIN sys.columns c ON c.object_id=t.object_id
            JOIN sys.types ty ON ty.user_type_id=c.user_type_id
            WHERE t.is_ms_shipped=0 AND ty.is_user_defined=0
              AND c.is_identity=0 AND c.is_computed=0
              AND ((ty.name IN (N'varchar',N'nvarchar')
                    AND c.collation_name=N'SQL_Latin1_General_CP1_CI_AS')
                   OR (ty.name NOT IN (N'varchar',N'nvarchar') AND c.collation_name IS NULL))
        )
            THROW 52023, 'Column baseline mismatch.', 1;
        IF EXISTS (
            SELECT CONVERT(varbinary(max),e.fk),
                   e.seq,
                   CONVERT(varbinary(max),e.childTable),
                   CONVERT(varbinary(max),e.childCol),
                   CONVERT(varbinary(max),e.parentTable),
                   CONVERT(varbinary(max),e.parentCol),
                   e.delAction
            FROM (VALUES
                (N'FK_Availabilities_Profiles',1,N'Availabilities',N'ProfileId',N'Profiles',N'Id',0),
                (N'FK_Bookings_Profiles',1,N'Bookings',N'ProfileId',N'Profiles',N'Id',0),
                (N'FK_Bookings_Services',1,N'Bookings',N'ServiceId',N'Services',N'Id',0),
                (N'FK_Bookings_Services',2,N'Bookings',N'ProfileId',N'Services',N'ProfileId',0),
                (N'FK_PasswordResetTokens_Accounts',1,N'PasswordResetTokens',N'AccountId',N'Accounts',N'Id',1),
                (N'FK_Profiles_Accounts',1,N'Profiles',N'AccountId',N'Accounts',N'Id',0),
                (N'FK_Services_Profiles',1,N'Services',N'ProfileId',N'Profiles',N'Id',0)
            ) AS e(fk,seq,childTable,childCol,parentTable,parentCol,delAction)
            EXCEPT
            SELECT CONVERT(varbinary(max),f.name),
                   k.constraint_column_id,
                   CONVERT(varbinary(max),OBJECT_NAME(k.parent_object_id)),
                   CONVERT(varbinary(max),COL_NAME(k.parent_object_id,k.parent_column_id)),
                   CONVERT(varbinary(max),OBJECT_NAME(k.referenced_object_id)),
                   CONVERT(varbinary(max),COL_NAME(k.referenced_object_id,k.referenced_column_id)),
                   f.delete_referential_action
            FROM sys.foreign_keys f JOIN sys.foreign_key_columns k ON f.object_id=k.constraint_object_id
            WHERE f.is_ms_shipped=0 AND f.is_disabled=0 AND f.is_not_trusted=0
              AND f.update_referential_action=0
        )
            THROW 52009, 'Foreign key mismatch.', 1;
        IF EXISTS (
            SELECT CONVERT(varbinary(max),e.tbl),
                   CONVERT(varbinary(max),e.kind),
                   CONVERT(varbinary(max),e.idx),
                   e.pos,
                   CONVERT(varbinary(max),e.col),
                   CONVERT(varbinary(max),e.filt)
            FROM (VALUES
                (N'Accounts',N'PK',N'PK__Accounts__3214EC072A087EF9',1,N'Id',N''),
                (N'Accounts',N'UQ',N'UQ__Accounts__A9D10534011B262C',1,N'Email',N''),
                (N'Accounts',N'UX',N'UX_Accounts_GoogleId',1,N'GoogleId',N'([GoogleId] IS NOT NULL)'),
                (N'Availabilities',N'PK',N'PK__Availabi__3214EC074A3A6EE7',1,N'Id',N''),
                (N'Availabilities',N'UQ',N'UQ_Availabilities_Profile_Day',1,N'ProfileId',N''),
                (N'Availabilities',N'UQ',N'UQ_Availabilities_Profile_Day',2,N'DayOfWeek',N''),
                (N'Availabilities',N'IX',N'IX_Availabilities_ProfileId',1,N'ProfileId',N''),
                (N'Bookings',N'PK',N'PK__Bookings__3214EC07ED93E260',1,N'Id',N''),
                (N'Bookings',N'IX',N'IX_Bookings_Profile_Date_Status',1,N'ProfileId',N''),
                (N'Bookings',N'IX',N'IX_Bookings_Profile_Date_Status',2,N'BookingDate',N''),
                (N'Bookings',N'IX',N'IX_Bookings_Profile_Date_Status',3,N'Status',N''),
                (N'Bookings',N'IX',N'IX_Bookings_ServiceId',1,N'ServiceId',N''),
                (N'PasswordResetTokens',N'PK',N'PK__Password__3214EC07950A38B5',1,N'Id',N''),
                (N'PasswordResetTokens',N'IX',N'IX_PasswordResetTokens_TokenHash',1,N'TokenHash',N''),
                (N'Profiles',N'PK',N'PK__Profiles__3214EC0702177F71',1,N'Id',N''),
                (N'Profiles',N'UQ',N'UQ__Profiles__BC7B5FB64BEF8D51',1,N'Slug',N''),
                (N'Profiles',N'UQ',N'UQ__Profiles__349DA5A73053DF77',1,N'AccountId',N''),
                (N'Services',N'PK',N'PK__Services__3214EC07898B6811',1,N'Id',N''),
                (N'Services',N'UQ',N'UQ_Services_Id_Profile',1,N'Id',N''),
                (N'Services',N'UQ',N'UQ_Services_Id_Profile',2,N'ProfileId',N''),
                (N'Services',N'IX',N'IX_Services_ProfileId',1,N'ProfileId',N'')
            ) AS e(tbl,kind,idx,pos,col,filt)
            EXCEPT
            SELECT CONVERT(varbinary(max),t.name),
                   CONVERT(varbinary(max),CASE WHEN i.is_primary_key=1 THEN N'PK' WHEN i.is_unique_constraint=1 THEN N'UQ'
                        WHEN i.is_unique=1 THEN N'UX' ELSE N'IX' END),
                   CONVERT(varbinary(max),i.name),
                   k.key_ordinal,
                   CONVERT(varbinary(max),c.name),
                   CONVERT(varbinary(max),COALESCE(i.filter_definition,N''))
            FROM sys.tables t JOIN sys.indexes i ON i.object_id=t.object_id
            JOIN sys.index_columns k ON k.object_id=i.object_id AND k.index_id=i.index_id
            JOIN sys.columns c ON c.object_id=k.object_id AND c.column_id=k.column_id
            LEFT JOIN sys.key_constraints kc ON kc.parent_object_id=t.object_id
                AND kc.unique_index_id=i.index_id
            WHERE t.is_ms_shipped=0 AND i.is_disabled=0 AND i.is_hypothetical=0
              AND k.is_descending_key=0 AND k.is_included_column=0
              AND i.type=CASE WHEN i.is_primary_key=1 THEN 1 ELSE 2 END
              AND i.has_filter=CASE WHEN i.filter_definition IS NULL THEN 0 ELSE 1 END
              AND ((i.is_primary_key=0 AND i.is_unique_constraint=0 AND kc.object_id IS NULL)
                   OR (i.is_unique=1 AND CONVERT(varbinary(max),kc.name)=CONVERT(varbinary(max),i.name)
                       AND ((kc.type='PK' AND i.is_primary_key=1)
                         OR (kc.type='UQ' AND i.is_unique_constraint=1))))
        )
            THROW 52024, 'Index, key constraint or filter mismatch.', 1;
        IF EXISTS (
            SELECT CONVERT(varbinary(max),e.tbl),
                   CONVERT(varbinary(max),e.ck),
                   CONVERT(varbinary(max),e.expr)
            FROM (VALUES
                (N'Accounts',N'CK_Accounts_Role',N'([Role]=''admin'' OR [Role]=''owner'')'),
                (N'Availabilities',N'CK_Availabilities_Day',N'([DayOfWeek]>=(0) AND [DayOfWeek]<=(6))'),
                (N'Availabilities',N'CK_Availabilities_Interval',N'([SlotInterval]>(0))'),
                (N'Availabilities',N'CK_Availabilities_Time',N'([IsDayOff]=(1) OR [StartTime]<[EndTime])'),
                (N'Bookings',N'CK_Bookings_Customer',N'(len(ltrim(rtrim([CustomerName])))>(0) AND (len(ltrim(rtrim([CustomerPhone])))>=(8) AND len(ltrim(rtrim([CustomerPhone])))<=(20)))'),
                (N'Bookings',N'CK_Bookings_Duration',N'([DurationMinutes]>(0))'),
                (N'Bookings',N'CK_Bookings_Price',N'([TotalPrice]>=(0))'),
                (N'Bookings',N'CK_Bookings_Status',N'([Status]=''cancelled'' OR [Status]=''completed'' OR [Status]=''confirmed'' OR [Status]=''pending'')'),
                (N'Profiles',N'CK_Profiles_Slug',N'(NOT [Slug] like ''%[^a-z0-9-]%'' AND len([Slug])>(0))'),
                (N'Services',N'CK_Services_Duration',N'([DurationMinutes]>(0))'),
                (N'Services',N'CK_Services_Price',N'([Price]>=(0))')
            ) AS e(tbl,ck,expr)
            EXCEPT
            SELECT CONVERT(varbinary(max),OBJECT_NAME(h.parent_object_id)),
                   CONVERT(varbinary(max),h.name),
                   CONVERT(varbinary(max),h.definition)
            FROM sys.check_constraints h
            WHERE h.is_ms_shipped=0 AND h.is_disabled=0 AND h.is_not_trusted=0
        )
            THROW 52025, 'CHECK definition mismatch.', 1;
        IF EXISTS (
            SELECT CONVERT(varbinary(max),e.tbl),
                   CONVERT(varbinary(max),e.col),
                   CONVERT(varbinary(max),e.df),
                   CONVERT(varbinary(max),e.expr)
            FROM (VALUES
                (N'Accounts',N'CreatedAt',N'DF__Accounts__Create__3C69FB99',N'(sysutcdatetime())'),
                (N'Accounts',N'Id',N'DF__Accounts__Id__398D8EEE',N'(newid())'),
                (N'Accounts',N'IsActive',N'DF__Accounts__IsActi__3B75D760',N'((1))'),
                (N'Accounts',N'Role',N'DF__Accounts__Role__3A81B327',N'(''owner'')'),
                (N'Availabilities',N'Id',N'DF__Availabiliti__Id__534D60F1',N'(newid())'),
                (N'Availabilities',N'IsDayOff',N'DF__Availabil__IsDay__5535A963',N'((0))'),
                (N'Availabilities',N'SlotInterval',N'DF__Availabil__SlotI__5441852A',N'((60))'),
                (N'Bookings',N'CreatedAt',N'DF__Bookings__Create__5DCAEF64',N'(sysutcdatetime())'),
                (N'Bookings',N'Id',N'DF__Bookings__Id__5BE2A6F2',N'(newid())'),
                (N'Bookings',N'Status',N'DF__Bookings__Status__5CD6CB2B',N'(''pending'')'),
                (N'PasswordResetTokens',N'CreatedAt',N'DF__PasswordR__Creat__70DDC3D8',N'(sysutcdatetime())'),
                (N'PasswordResetTokens',N'Id',N'DF__PasswordRese__Id__6FE99F9F',N'(newid())'),
                (N'Profiles',N'CreatedAt',N'DF__Profiles__Create__44FF419A',N'(sysutcdatetime())'),
                (N'Profiles',N'Id',N'DF__Profiles__Id__4222D4EF',N'(newid())'),
                (N'Profiles',N'IsPro',N'DF__Profiles__IsPro__440B1D61',N'((0))'),
                (N'Profiles',N'ThemeColor',N'DF__Profiles__ThemeC__4316F928',N'(''pink'')'),
                (N'Services',N'CreatedAt',N'DF__Services__Create__4CA06362',N'(sysutcdatetime())'),
                (N'Services',N'Id',N'DF__Services__Id__4AB81AF0',N'(newid())'),
                (N'Services',N'IsActive',N'DF__Services__IsActi__4BAC3F29',N'((1))')
            ) AS e(tbl,col,df,expr)
            EXCEPT
            SELECT CONVERT(varbinary(max),OBJECT_NAME(d.parent_object_id)),
                   CONVERT(varbinary(max),c.name),
                   CONVERT(varbinary(max),d.name),
                   CONVERT(varbinary(max),d.definition)
            FROM sys.default_constraints d JOIN sys.columns c
              ON c.object_id=d.parent_object_id AND c.column_id=d.parent_column_id
             AND c.default_object_id=d.object_id WHERE d.is_ms_shipped=0
        )
            THROW 52026, 'DEFAULT definition or binding mismatch.', 1;

        -- Stable catalog projection. Never includes account values or index statistics.
        SELECT @SchemaHash = HASHBYTES('SHA2_256', (
            SELECT t.object_id,t.name,t.schema_id,SCHEMA_NAME(t.schema_id) AS schema_name,t.modify_date,
                      t.temporal_type,t.is_memory_optimized,t.is_replicated,t.is_tracked_by_cdc,t.ledger_type,
              (SELECT c.column_id,c.name,c.system_type_id,c.user_type_id,TYPE_NAME(c.user_type_id) AS type_name,c.max_length,c.precision,c.scale,
                      c.is_nullable,c.collation_name,c.default_object_id,c.is_identity,c.is_computed,
                      c.is_sparse,c.is_hidden,c.is_masked,c.generated_always_type,c.encryption_type,c.is_rowguidcol
               FROM sys.columns c WHERE c.object_id=t.object_id
               ORDER BY c.column_id FOR JSON PATH, INCLUDE_NULL_VALUES) AS cols,
              (SELECT i.index_id,i.name,i.type,i.is_unique,i.is_primary_key,
                      i.is_unique_constraint,i.is_disabled,i.filter_definition,i.has_filter,i.data_space_id,i.fill_factor,
                      i.is_padded,i.ignore_dup_key,i.allow_row_locks,i.allow_page_locks,i.is_hypothetical,
                      kc.name AS constraint_name,kc.type AS constraint_kind,kc.object_id AS constraint_id,
                      k.partition_ordinal,k.index_column_id,k.column_id,k.key_ordinal,k.is_descending_key,k.is_included_column
               FROM sys.indexes i JOIN sys.index_columns k
                 ON k.object_id=i.object_id AND k.index_id=i.index_id
               LEFT JOIN sys.key_constraints kc ON kc.parent_object_id=i.object_id AND kc.unique_index_id=i.index_id
               WHERE i.object_id=t.object_id
               ORDER BY i.index_id,k.index_column_id FOR JSON PATH, INCLUDE_NULL_VALUES) AS idx,
              (SELECT f.object_id,f.name,f.referenced_object_id,f.delete_referential_action,
                      f.key_index_id,f.is_not_for_replication,f.update_referential_action,f.is_disabled,f.is_not_trusted,
                      k.constraint_column_id,k.parent_column_id,k.referenced_column_id
               FROM sys.foreign_keys f JOIN sys.foreign_key_columns k
                 ON k.constraint_object_id=f.object_id
               WHERE f.parent_object_id=t.object_id
               ORDER BY f.object_id,k.constraint_column_id FOR JSON PATH) AS fks,
              (SELECT d.object_id,d.name,d.parent_column_id,d.definition
               FROM sys.default_constraints d WHERE d.parent_object_id=t.object_id
               ORDER BY d.object_id FOR JSON PATH) AS defaultsList,
              (SELECT h.object_id,h.name,h.parent_column_id,h.is_not_for_replication,h.definition,h.is_disabled,h.is_not_trusted
               FROM sys.check_constraints h WHERE h.parent_object_id=t.object_id
               ORDER BY h.object_id FOR JSON PATH) AS checksList
            FROM sys.tables t WHERE t.is_ms_shipped=0
            ORDER BY t.object_id FOR JSON PATH
        ));
        IF @SchemaHash IS NULL OR (@Mode <> 'DRY_RUN' AND @SchemaHash <> @ReviewedSchema)
            THROW 52011, 'Metadata hash mismatch.', 1;

        SELECT @Bookings = COUNT_BIG(*) FROM dbo.Bookings;
        SELECT @Availabilities = COUNT_BIG(*) FROM dbo.Availabilities;
        SELECT @Services = COUNT_BIG(*) FROM dbo.Services;
        SELECT @PasswordResetTokens = COUNT_BIG(*) FROM dbo.PasswordResetTokens;
        SELECT @Profiles = COUNT_BIG(*) FROM dbo.Profiles;
        SELECT @Accounts = COUNT_BIG(*) FROM dbo.Accounts;
        IF @Pass = 1 OR @Mode = 'VERIFY_EMPTY'
        BEGIN
            IF @Bookings <> 0 OR @Availabilities <> 0 OR @Services <> 0
               OR @PasswordResetTokens <> 0 OR @Profiles <> 0 OR @Accounts <> 0
                THROW 52012, 'Expected six empty tables.', 1;
            SET @EmptyVerified=1;
            BREAK;
        END;

        IF @Bookings <> 0 OR @Availabilities <> 0 OR @Services <> 0
           OR @PasswordResetTokens <> 0 OR @Profiles <> 1 OR @Accounts <> 2
           OR EXISTS (SELECT 1 FROM dbo.Accounts WHERE Role=N'admin')
           OR (SELECT COUNT_BIG(*) FROM dbo.Profiles p JOIN dbo.Accounts a ON a.Id=p.AccountId) <> 1
           OR (SELECT COUNT_BIG(*) FROM dbo.Accounts WHERE Role COLLATE Latin1_General_100_BIN2=N'owner' AND DATALENGTH(Role)=10 AND IsActive=1) <> 2
            THROW 52013, 'Row counts or account state differ from preflight.', 1;

        -- Compare only the SHA-256 digest of ordered keys and ownership, never output IDs.
        SELECT @RowsHash = HASHBYTES('SHA2_256', (
            SELECT a.Id AS accountKey,p.Id AS profileKey
            FROM dbo.Accounts a LEFT JOIN dbo.Profiles p ON p.AccountId=a.Id
            ORDER BY a.Id,p.Id FOR JSON PATH, INCLUDE_NULL_VALUES
        ));
        IF @RowsHash IS NULL OR (@Write=1 AND @RowsHash <> @ReviewedRows)
            THROW 52014, 'Account/profile keys changed since review.', 1;
        IF @Write=0 BREAK;

        IF ISNULL(@Write,0) <> 1 OR @Pass <> 0 OR @@TRANCOUNT <> 1 OR XACT_STATE() <> 1
            THROW 52015, 'Invalid execution state.', 1;
        DELETE FROM dbo.Bookings WHERE @Write=1 AND @Pass=0;
        IF @@ROWCOUNT <> 0 THROW 52016, 'Unexpected affected rows for Bookings.', 1;
        DELETE FROM dbo.Availabilities WHERE @Write=1 AND @Pass=0;
        IF @@ROWCOUNT <> 0 THROW 52017, 'Unexpected affected rows for Availabilities.', 1;
        DELETE FROM dbo.Services WHERE @Write=1 AND @Pass=0;
        IF @@ROWCOUNT <> 0 THROW 52018, 'Unexpected affected rows for Services.', 1;
        DELETE FROM dbo.PasswordResetTokens WHERE @Write=1 AND @Pass=0;
        IF @@ROWCOUNT <> 0 THROW 52019, 'Unexpected affected rows for PasswordResetTokens.', 1;
        DELETE FROM dbo.Profiles WHERE @Write=1 AND @Pass=0;
        IF @@ROWCOUNT <> 1 THROW 52020, 'Unexpected affected rows for Profiles.', 1;
        DELETE FROM dbo.Accounts WHERE @Write=1 AND @Pass=0;
        IF @@ROWCOUNT <> 2 THROW 52021, 'Unexpected affected rows for Accounts.', 1;
        SET @Pass=1;
    END;

    IF @Write=1
    BEGIN
        IF @EmptyVerified<>1 OR @Pass <> 1 OR XACT_STATE() <> 1 OR @@TRANCOUNT <> 1
            THROW 52022, 'Final validation did not complete.', 1;
        COMMIT TRANSACTION;
    END;

    SELECT CASE WHEN @Write=1 THEN 'RESET_COMMITTED'
                WHEN @Mode='VERIFY_EMPTY' THEN 'EMPTY_VERIFIED'
                ELSE 'DRY_RUN_ONLY' END AS outcome,
           @@SPID AS connection_id, DB_NAME() AS database_name,
           CONVERT(varchar(66),@SchemaHash,1) AS schema_sha256,
           CONVERT(varchar(66),@RowsHash,1) AS reviewed_keys_sha256,
           @Bookings AS Bookings,@Availabilities AS Availabilities,
           @Services AS Services,@PasswordResetTokens AS PasswordResetTokens,
           @Profiles AS Profiles,@Accounts AS Accounts;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
```

## 8. Ghi nhận kiểm tra cuối · READY FOR REVIEW

| Phép kiểm ngoại tuyến | Kết quả |
|---|---|
| ScriptDom TSql160Parser, bản gốc | 262 dòng, 1 batch, 0 lỗi cú pháp |
| Cùng parser, bản đề xuất đọc lại từ Markdown | 515 dòng, 1 batch, 0 lỗi cú pháp |
| Đối chiếu ngược VALUES trong bản lưu với phụ lục preflight | Khớp 55 dòng cột, 7 cặp thuộc 6 FK, 21 vị trí thuộc 17 index gồm 6 PK, 5 UQ, 1 UX riêng và 5 IX, 11 CHECK, 19 DEFAULT |
| Theo cây cú pháp của bản đề xuất | BEGIN TRANSACTION dòng 85 trong nhánh ghi. WHILE dòng 96. Hai BREAK dòng 458 và 476 đều đứng trước DELETE đầu tiên. |
| Sáu cặp DELETE và IF ngay sau | Dòng 480–491, đúng thứ tự và các mốc 0, 0, 0, 0, 1, 2. Dòng 492 chuyển sang hậu kiểm, không có đường retry DML. |
| Cổng cuối | Dòng 457 chỉ đặt cờ sau kiểm rỗng. Dòng 495–499 có một COMMIT duy nhất dưới hai điều kiện. Dòng 513 rollback nếu còn transaction trong CATCH. |
| Kiểm tra phạm vi | Không có DDL, DML khác, EXEC động, chuyển DB, tắt FK/CHECK/trigger hay thay đổi quyền. Không kết nối hoặc chạy SQL ở bất kỳ mode nào. |

Số dòng tính riêng cho khối SQL, từ dòng chú thích đầu tiên. Đây là kết quả review đề xuất, chưa cấp quyền chạy. Bốn giới hạn T01–T04 vẫn còn. Chờ chủ dự án xem xét.
