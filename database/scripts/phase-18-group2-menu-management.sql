-- LongBio | Phase 18 Group 2 Migration | Review before executing manually.
-- Target database: BioBookingDB
-- Purpose:
--   1. Create dbo.MenuCategories (FK -> dbo.Profiles ON DELETE NO ACTION, UQ (ProfileId, Id)).
--   2. Create dbo.MenuItems (FK -> dbo.Profiles, composite FK (ProfileId, CategoryId) -> dbo.MenuCategories,
--      FK AssetId -> dbo.WebsiteAssets, CHECK Price >= 0, CHECK AvailabilityStatus).
--   3. Supporting indexes for ProfileId, CategoryId, SortOrder.
--   4. Atomic in-transaction post-checks before COMMIT (full ROLLBACK on any error).
-- Safety:
--   - Additive only. Does NOT modify, drop, or delete Services, Availabilities, Bookings, or Website* tables.
--   - Does NOT reset database or delete existing data.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58200, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58201, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
   OR OBJECT_ID(N'dbo.WebsiteAssets', N'U') IS NULL
    THROW 58202, 'Prerequisite tables dbo.Profiles and dbo.WebsiteAssets must exist.', 1;

IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NULL
   OR OBJECT_ID(N'dbo.ProfileModules', N'U') IS NULL
    THROW 58203, 'Prerequisite Phase 18 Group 1 migration (BusinessType, ProfileModules) must be applied first.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- 1. Create dbo.MenuCategories
    IF OBJECT_ID(N'dbo.MenuCategories', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.MenuCategories (
            Id UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_MenuCategories_Id DEFAULT NEWID(),
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            Name NVARCHAR(150) NOT NULL,
            Description NVARCHAR(500) NULL,
            SortOrder INT NOT NULL
                CONSTRAINT DF_MenuCategories_SortOrder DEFAULT (0),
            IsActive BIT NOT NULL
                CONSTRAINT DF_MenuCategories_IsActive DEFAULT (1),
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_MenuCategories_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_MenuCategories_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_MenuCategories PRIMARY KEY (Id),
            CONSTRAINT FK_MenuCategories_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT UQ_MenuCategories_Profile_Id UNIQUE (ProfileId, Id),
            CONSTRAINT CK_MenuCategories_Name_NotEmpty CHECK (LEN(LTRIM(RTRIM(Name))) > 0),
            CONSTRAINT CK_MenuCategories_SortOrder CHECK (SortOrder >= 0)
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_MenuCategories_Profile_Sort'
          AND object_id = OBJECT_ID(N'dbo.MenuCategories')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_MenuCategories_Profile_Sort
            ON dbo.MenuCategories (ProfileId, SortOrder, CreatedAt)
            INCLUDE (Name, IsActive);
    END;

    -- 2. Create dbo.MenuItems
    IF OBJECT_ID(N'dbo.MenuItems', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.MenuItems (
            Id UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_MenuItems_Id DEFAULT NEWID(),
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            CategoryId UNIQUEIDENTIFIER NULL,
            Name NVARCHAR(200) NOT NULL,
            Description NVARCHAR(2000) NULL,
            Price DECIMAL(18, 2) NOT NULL,
            AssetId UNIQUEIDENTIFIER NULL,
            AvailabilityStatus VARCHAR(20) NOT NULL
                CONSTRAINT DF_MenuItems_AvailabilityStatus DEFAULT ('available'),
            IsFeatured BIT NOT NULL
                CONSTRAINT DF_MenuItems_IsFeatured DEFAULT (0),
            SortOrder INT NOT NULL
                CONSTRAINT DF_MenuItems_SortOrder DEFAULT (0),
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_MenuItems_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_MenuItems_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_MenuItems PRIMARY KEY (Id),
            CONSTRAINT FK_MenuItems_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT FK_MenuItems_Category_SameProfile FOREIGN KEY (ProfileId, CategoryId)
                REFERENCES dbo.MenuCategories (ProfileId, Id) ON DELETE NO ACTION,
            CONSTRAINT FK_MenuItems_WebsiteAssets FOREIGN KEY (AssetId)
                REFERENCES dbo.WebsiteAssets (Id) ON DELETE NO ACTION,
            CONSTRAINT CK_MenuItems_Name_NotEmpty CHECK (LEN(LTRIM(RTRIM(Name))) > 0),
            CONSTRAINT CK_MenuItems_Price CHECK (Price >= 0),
            CONSTRAINT CK_MenuItems_AvailabilityStatus
                CHECK (AvailabilityStatus IN ('available', 'sold_out', 'hidden')),
            CONSTRAINT CK_MenuItems_SortOrder CHECK (SortOrder >= 0)
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_MenuItems_Profile_Category_Sort'
          AND object_id = OBJECT_ID(N'dbo.MenuItems')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_MenuItems_Profile_Category_Sort
            ON dbo.MenuItems (ProfileId, CategoryId, SortOrder, CreatedAt)
            INCLUDE (Name, Price, AssetId, AvailabilityStatus, IsFeatured);
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_MenuItems_AssetId'
          AND object_id = OBJECT_ID(N'dbo.MenuItems')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_MenuItems_AssetId
            ON dbo.MenuItems (AssetId)
            WHERE AssetId IS NOT NULL;
    END;

    -- 3. Atomic in-transaction post-checks
    IF OBJECT_ID(N'dbo.MenuCategories', N'U') IS NULL
        THROW 58210, 'Post-check failed: dbo.MenuCategories missing.', 1;

    IF OBJECT_ID(N'dbo.MenuItems', N'U') IS NULL
        THROW 58211, 'Post-check failed: dbo.MenuItems missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_MenuCategories_Profiles'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuCategories')
          AND referenced_object_id = OBJECT_ID(N'dbo.Profiles')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58212, 'Post-check failed: FK_MenuCategories_Profiles invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.key_constraints
        WHERE name = N'UQ_MenuCategories_Profile_Id'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuCategories')
          AND type = 'UQ'
    )
        THROW 58213, 'Post-check failed: UQ_MenuCategories_Profile_Id missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_MenuItems_Profiles'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuItems')
          AND referenced_object_id = OBJECT_ID(N'dbo.Profiles')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58214, 'Post-check failed: FK_MenuItems_Profiles invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_MenuItems_Category_SameProfile'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuItems')
          AND referenced_object_id = OBJECT_ID(N'dbo.MenuCategories')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58215, 'Post-check failed: FK_MenuItems_Category_SameProfile invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_MenuItems_WebsiteAssets'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuItems')
          AND referenced_object_id = OBJECT_ID(N'dbo.WebsiteAssets')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58216, 'Post-check failed: FK_MenuItems_WebsiteAssets invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_MenuItems_Price'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuItems')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58217, 'Post-check failed: CK_MenuItems_Price invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_MenuItems_AvailabilityStatus'
          AND parent_object_id = OBJECT_ID(N'dbo.MenuItems')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58218, 'Post-check failed: CK_MenuItems_AvailabilityStatus invalid.', 1;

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
    N'PHASE_18_GROUP_2_MIGRATION_VERIFIED' AS VerificationTag,
    CASE WHEN OBJECT_ID(N'dbo.MenuCategories', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasMenuCategories,
    CASE WHEN OBJECT_ID(N'dbo.MenuItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasMenuItems;
GO
