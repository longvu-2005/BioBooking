-- LongBio | Phase 12 Group 2 Migration | Review before executing manually.
-- Target database: BioBookingDB
-- Purpose: Create WebsiteSites, WebsitePages, WebsitePageVersions, WebsiteAssets tables,
--          foreign keys (ON DELETE NO ACTION), CHECK constraints, unique constraints,
--          filtered unique indexes, supporting indexes, and atomic in-transaction post-checks.
-- Safety: Does NOT modify, drop, or delete any existing tables or data.
-- Execution order inside transaction:
--   1. dbo.WebsiteSites (FK -> dbo.Profiles)
--   2. dbo.WebsitePages (FK -> dbo.WebsiteSites) + filtered unique indexes + supporting index
--   3. dbo.WebsitePageVersions (FK -> dbo.WebsitePages, dbo.Accounts)
--   4. dbo.WebsiteAssets (FK -> dbo.WebsiteSites) + supporting index
--   5. Atomic in-transaction post-check (tables, PKs, FKs, CHECKs, UQs, DEFAULTs, filtered indexes, supporting indexes + columns)
--   6. COMMIT TRANSACTION (or full ROLLBACK on any failure)

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 52200, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 52201, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Accounts', N'U') IS NULL OR OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
    THROW 52202, 'Prerequisite tables dbo.Accounts and dbo.Profiles must exist.', 1;

-- Verify FK target column types before creating any table
IF NOT EXISTS (
    SELECT 1
    FROM sys.columns c
    INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
    WHERE c.object_id = OBJECT_ID(N'dbo.Accounts')
      AND c.name = N'Id'
      AND t.name = N'uniqueidentifier'
      AND c.is_nullable = 0
)
    THROW 52203, 'Prerequisite check failed: dbo.Accounts.Id must be NOT NULL UNIQUEIDENTIFIER.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.columns c
    INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
    WHERE c.object_id = OBJECT_ID(N'dbo.Profiles')
      AND c.name = N'Id'
      AND t.name = N'uniqueidentifier'
      AND c.is_nullable = 0
)
    THROW 52204, 'Prerequisite check failed: dbo.Profiles.Id must be NOT NULL UNIQUEIDENTIFIER.', 1;

IF OBJECT_ID(N'dbo.WebsiteSites', N'U') IS NOT NULL
   OR OBJECT_ID(N'dbo.WebsitePages', N'U') IS NOT NULL
   OR OBJECT_ID(N'dbo.WebsitePageVersions', N'U') IS NOT NULL
   OR OBJECT_ID(N'dbo.WebsiteAssets', N'U') IS NOT NULL
    THROW 52205, 'One or more Phase 12 Website* tables already exist. Stopping safely.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- 1. dbo.WebsiteSites (1:1 with dbo.Profiles)
    CREATE TABLE dbo.WebsiteSites (
        Id UNIQUEIDENTIFIER NOT NULL
            CONSTRAINT DF_WebsiteSites_Id DEFAULT NEWID(),
        ProfileId UNIQUEIDENTIFIER NOT NULL,
        SiteName NVARCHAR(200) NOT NULL,
        GlobalThemeJson NVARCHAR(MAX) NOT NULL,
        Status VARCHAR(20) NOT NULL
            CONSTRAINT DF_WebsiteSites_Status DEFAULT ('draft'),
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_WebsiteSites_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_WebsiteSites_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_WebsiteSites PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT UQ_WebsiteSites_ProfileId UNIQUE (ProfileId),
        CONSTRAINT CK_WebsiteSites_Status CHECK (Status IN ('draft', 'published')),
        CONSTRAINT CK_WebsiteSites_GlobalThemeJson_Valid CHECK (ISJSON(GlobalThemeJson) = 1),
        CONSTRAINT FK_WebsiteSites_Profiles FOREIGN KEY (ProfileId)
            REFERENCES dbo.Profiles (Id)
            ON DELETE NO ACTION
    );

    -- 2. dbo.WebsitePages (N:1 with dbo.WebsiteSites)
    CREATE TABLE dbo.WebsitePages (
        Id UNIQUEIDENTIFIER NOT NULL
            CONSTRAINT DF_WebsitePages_Id DEFAULT NEWID(),
        SiteId UNIQUEIDENTIFIER NOT NULL,
        PageType VARCHAR(20) NOT NULL,
        Name NVARCHAR(200) NOT NULL,
        Slug VARCHAR(100) NOT NULL,
        SeoDescription NVARCHAR(500) NULL,
        IsHome BIT NOT NULL
            CONSTRAINT DF_WebsitePages_IsHome DEFAULT (0),
        DraftJson NVARCHAR(MAX) NOT NULL,
        PublishedJson NVARCHAR(MAX) NULL,
        DraftVersion INT NOT NULL
            CONSTRAINT DF_WebsitePages_DraftVersion DEFAULT (1),
        PublishedVersion INT NULL,
        IsPublished BIT NOT NULL
            CONSTRAINT DF_WebsitePages_IsPublished DEFAULT (0),
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_WebsitePages_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_WebsitePages_UpdatedAt DEFAULT SYSUTCDATETIME(),
        PublishedAt DATETIME2 NULL,
        CONSTRAINT PK_WebsitePages PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT UQ_WebsitePages_Site_Slug UNIQUE (SiteId, Slug),
        CONSTRAINT CK_WebsitePages_PageType CHECK (PageType IN ('bio', 'landing')),
        CONSTRAINT CK_WebsitePages_Home_Bio CHECK (IsHome = 0 OR PageType = 'bio'),
        CONSTRAINT CK_WebsitePages_DraftVersion_Positive CHECK (DraftVersion >= 1),
        CONSTRAINT CK_WebsitePages_PublishedVersion_Positive CHECK (PublishedVersion IS NULL OR PublishedVersion >= 1),
        CONSTRAINT CK_WebsitePages_DraftJson_Valid CHECK (ISJSON(DraftJson) = 1),
        CONSTRAINT CK_WebsitePages_PublishedJson_Valid CHECK (PublishedJson IS NULL OR ISJSON(PublishedJson) = 1),
        CONSTRAINT CK_WebsitePages_PublishedStateConsistency CHECK (
            (
                IsPublished = 0
                AND PublishedJson IS NULL
                AND PublishedVersion IS NULL
                AND PublishedAt IS NULL
            )
            OR (
                IsPublished = 1
                AND PublishedJson IS NOT NULL
                AND PublishedVersion IS NOT NULL
                AND PublishedVersion >= 1
                AND PublishedAt IS NOT NULL
            )
        ),
        CONSTRAINT CK_WebsitePages_Slug_Valid CHECK (
            LEN(Slug) >= 1
            AND Slug COLLATE Latin1_General_BIN2 NOT LIKE '%[^a-z0-9-]%'
            AND LEFT(Slug, 1) <> '-'
            AND RIGHT(Slug, 1) <> '-'
            AND Slug NOT LIKE '%--%'
        ),
        CONSTRAINT FK_WebsitePages_Sites FOREIGN KEY (SiteId)
            REFERENCES dbo.WebsiteSites (Id)
            ON DELETE NO ACTION
    );

    CREATE UNIQUE NONCLUSTERED INDEX UX_WebsitePages_Site_Bio
        ON dbo.WebsitePages (SiteId)
        WHERE PageType = 'bio';

    CREATE UNIQUE NONCLUSTERED INDEX UX_WebsitePages_Site_Home
        ON dbo.WebsitePages (SiteId)
        WHERE IsHome = 1;

    CREATE NONCLUSTERED INDEX IX_WebsitePages_SiteId_Published
        ON dbo.WebsitePages (SiteId, IsPublished);

    -- 3. dbo.WebsitePageVersions (Immutable publish snapshots)
    CREATE TABLE dbo.WebsitePageVersions (
        Id UNIQUEIDENTIFIER NOT NULL
            CONSTRAINT DF_WebsitePageVersions_Id DEFAULT NEWID(),
        PageId UNIQUEIDENTIFIER NOT NULL,
        VersionNumber INT NOT NULL,
        DocumentJson NVARCHAR(MAX) NOT NULL,
        Note NVARCHAR(300) NULL,
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_WebsitePageVersions_CreatedAt DEFAULT SYSUTCDATETIME(),
        CreatedBy UNIQUEIDENTIFIER NOT NULL,
        CONSTRAINT PK_WebsitePageVersions PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT UQ_WebsitePageVersions_Page_Ver UNIQUE (PageId, VersionNumber),
        CONSTRAINT CK_WebsitePageVersions_Version_Positive CHECK (VersionNumber >= 1),
        CONSTRAINT CK_WebsitePageVersions_DocumentJson_Valid CHECK (ISJSON(DocumentJson) = 1),
        CONSTRAINT FK_WebsitePageVersions_Pages FOREIGN KEY (PageId)
            REFERENCES dbo.WebsitePages (Id)
            ON DELETE NO ACTION,
        CONSTRAINT FK_WebsitePageVersions_Accounts FOREIGN KEY (CreatedBy)
            REFERENCES dbo.Accounts (Id)
            ON DELETE NO ACTION
    );

    -- 4. dbo.WebsiteAssets (Metadata & storage key only; no binary data)
    CREATE TABLE dbo.WebsiteAssets (
        Id UNIQUEIDENTIFIER NOT NULL
            CONSTRAINT DF_WebsiteAssets_Id DEFAULT NEWID(),
        SiteId UNIQUEIDENTIFIER NOT NULL,
        FileName NVARCHAR(255) NOT NULL,
        MimeType VARCHAR(100) NOT NULL,
        FileSize INT NOT NULL,
        StorageKey NVARCHAR(255) NOT NULL,
        PublicUrl NVARCHAR(500) NULL,
        IsDeleted BIT NOT NULL
            CONSTRAINT DF_WebsiteAssets_IsDeleted DEFAULT (0),
        CreatedAt DATETIME2 NOT NULL
            CONSTRAINT DF_WebsiteAssets_CreatedAt DEFAULT SYSUTCDATETIME(),
        DeletedAt DATETIME2 NULL,
        CONSTRAINT PK_WebsiteAssets PRIMARY KEY CLUSTERED (Id),
        CONSTRAINT UQ_WebsiteAssets_StorageKey UNIQUE (StorageKey),
        CONSTRAINT CK_WebsiteAssets_FileSize_Positive CHECK (FileSize > 0),
        CONSTRAINT CK_WebsiteAssets_StorageKey_Safe CHECK (
            StorageKey IS NOT NULL
            AND LEN(StorageKey) > 0
            AND LEN(LTRIM(RTRIM(StorageKey))) > 0
            AND StorageKey NOT LIKE N'%..%'
            AND StorageKey NOT LIKE N'%\%'
            AND LEFT(StorageKey, 1) <> N'/'
        ),
        CONSTRAINT CK_WebsiteAssets_SoftDeleteConsistency CHECK (
            (IsDeleted = 0 AND DeletedAt IS NULL)
            OR (IsDeleted = 1 AND DeletedAt IS NOT NULL)
        ),
        CONSTRAINT FK_WebsiteAssets_Sites FOREIGN KEY (SiteId)
            REFERENCES dbo.WebsiteSites (Id)
            ON DELETE NO ACTION
    );

    CREATE NONCLUSTERED INDEX IX_WebsiteAssets_SiteId_Active
        ON dbo.WebsiteAssets (SiteId, IsDeleted);

    -- 5. Atomic in-transaction post-checks (any failure throws to CATCH and rolls back all 4 tables)

    -- 5a. Verify all 4 tables exist
    IF OBJECT_ID(N'dbo.WebsiteSites', N'U') IS NULL
       OR OBJECT_ID(N'dbo.WebsitePages', N'U') IS NULL
       OR OBJECT_ID(N'dbo.WebsitePageVersions', N'U') IS NULL
       OR OBJECT_ID(N'dbo.WebsiteAssets', N'U') IS NULL
        THROW 52210, 'Post-check failed: One or more Phase 12 tables were not created.', 1;

    -- 5b. Verify all 5 foreign keys by exact name, parent table, referenced table, ON DELETE NO ACTION, enabled & trusted
    IF (
        SELECT COUNT(*)
        FROM (VALUES
            (N'FK_WebsiteSites_Profiles',        N'dbo.WebsiteSites',        N'dbo.Profiles'),
            (N'FK_WebsitePages_Sites',           N'dbo.WebsitePages',        N'dbo.WebsiteSites'),
            (N'FK_WebsitePageVersions_Pages',    N'dbo.WebsitePageVersions', N'dbo.WebsitePages'),
            (N'FK_WebsitePageVersions_Accounts', N'dbo.WebsitePageVersions', N'dbo.Accounts'),
            (N'FK_WebsiteAssets_Sites',          N'dbo.WebsiteAssets',       N'dbo.WebsiteSites')
        ) AS expected(FkName, ParentTable, ReferencedTable)
        INNER JOIN sys.foreign_keys fk
            ON fk.name = expected.FkName
           AND fk.parent_object_id = OBJECT_ID(expected.ParentTable)
           AND fk.referenced_object_id = OBJECT_ID(expected.ReferencedTable)
           AND fk.delete_referential_action = 0
           AND fk.is_disabled = 0
           AND fk.is_not_trusted = 0
    ) <> 5
        THROW 52211, 'Post-check failed: One or more foreign keys failed parent/target, ON DELETE NO ACTION, enabled, or trusted check.', 1;

    -- 5c. Verify all 15 CHECK constraints by exact owning table, exact name, enabled & trusted
    IF (
        SELECT COUNT(*)
        FROM (VALUES
            (N'dbo.WebsiteSites',        N'CK_WebsiteSites_Status'),
            (N'dbo.WebsiteSites',        N'CK_WebsiteSites_GlobalThemeJson_Valid'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_PageType'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_Home_Bio'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_DraftVersion_Positive'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_PublishedVersion_Positive'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_DraftJson_Valid'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_PublishedJson_Valid'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_PublishedStateConsistency'),
            (N'dbo.WebsitePages',        N'CK_WebsitePages_Slug_Valid'),
            (N'dbo.WebsitePageVersions', N'CK_WebsitePageVersions_Version_Positive'),
            (N'dbo.WebsitePageVersions', N'CK_WebsitePageVersions_DocumentJson_Valid'),
            (N'dbo.WebsiteAssets',       N'CK_WebsiteAssets_FileSize_Positive'),
            (N'dbo.WebsiteAssets',       N'CK_WebsiteAssets_StorageKey_Safe'),
            (N'dbo.WebsiteAssets',       N'CK_WebsiteAssets_SoftDeleteConsistency')
        ) AS expected(TableName, ConstraintName)
        INNER JOIN sys.check_constraints cc
            ON cc.name = expected.ConstraintName
           AND cc.parent_object_id = OBJECT_ID(expected.TableName)
           AND cc.is_disabled = 0
           AND cc.is_not_trusted = 0
    ) <> 15
        THROW 52212, 'Post-check failed: One or more CHECK constraints are missing on expected table, disabled, or untrusted.', 1;

    -- 5d. Verify all 4 UNIQUE constraints by exact owning table, name, type='UQ', and enabled backing unique index
    IF (
        SELECT COUNT(*)
        FROM (VALUES
            (N'dbo.WebsiteSites',        N'UQ_WebsiteSites_ProfileId'),
            (N'dbo.WebsitePages',        N'UQ_WebsitePages_Site_Slug'),
            (N'dbo.WebsitePageVersions', N'UQ_WebsitePageVersions_Page_Ver'),
            (N'dbo.WebsiteAssets',       N'UQ_WebsiteAssets_StorageKey')
        ) AS expected(TableName, ConstraintName)
        INNER JOIN sys.key_constraints kc
            ON kc.name = expected.ConstraintName
           AND kc.parent_object_id = OBJECT_ID(expected.TableName)
           AND kc.type = 'UQ'
        INNER JOIN sys.indexes i
            ON i.object_id = kc.parent_object_id
           AND i.index_id = kc.unique_index_id
           AND i.is_unique = 1
           AND i.is_disabled = 0
    ) <> 4
        THROW 52213, 'Post-check failed: One or more UNIQUE constraints or their backing unique indexes are missing or disabled.', 1;

    -- 5e. Verify filtered unique indexes individually (object_id, is_unique, has_filter, is_disabled, normalized filter_definition, key column)
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON ic.object_id = i.object_id
           AND ic.index_id = i.index_id
           AND ic.is_included_column = 0
           AND ic.key_ordinal = 1
        WHERE i.object_id = OBJECT_ID(N'dbo.WebsitePages')
          AND i.name = N'UX_WebsitePages_Site_Bio'
          AND i.is_unique = 1
          AND i.has_filter = 1
          AND i.is_disabled = 0
          AND COL_NAME(ic.object_id, ic.column_id) = N'SiteId'
          AND LOWER(
                REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
                    i.filter_definition,
                    N'[', N''), N']', N''), N'(', N''), N')', N''),
                    N' ', N''), NCHAR(9), N''), NCHAR(10), N''), NCHAR(13), N'')
              ) = N'pagetype=''bio'''
    )
        THROW 52214, 'Post-check failed: Filtered unique index UX_WebsitePages_Site_Bio is missing, disabled, or has unexpected filter/column.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON ic.object_id = i.object_id
           AND ic.index_id = i.index_id
           AND ic.is_included_column = 0
           AND ic.key_ordinal = 1
        WHERE i.object_id = OBJECT_ID(N'dbo.WebsitePages')
          AND i.name = N'UX_WebsitePages_Site_Home'
          AND i.is_unique = 1
          AND i.has_filter = 1
          AND i.is_disabled = 0
          AND COL_NAME(ic.object_id, ic.column_id) = N'SiteId'
          AND LOWER(
                REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
                    i.filter_definition,
                    N'[', N''), N']', N''), N'(', N''), N')', N''),
                    N' ', N''), NCHAR(9), N''), NCHAR(10), N''), NCHAR(13), N'')
              ) = N'ishome=1'
    )
        THROW 52215, 'Post-check failed: Filtered unique index UX_WebsitePages_Site_Home is missing, disabled, or has unexpected filter/column.', 1;

    -- 5f. Verify supporting indexes with exact table, name, enabled status, and key column order
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic1
            ON ic1.object_id = i.object_id AND ic1.index_id = i.index_id AND ic1.is_included_column = 0 AND ic1.key_ordinal = 1
        INNER JOIN sys.index_columns ic2
            ON ic2.object_id = i.object_id AND ic2.index_id = i.index_id AND ic2.is_included_column = 0 AND ic2.key_ordinal = 2
        WHERE i.object_id = OBJECT_ID(N'dbo.WebsitePages')
          AND i.name = N'IX_WebsitePages_SiteId_Published'
          AND i.is_disabled = 0
          AND COL_NAME(ic1.object_id, ic1.column_id) = N'SiteId'
          AND COL_NAME(ic2.object_id, ic2.column_id) = N'IsPublished'
    )
        THROW 52216, 'Post-check failed: Supporting index IX_WebsitePages_SiteId_Published is missing, disabled, or has wrong columns.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic1
            ON ic1.object_id = i.object_id AND ic1.index_id = i.index_id AND ic1.is_included_column = 0 AND ic1.key_ordinal = 1
        INNER JOIN sys.index_columns ic2
            ON ic2.object_id = i.object_id AND ic2.index_id = i.index_id AND ic2.is_included_column = 0 AND ic2.key_ordinal = 2
        WHERE i.object_id = OBJECT_ID(N'dbo.WebsiteAssets')
          AND i.name = N'IX_WebsiteAssets_SiteId_Active'
          AND i.is_disabled = 0
          AND COL_NAME(ic1.object_id, ic1.column_id) = N'SiteId'
          AND COL_NAME(ic2.object_id, ic2.column_id) = N'IsDeleted'
    )
        THROW 52217, 'Post-check failed: Supporting index IX_WebsiteAssets_SiteId_Active is missing, disabled, or has wrong columns.', 1;

    -- 5g. Verify all 4 PRIMARY KEY constraints by exact owning table and name
    IF (
        SELECT COUNT(*)
        FROM (VALUES
            (N'dbo.WebsiteSites',        N'PK_WebsiteSites'),
            (N'dbo.WebsitePages',        N'PK_WebsitePages'),
            (N'dbo.WebsitePageVersions', N'PK_WebsitePageVersions'),
            (N'dbo.WebsiteAssets',       N'PK_WebsiteAssets')
        ) AS expected(TableName, PkName)
        INNER JOIN sys.key_constraints kc
            ON kc.name = expected.PkName
           AND kc.parent_object_id = OBJECT_ID(expected.TableName)
           AND kc.type = 'PK'
    ) <> 4
        THROW 52218, 'Post-check failed: One or more PRIMARY KEY constraints are missing.', 1;

    -- 5h. Verify key DEFAULT constraints by exact owning table, column, and name
    IF (
        SELECT COUNT(*)
        FROM (VALUES
            (N'dbo.WebsiteSites',        N'Id',           N'DF_WebsiteSites_Id'),
            (N'dbo.WebsiteSites',        N'Status',       N'DF_WebsiteSites_Status'),
            (N'dbo.WebsitePages',        N'Id',           N'DF_WebsitePages_Id'),
            (N'dbo.WebsitePages',        N'IsHome',       N'DF_WebsitePages_IsHome'),
            (N'dbo.WebsitePages',        N'DraftVersion', N'DF_WebsitePages_DraftVersion'),
            (N'dbo.WebsitePages',        N'IsPublished',  N'DF_WebsitePages_IsPublished'),
            (N'dbo.WebsitePageVersions', N'Id',           N'DF_WebsitePageVersions_Id'),
            (N'dbo.WebsiteAssets',       N'Id',           N'DF_WebsiteAssets_Id'),
            (N'dbo.WebsiteAssets',       N'IsDeleted',    N'DF_WebsiteAssets_IsDeleted')
        ) AS expected(TableName, ColumnName, DefaultName)
        INNER JOIN sys.default_constraints dc
            ON dc.name = expected.DefaultName
           AND dc.parent_object_id = OBJECT_ID(expected.TableName)
           AND COL_NAME(dc.parent_object_id, dc.parent_column_id) = expected.ColumnName
    ) <> 9
        THROW 52219, 'Post-check failed: One or more key DEFAULT constraints are missing.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- Read-only conditional verification report (never reports VERIFIED unless all required objects exist)
DECLARE @TablesCount INT = (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = N'dbo'
      AND TABLE_NAME IN (N'WebsiteSites', N'WebsitePages', N'WebsitePageVersions', N'WebsiteAssets')
);

DECLARE @PkCount INT = (
    SELECT COUNT(*)
    FROM (VALUES
        (N'dbo.WebsiteSites',        N'PK_WebsiteSites'),
        (N'dbo.WebsitePages',        N'PK_WebsitePages'),
        (N'dbo.WebsitePageVersions', N'PK_WebsitePageVersions'),
        (N'dbo.WebsiteAssets',       N'PK_WebsiteAssets')
    ) AS expected(TableName, PkName)
    INNER JOIN sys.key_constraints kc
        ON kc.name = expected.PkName
       AND kc.parent_object_id = OBJECT_ID(expected.TableName)
       AND kc.type = 'PK'
);

DECLARE @FkCount INT = (
    SELECT COUNT(*)
    FROM (VALUES
        (N'FK_WebsiteSites_Profiles',        N'dbo.WebsiteSites',        N'dbo.Profiles'),
        (N'FK_WebsitePages_Sites',           N'dbo.WebsitePages',        N'dbo.WebsiteSites'),
        (N'FK_WebsitePageVersions_Pages',    N'dbo.WebsitePageVersions', N'dbo.WebsitePages'),
        (N'FK_WebsitePageVersions_Accounts', N'dbo.WebsitePageVersions', N'dbo.Accounts'),
        (N'FK_WebsiteAssets_Sites',          N'dbo.WebsiteAssets',       N'dbo.WebsiteSites')
    ) AS expected(FkName, ParentTable, ReferencedTable)
    INNER JOIN sys.foreign_keys fk
        ON fk.name = expected.FkName
       AND fk.parent_object_id = OBJECT_ID(expected.ParentTable)
       AND fk.referenced_object_id = OBJECT_ID(expected.ReferencedTable)
       AND fk.delete_referential_action = 0
       AND fk.is_disabled = 0
       AND fk.is_not_trusted = 0
);

DECLARE @CheckCount INT = (
    SELECT COUNT(*)
    FROM (VALUES
        (N'dbo.WebsiteSites',        N'CK_WebsiteSites_Status'),
        (N'dbo.WebsiteSites',        N'CK_WebsiteSites_GlobalThemeJson_Valid'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_PageType'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_Home_Bio'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_DraftVersion_Positive'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_PublishedVersion_Positive'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_DraftJson_Valid'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_PublishedJson_Valid'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_PublishedStateConsistency'),
        (N'dbo.WebsitePages',        N'CK_WebsitePages_Slug_Valid'),
        (N'dbo.WebsitePageVersions', N'CK_WebsitePageVersions_Version_Positive'),
        (N'dbo.WebsitePageVersions', N'CK_WebsitePageVersions_DocumentJson_Valid'),
        (N'dbo.WebsiteAssets',       N'CK_WebsiteAssets_FileSize_Positive'),
        (N'dbo.WebsiteAssets',       N'CK_WebsiteAssets_StorageKey_Safe'),
        (N'dbo.WebsiteAssets',       N'CK_WebsiteAssets_SoftDeleteConsistency')
    ) AS expected(TableName, ConstraintName)
    INNER JOIN sys.check_constraints cc
        ON cc.name = expected.ConstraintName
       AND cc.parent_object_id = OBJECT_ID(expected.TableName)
       AND cc.is_disabled = 0
       AND cc.is_not_trusted = 0
);

DECLARE @UqCount INT = (
    SELECT COUNT(*)
    FROM (VALUES
        (N'dbo.WebsiteSites',        N'UQ_WebsiteSites_ProfileId'),
        (N'dbo.WebsitePages',        N'UQ_WebsitePages_Site_Slug'),
        (N'dbo.WebsitePageVersions', N'UQ_WebsitePageVersions_Page_Ver'),
        (N'dbo.WebsiteAssets',       N'UQ_WebsiteAssets_StorageKey')
    ) AS expected(TableName, ConstraintName)
    INNER JOIN sys.key_constraints kc
        ON kc.name = expected.ConstraintName
       AND kc.parent_object_id = OBJECT_ID(expected.TableName)
       AND kc.type = 'UQ'
);

DECLARE @FilteredIdxCount INT = (
    SELECT COUNT(*)
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.WebsitePages')
      AND name IN (N'UX_WebsitePages_Site_Bio', N'UX_WebsitePages_Site_Home')
      AND is_unique = 1
      AND has_filter = 1
      AND is_disabled = 0
);

DECLARE @SupportIdxCount INT = (
    SELECT COUNT(*)
    FROM (VALUES
        (N'dbo.WebsitePages',  N'IX_WebsitePages_SiteId_Published'),
        (N'dbo.WebsiteAssets', N'IX_WebsiteAssets_SiteId_Active')
    ) AS expected(TableName, IndexName)
    INNER JOIN sys.indexes i
        ON i.object_id = OBJECT_ID(expected.TableName)
       AND i.name = expected.IndexName
       AND i.is_disabled = 0
);

IF @TablesCount <> 4
   OR @PkCount <> 4
   OR @FkCount <> 5
   OR @CheckCount <> 15
   OR @UqCount <> 4
   OR @FilteredIdxCount <> 2
   OR @SupportIdxCount <> 2
    THROW 52299, 'Post-GO verification failed: Phase 12 migration objects are missing or incomplete.', 1;

SELECT
    N'PHASE_12_MIGRATION_VERIFIED' AS outcome,
    @TablesCount AS created_tables_count,
    @PkCount AS verified_pk_count,
    @FkCount AS verified_fk_count,
    @CheckCount AS verified_check_count,
    @UqCount AS verified_uq_count,
    @FilteredIdxCount AS verified_filtered_idx_count,
    @SupportIdxCount AS verified_support_idx_count;
