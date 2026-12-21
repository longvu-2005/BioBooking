# PHASE 18 GROUP 1 MIGRATION FIX REPORT

- **Date:** 2026-12-21
- **Target File:** `database/scripts/phase-18-group1-multi-business-foundation.sql`
- **Database Status:** `BioBookingDB` was **not** modified or written to during this task. Existing backup `C:\Program Files\Microsoft SQL Server\MSSQL16.SQLEXPRESS\MSSQL\Backup\BioBookingDB_Pre_Phase18_22_20261221.bak` remains untouched.

---

## 1. Nguyên nhân lỗi

Khi chạy `phase-18-group1-multi-business-foundation.sql`, SQL Server báo lỗi compile-time:
- **SQL Error 207 (Line 57):** `Invalid column name 'BusinessType'.`
- **Nguyên nhân:** Câu lệnh `ALTER TABLE dbo.Profiles ADD BusinessType ...` (dòng 44–46) và câu lệnh `ALTER TABLE dbo.Profiles ADD CONSTRAINT CK_Profiles_BusinessType CHECK (BusinessType IN ('spa_salon', 'restaurant', 'cafe'))` (dòng 55–57) nằm trong **cùng một T-SQL batch**. SQL Server biên dịch toàn bộ batch trước khi thực thi nên không nhận diện được cột `BusinessType` ở dòng 57.

---

## 2. File & đoạn code đã sửa

- **File:** [phase-18-group1-multi-business-foundation.sql](file:///d:/VIEC%20LAM/BioBooking/database/scripts/phase-18-group1-multi-business-foundation.sql) (dòng 48–60).

### Trước khi sửa
```sql
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_Profiles_BusinessType'
          AND parent_object_id = OBJECT_ID(N'dbo.Profiles')
    )
    BEGIN
        ALTER TABLE dbo.Profiles
            ADD CONSTRAINT CK_Profiles_BusinessType
                CHECK (BusinessType IN ('spa_salon', 'restaurant', 'cafe'));
    END;
```

### Sau khi sửa
```sql
    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_Profiles_BusinessType'
          AND parent_object_id = OBJECT_ID(N'dbo.Profiles')
    )
    BEGIN
        EXEC sp_executesql N'
            ALTER TABLE dbo.Profiles
                ADD CONSTRAINT CK_Profiles_BusinessType
                    CHECK (BusinessType IN (''spa_salon'', ''restaurant'', ''cafe''));
        ';
    END;
```

---

## 3. Các câu lệnh & script đã kiểm tra

- **Script 1 (`phase-18-group1-multi-business-foundation.sql`):**
  - Đọc lại toàn bộ 184 dòng.
  - Thứ tự tạo object: `BusinessType` (`DEFAULT 'spa_salon'`) -> `CK_Profiles_BusinessType` (qua `EXEC sp_executesql`) -> `dbo.ProfileModules` -> `IX_ProfileModules_ProfileId` -> backfill `service_booking` (qua `EXEC sp_executesql`) -> post-check metadata (`COL_LENGTH`, `sys.check_constraints`, `sys.foreign_keys`, `sys.key_constraints`, `sys.indexes`).
  - Transaction: `SET XACT_ABORT ON`, `BEGIN TRY ... BEGIN TRANSACTION ... COMMIT TRANSACTION`, `BEGIN CATCH IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION; THROW; END CATCH;`.
  - Idempotency: Tất cả bước đều kiểm tra tồn tại trước khi tạo/chèn; không tạo constraint trùng khi chạy lại.
- **Các script còn lại (`phase-18-group2`..`group4`, `phase-22-group2`, `phase-22-reconcile`, `phase-22-preflight-and-postcheck`):**
  - Đã rà soát lại: không phát hiện thêm lỗi compile-time cùng batch tương tự vì `phase-18-group2`..`group4` chỉ tạo bảng/index mới hoặc thêm constraint trên cột đã tồn tại, còn `phase-22-group2` và `phase-22-reconcile` chỉ tham chiếu `BusinessType` sau khi `phase-18-group1` đã commit ở lần chạy trước (và các cột mới `CoverImageUrl`..`WebsiteUrl`, `Caption` chỉ được kiểm tra qua `COL_LENGTH(...)`).

---

## 4. Kết quả kiểm tra cú pháp / Static checks

- `git diff --check database/scripts/phase-18-group1-multi-business-foundation.sql`: **PASS** (0 lỗi whitespace/format).
- `git diff database/scripts/phase-18-group1-multi-business-foundation.sql`: Chỉ thay đổi đúng 1 khối `CK_Profiles_BusinessType`, giữ nguyên toàn bộ logic, dữ liệu và ràng buộc khác.

---

## 5. Xác nhận an toàn Database & Rủi ro còn lại

- **Xác nhận:** Không kết nối ghi, không chạy migration, không rollback, không reset, không sửa dữ liệu `BioBookingDB`.
- **Rủi ro còn lại:** Không có rủi ro mới từ bản sửa; khi chạy lại chuỗi migration, vẫn cần chạy đúng thứ tự bắt đầu từ `phase-18-group1-multi-business-foundation.sql` (vì `phase-22-group2` mở rộng `CK_Profiles_BusinessType` thêm `'personal_brand'` phụ thuộc cột `BusinessType` đã có).

---

## 6. Kết luận

**Script 1 (`database/scripts/phase-18-group1-multi-business-foundation.sql`) ĐÃ SẴN SÀNG để chạy lại.**
