-- LongBio | Read-only Preflight & Post-Migration Validation Script
-- Target database: BioBookingDB
-- Safe to run at any time; performs SELECT queries only.

SET NOCOUNT ON;

SELECT
    DB_NAME() AS CurrentDatabase,
    (SELECT COUNT(*) FROM dbo.Accounts) AS AccountsCount,
    (SELECT COUNT(*) FROM dbo.Profiles) AS ProfilesCount,
    (SELECT COUNT(*) FROM dbo.Services) AS ServicesCount,
    (SELECT COUNT(*) FROM dbo.WebsiteSites) AS WebsiteSitesCount,
    (SELECT COUNT(*) FROM dbo.WebsitePages) AS WebsitePagesCount,
    (SELECT COUNT(*) FROM dbo.WebsiteAssets) AS WebsiteAssetsCount;

SELECT
    CASE WHEN EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.Profiles') AND name = N'IX_Profiles_AccountId' AND is_unique = 0
    ) THEN 1 ELSE 0 END AS Phase20_1_MultiStoreIndexReady,
    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NOT NULL
          AND OBJECT_ID(N'dbo.ProfileModules', N'U') IS NOT NULL
         THEN 1 ELSE 0 END AS Phase18_1_MultiBusinessReady,
    CASE WHEN OBJECT_ID(N'dbo.MenuCategories', N'U') IS NOT NULL
          AND OBJECT_ID(N'dbo.MenuItems', N'U') IS NOT NULL
         THEN 1 ELSE 0 END AS Phase18_2_MenuReady,
    CASE WHEN OBJECT_ID(N'dbo.RestaurantSettings', N'U') IS NOT NULL
          AND OBJECT_ID(N'dbo.RestaurantTables', N'U') IS NOT NULL
         THEN 1 ELSE 0 END AS Phase18_3_RestaurantReady,
    CASE WHEN OBJECT_ID(N'dbo.TableReservations', N'U') IS NOT NULL
          AND OBJECT_ID(N'dbo.TableReservationTables', N'U') IS NOT NULL
         THEN 1 ELSE 0 END AS Phase18_4_ReservationsReady,
    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NOT NULL
          AND COL_LENGTH(N'dbo.Profiles', N'PublicEmail') IS NOT NULL
          AND COL_LENGTH(N'dbo.Profiles', N'InstagramUrl') IS NOT NULL
          AND COL_LENGTH(N'dbo.Profiles', N'TikTokUrl') IS NOT NULL
          AND COL_LENGTH(N'dbo.Profiles', N'WebsiteUrl') IS NOT NULL
          AND OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NOT NULL
          AND COL_LENGTH(N'dbo.ProfileGalleryItems', N'Caption') IS NOT NULL
         THEN 1 ELSE 0 END AS Phase22_2_BioAndGalleryReady;

SELECT
    name AS CheckConstraintName,
    OBJECT_NAME(parent_object_id) AS TableName,
    definition,
    is_disabled,
    is_not_trusted
FROM sys.check_constraints
WHERE parent_object_id IN (
    OBJECT_ID(N'dbo.Profiles'),
    OBJECT_ID(N'dbo.ProfileModules'),
    OBJECT_ID(N'dbo.ProfileGalleryItems')
)
ORDER BY TableName, CheckConstraintName;
GO
