-- LongBio | Phase 22 Schema Reconciliation Script | Review before executing manually.
-- Target database: BioBookingDB
-- Purpose:
--   Reconciles schema differences between database/scripts/phase-22-group2-bio-content-foundation.sql
--   and backend/src/services/galleryService.js + publicService.js without dropping columns or data.
--   Specifically:
--   1. Ensures dbo.ProfileGalleryItems.Caption (NVARCHAR(300) NULL) exists (required by galleryService.js).
--   2. Ensures dbo.Profiles Core Bio columns (CoverImageUrl, PublicEmail, InstagramUrl, TikTokUrl, WebsiteUrl) exist.
--   3. Ensures CK_Profiles_BusinessType includes 'personal_brand' when dbo.Profiles.BusinessType exists.
--   4. Ensures IX_ProfileGalleryItems_ProfileId_Order exists.
-- Safety:
--   - Additive and idempotent only. Does NOT DROP TABLE, TRUNCATE, DELETE, or modify existing rows.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58400, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58401, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
   OR OBJECT_ID(N'dbo.WebsiteAssets', N'U') IS NULL
    THROW 58402, 'Prerequisite tables dbo.Profiles and dbo.WebsiteAssets must exist.', 1;

IF OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NULL
    THROW 58403, 'Run phase-22-group2-bio-content-foundation.sql before running this reconciliation script.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @BeforeProfiles INT = (SELECT COUNT(*) FROM dbo.Profiles);
    DECLARE @BeforeGallery INT = (SELECT COUNT(*) FROM dbo.ProfileGalleryItems);

    -- 1. Ensure Caption column exists on dbo.ProfileGalleryItems (used by galleryService.js & publicService.js)
    IF COL_LENGTH(N'dbo.ProfileGalleryItems', N'Caption') IS NULL
    BEGIN
        ALTER TABLE dbo.ProfileGalleryItems
            ADD Caption NVARCHAR(300) NULL;
    END;

    -- 2. Ensure Core Bio columns exist on dbo.Profiles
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

    -- 3. Ensure CK_Profiles_BusinessType includes 'personal_brand' when BusinessType exists
    IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NOT NULL
    BEGIN
        DECLARE @CheckDef NVARCHAR(MAX);
        SELECT @CheckDef = definition
        FROM sys.check_constraints
        WHERE name = N'CK_Profiles_BusinessType'
          AND parent_object_id = OBJECT_ID(N'dbo.Profiles');

        IF @CheckDef IS NULL OR @CheckDef NOT LIKE N'%personal_brand%'
        BEGIN
            IF @CheckDef IS NOT NULL
                ALTER TABLE dbo.Profiles DROP CONSTRAINT CK_Profiles_BusinessType;

            ALTER TABLE dbo.Profiles
                ADD CONSTRAINT CK_Profiles_BusinessType
                    CHECK (BusinessType IN ('spa_salon', 'restaurant', 'cafe', 'personal_brand'));
        END;
    END;

    -- 4. Ensure supporting index on dbo.ProfileGalleryItems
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

    -- 5. Post-checks
    IF (SELECT COUNT(*) FROM dbo.Profiles) <> @BeforeProfiles
       OR (SELECT COUNT(*) FROM dbo.ProfileGalleryItems) <> @BeforeGallery
        THROW 58404, 'Post-check failed: row counts changed unexpectedly.', 1;

    IF COL_LENGTH(N'dbo.ProfileGalleryItems', N'Caption') IS NULL
        THROW 58405, 'Post-check failed: dbo.ProfileGalleryItems.Caption is still missing.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
