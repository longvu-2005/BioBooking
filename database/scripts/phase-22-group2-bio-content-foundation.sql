-- LongBio | Phase 22 Group 22.2 Migration | Bio Content & Gallery Foundation
-- Target database: BioBookingDB
-- Purpose:
--   1. Extend dbo.Profiles with additive Core Bio & Social columns:
--      CoverImageUrl, PublicEmail, InstagramUrl, TikTokUrl, WebsiteUrl.
--   2. If dbo.Profiles.BusinessType exists, extend CK_Profiles_BusinessType to include 'personal_brand'.
--   3. Create dbo.ProfileGalleryItems table (FK -> dbo.Profiles, optional FK -> dbo.WebsiteAssets).
--   4. In-transaction pre-checks and post-checks before COMMIT (full ROLLBACK on any error).
-- Safety:
--   - Additive only. Does NOT drop, truncate, reset, or overwrite existing Profiles/Services/Website* data.
--   - Idempotent: safe to re-run without error.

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

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @BeforeProfileCount INT = (SELECT COUNT(*) FROM dbo.Profiles);

    -- 1. Additive Core Bio & Social columns on dbo.Profiles
    IF COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NULL
        ALTER TABLE dbo.Profiles ADD CoverImageUrl NVARCHAR(500) NULL;

    IF COL_LENGTH(N'dbo.Profiles', N'PublicEmail') IS NULL
        ALTER TABLE dbo.Profiles ADD PublicEmail NVARCHAR(255) NULL;

    IF COL_LENGTH(N'dbo.Profiles', N'InstagramUrl') IS NULL
        ALTER TABLE dbo.Profiles ADD InstagramUrl NVARCHAR(500) NULL;

    IF COL_LENGTH(N'dbo.Profiles', N'TikTokUrl') IS NULL
        ALTER TABLE dbo.Profiles ADD TikTokUrl NVARCHAR(500) NULL;

    IF COL_LENGTH(N'dbo.Profiles', N'WebsiteUrl') IS NULL
        ALTER TABLE dbo.Profiles ADD WebsiteUrl NVARCHAR(500) NULL;

    -- 2. Extend CK_Profiles_BusinessType to include 'personal_brand' when BusinessType exists
    IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NOT NULL
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM sys.check_constraints
            WHERE name = N'CK_Profiles_BusinessType'
              AND parent_object_id = OBJECT_ID(N'dbo.Profiles')
        )
        BEGIN
            ALTER TABLE dbo.Profiles DROP CONSTRAINT CK_Profiles_BusinessType;
        END;

        ALTER TABLE dbo.Profiles
            ADD CONSTRAINT CK_Profiles_BusinessType
                CHECK (BusinessType IN ('spa_salon', 'restaurant', 'cafe', 'personal_brand'));
    END;

    -- 3. Create dbo.ProfileGalleryItems
    IF OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.ProfileGalleryItems (
            Id UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_ProfileGalleryItems_Id DEFAULT NEWID(),
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            AssetId UNIQUEIDENTIFIER NULL,
            ImageUrl NVARCHAR(500) NULL,
            Title NVARCHAR(150) NULL,
            Description NVARCHAR(500) NULL,
            Category NVARCHAR(80) NULL,
            DisplayOrder INT NOT NULL
                CONSTRAINT DF_ProfileGalleryItems_DisplayOrder DEFAULT (0),
            IsFeatured BIT NOT NULL
                CONSTRAINT DF_ProfileGalleryItems_IsFeatured DEFAULT (0),
            IsActive BIT NOT NULL
                CONSTRAINT DF_ProfileGalleryItems_IsActive DEFAULT (1),
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_ProfileGalleryItems_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_ProfileGalleryItems_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_ProfileGalleryItems PRIMARY KEY (Id),
            CONSTRAINT FK_ProfileGalleryItems_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT FK_ProfileGalleryItems_WebsiteAssets FOREIGN KEY (AssetId)
                REFERENCES dbo.WebsiteAssets (Id) ON DELETE NO ACTION,
            CONSTRAINT CK_ProfileGalleryItems_Media
                CHECK (AssetId IS NOT NULL OR ImageUrl IS NOT NULL)
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_ProfileGalleryItems_ProfileId_Order'
          AND object_id = OBJECT_ID(N'dbo.ProfileGalleryItems')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_ProfileGalleryItems_ProfileId_Order
            ON dbo.ProfileGalleryItems (ProfileId, IsActive, DisplayOrder, CreatedAt);
    END;

    -- 4. Post-checks
    DECLARE @AfterProfileCount INT = (SELECT COUNT(*) FROM dbo.Profiles);
    IF @AfterProfileCount <> @BeforeProfileCount
        THROW 58303, 'Post-check failed: dbo.Profiles row count changed.', 1;

    IF COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NULL
       OR COL_LENGTH(N'dbo.Profiles', N'PublicEmail') IS NULL
       OR COL_LENGTH(N'dbo.Profiles', N'InstagramUrl') IS NULL
       OR COL_LENGTH(N'dbo.Profiles', N'TikTokUrl') IS NULL
       OR COL_LENGTH(N'dbo.Profiles', N'WebsiteUrl') IS NULL
        THROW 58304, 'Post-check failed: Missing new Core Bio columns on dbo.Profiles.', 1;

    IF OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NULL
        THROW 58305, 'Post-check failed: dbo.ProfileGalleryItems was not created.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
