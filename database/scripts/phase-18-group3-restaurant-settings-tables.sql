-- LongBio | Phase 18 Group 3 Migration | Review before executing manually.
-- Target database: BioBookingDB
-- Prerequisite: Phase 18 Group 1 migration (BusinessType, ProfileModules) MUST be applied first.
-- Purpose:
--   1. Create dbo.RestaurantSettings (singleton per ProfileId, FK -> dbo.Profiles ON DELETE NO ACTION).
--   2. Create dbo.RestaurantTables (FK -> dbo.Profiles ON DELETE NO ACTION, UQ (ProfileId, TableCode),
--      supporting index IX_RestaurantTables_Profile_Status_Sort).
--   3. Atomic in-transaction post-checks before COMMIT (full ROLLBACK on any error).
-- Safety:
--   - Additive only. Does NOT modify, drop, or delete Services, Availabilities, Bookings,
--     MenuCategories, MenuItems, or Website* tables.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58300, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58301, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
    THROW 58302, 'Prerequisite table dbo.Profiles must exist.', 1;

IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NULL
   OR OBJECT_ID(N'dbo.ProfileModules', N'U') IS NULL
    THROW 58303, 'Prerequisite Phase 18 Group 1 migration (BusinessType, ProfileModules) must be applied first.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- 1. Create dbo.RestaurantSettings (singleton per ProfileId)
    IF OBJECT_ID(N'dbo.RestaurantSettings', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.RestaurantSettings (
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            ApprovalMode VARCHAR(30) NOT NULL
                CONSTRAINT DF_RestaurantSettings_ApprovalMode DEFAULT ('MANUAL_APPROVAL'),
            DefaultDiningMinutes INT NOT NULL
                CONSTRAINT DF_RestaurantSettings_DefaultDiningMinutes DEFAULT (90),
            AllowTableCombine BIT NOT NULL
                CONSTRAINT DF_RestaurantSettings_AllowTableCombine DEFAULT (0),
            MaxPartySize INT NOT NULL
                CONSTRAINT DF_RestaurantSettings_MaxPartySize DEFAULT (20),
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_RestaurantSettings_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_RestaurantSettings_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_RestaurantSettings PRIMARY KEY (ProfileId),
            CONSTRAINT FK_RestaurantSettings_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT CK_RestaurantSettings_ApprovalMode
                CHECK (ApprovalMode IN ('AUTO_APPROVE', 'MANUAL_APPROVAL')),
            CONSTRAINT CK_RestaurantSettings_DefaultDiningMinutes
                CHECK (DefaultDiningMinutes BETWEEN 15 AND 720),
            CONSTRAINT CK_RestaurantSettings_MaxPartySize
                CHECK (MaxPartySize BETWEEN 1 AND 200)
        );
    END;

    -- 2. Create dbo.RestaurantTables
    IF OBJECT_ID(N'dbo.RestaurantTables', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.RestaurantTables (
            Id UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_RestaurantTables_Id DEFAULT NEWID(),
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            TableCode NVARCHAR(50) NOT NULL,
            TableName NVARCHAR(150) NULL,
            AreaName NVARCHAR(100) NULL,
            Capacity INT NOT NULL,
            AllowCombine BIT NOT NULL
                CONSTRAINT DF_RestaurantTables_AllowCombine DEFAULT (0),
            Status VARCHAR(30) NOT NULL
                CONSTRAINT DF_RestaurantTables_Status DEFAULT ('active'),
            SortOrder INT NOT NULL
                CONSTRAINT DF_RestaurantTables_SortOrder DEFAULT (0),
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_RestaurantTables_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_RestaurantTables_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_RestaurantTables PRIMARY KEY (Id),
            CONSTRAINT FK_RestaurantTables_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT UQ_RestaurantTables_Profile_Code UNIQUE (ProfileId, TableCode),
            CONSTRAINT CK_RestaurantTables_TableCode_NotEmpty CHECK (LEN(LTRIM(RTRIM(TableCode))) > 0),
            CONSTRAINT CK_RestaurantTables_Capacity CHECK (Capacity > 0),
            CONSTRAINT CK_RestaurantTables_Status CHECK (Status IN ('active', 'maintenance', 'inactive')),
            CONSTRAINT CK_RestaurantTables_SortOrder CHECK (SortOrder >= 0)
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_RestaurantTables_Profile_Status_Sort'
          AND object_id = OBJECT_ID(N'dbo.RestaurantTables')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_RestaurantTables_Profile_Status_Sort
            ON dbo.RestaurantTables (ProfileId, Status, SortOrder)
            INCLUDE (TableCode, TableName, AreaName, Capacity, AllowCombine);
    END;

    -- 3. Atomic in-transaction post-checks
    IF OBJECT_ID(N'dbo.RestaurantSettings', N'U') IS NULL
        THROW 58310, 'Post-check failed: dbo.RestaurantSettings missing.', 1;

    IF OBJECT_ID(N'dbo.RestaurantTables', N'U') IS NULL
        THROW 58311, 'Post-check failed: dbo.RestaurantTables missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_RestaurantSettings_Profiles'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantSettings')
          AND referenced_object_id = OBJECT_ID(N'dbo.Profiles')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58312, 'Post-check failed: FK_RestaurantSettings_Profiles invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_RestaurantSettings_ApprovalMode'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantSettings')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58313, 'Post-check failed: CK_RestaurantSettings_ApprovalMode invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_RestaurantSettings_DefaultDiningMinutes'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantSettings')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58314, 'Post-check failed: CK_RestaurantSettings_DefaultDiningMinutes invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_RestaurantSettings_MaxPartySize'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantSettings')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58315, 'Post-check failed: CK_RestaurantSettings_MaxPartySize invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_RestaurantTables_Profiles'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantTables')
          AND referenced_object_id = OBJECT_ID(N'dbo.Profiles')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58316, 'Post-check failed: FK_RestaurantTables_Profiles invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.key_constraints
        WHERE name = N'UQ_RestaurantTables_Profile_Code'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantTables')
          AND type = 'UQ'
    )
        THROW 58317, 'Post-check failed: UQ_RestaurantTables_Profile_Code missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_RestaurantTables_Capacity'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantTables')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58318, 'Post-check failed: CK_RestaurantTables_Capacity invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_RestaurantTables_Status'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantTables')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58319, 'Post-check failed: CK_RestaurantTables_Status invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_RestaurantTables_Profile_Status_Sort'
          AND object_id = OBJECT_ID(N'dbo.RestaurantTables')
    )
        THROW 58320, 'Post-check failed: IX_RestaurantTables_Profile_Status_Sort missing.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- Read-only verification summary
SELECT
    N'PHASE_18_GROUP_3_MIGRATION_VERIFIED' AS VerificationTag,
    CASE WHEN OBJECT_ID(N'dbo.RestaurantSettings', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasRestaurantSettings,
    CASE WHEN OBJECT_ID(N'dbo.RestaurantTables', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasRestaurantTables;
GO
