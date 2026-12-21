-- LongBio | Phase 22 Group 22.2 Rollback | Bio Content & Gallery Foundation
-- Safety: Drops dbo.ProfileGalleryItems only if empty, and removes additive columns only if requested.
-- Never touches existing Profiles data.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58310, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58311, 'Connected database must be BioBookingDB.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NOT NULL
    BEGIN
        IF EXISTS (SELECT TOP 1 1 FROM dbo.ProfileGalleryItems)
            THROW 58312, 'Rollback aborted: dbo.ProfileGalleryItems contains data.', 1;

        DROP TABLE dbo.ProfileGalleryItems;
    END;

    IF COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NOT NULL
        ALTER TABLE dbo.Profiles DROP COLUMN CoverImageUrl;
    IF COL_LENGTH(N'dbo.Profiles', N'PublicEmail') IS NOT NULL
        ALTER TABLE dbo.Profiles DROP COLUMN PublicEmail;
    IF COL_LENGTH(N'dbo.Profiles', N'InstagramUrl') IS NOT NULL
        ALTER TABLE dbo.Profiles DROP COLUMN InstagramUrl;
    IF COL_LENGTH(N'dbo.Profiles', N'TikTokUrl') IS NOT NULL
        ALTER TABLE dbo.Profiles DROP COLUMN TikTokUrl;
    IF COL_LENGTH(N'dbo.Profiles', N'WebsiteUrl') IS NOT NULL
        ALTER TABLE dbo.Profiles DROP COLUMN WebsiteUrl;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
