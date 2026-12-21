-- LongBio | Phase 20 Group 20.1 Migration | Multi-Store Database Foundation
-- Target database: BioBookingDB
-- Purpose:
--   1. Dynamically locate and drop any UNIQUE constraint or UNIQUE index on dbo.Profiles(AccountId)
--      so one Owner (Accounts) can own multiple Business Profiles (Profiles).
--   2. Create non-unique index IX_Profiles_AccountId on dbo.Profiles(AccountId) if an equivalent does not exist.
--   3. Preserve all existing data, ProfileIds, AccountIds, Slugs, FK_Profiles_Accounts,
--      UNIQUE(Profiles.Slug), and UQ_WebsiteSites_ProfileId.
-- Safety:
--   - Does NOT delete, truncate, reset, or alter any rows in dbo.Profiles or related tables.
--   - Idempotent: safe to re-run without error.
--   - In-transaction pre-checks and post-checks before COMMIT (full ROLLBACK on any error).

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58200, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58201, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
    THROW 58202, 'Prerequisite table dbo.Profiles must exist.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.columns c
    INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
    WHERE c.object_id = OBJECT_ID(N'dbo.Profiles')
      AND c.name = N'AccountId'
      AND t.name = N'uniqueidentifier'
      AND c.is_nullable = 0
)
    THROW 58203, 'Prerequisite check failed: dbo.Profiles.AccountId must be NOT NULL UNIQUEIDENTIFIER.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @BeforeProfileCount INT = (SELECT COUNT(*) FROM dbo.Profiles);

    -- 1. Drop any single-column UNIQUE constraint on dbo.Profiles(AccountId)
    DECLARE @ConstraintName SYSNAME;
    SELECT TOP 1 @ConstraintName = kc.name
    FROM sys.key_constraints kc
    INNER JOIN sys.indexes i
        ON kc.parent_object_id = i.object_id
       AND kc.unique_index_id = i.index_id
    INNER JOIN sys.index_columns ic
        ON i.object_id = ic.object_id
       AND i.index_id = ic.index_id
       AND ic.is_included_column = 0
    INNER JOIN sys.columns c
        ON ic.object_id = c.object_id
       AND ic.column_id = c.column_id
    WHERE kc.parent_object_id = OBJECT_ID(N'dbo.Profiles')
      AND kc.type = N'UQ'
      AND i.is_primary_key = 0
    GROUP BY kc.name
    HAVING COUNT(*) = 1
       AND MAX(c.name) = N'AccountId';

    WHILE @ConstraintName IS NOT NULL
    BEGIN
        DECLARE @DropConstraintSql NVARCHAR(MAX) =
            N'ALTER TABLE dbo.Profiles DROP CONSTRAINT ' + QUOTENAME(@ConstraintName) + N';';
        EXEC sp_executesql @DropConstraintSql;

        SET @ConstraintName = NULL;
        SELECT TOP 1 @ConstraintName = kc.name
        FROM sys.key_constraints kc
        INNER JOIN sys.indexes i
            ON kc.parent_object_id = i.object_id
           AND kc.unique_index_id = i.index_id
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id
           AND i.index_id = ic.index_id
           AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id
           AND ic.column_id = c.column_id
        WHERE kc.parent_object_id = OBJECT_ID(N'dbo.Profiles')
          AND kc.type = N'UQ'
          AND i.is_primary_key = 0
        GROUP BY kc.name
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'AccountId';
    END;

    -- 2. Drop any standalone single-column UNIQUE index on dbo.Profiles(AccountId)
    DECLARE @UniqueIndexName SYSNAME;
    SELECT TOP 1 @UniqueIndexName = i.name
    FROM sys.indexes i
    INNER JOIN sys.index_columns ic
        ON i.object_id = ic.object_id
       AND i.index_id = ic.index_id
       AND ic.is_included_column = 0
    INNER JOIN sys.columns c
        ON ic.object_id = c.object_id
       AND ic.column_id = c.column_id
    WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
      AND i.is_unique = 1
      AND i.is_unique_constraint = 0
      AND i.is_primary_key = 0
    GROUP BY i.name
    HAVING COUNT(*) = 1
       AND MAX(c.name) = N'AccountId';

    WHILE @UniqueIndexName IS NOT NULL
    BEGIN
        DECLARE @DropIndexSql NVARCHAR(MAX) =
            N'DROP INDEX ' + QUOTENAME(@UniqueIndexName) + N' ON dbo.Profiles;';
        EXEC sp_executesql @DropIndexSql;

        SET @UniqueIndexName = NULL;
        SELECT TOP 1 @UniqueIndexName = i.name
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id
           AND i.index_id = ic.index_id
           AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id
           AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 1
          AND i.is_unique_constraint = 0
          AND i.is_primary_key = 0
        GROUP BY i.name
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'AccountId';
    END;

    -- 3. Create non-unique index IX_Profiles_AccountId if no equivalent index exists
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id
           AND i.index_id = ic.index_id
           AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id
           AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 0
          AND i.is_primary_key = 0
          AND i.type > 0
        GROUP BY i.index_id
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'AccountId'
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_Profiles_AccountId
            ON dbo.Profiles (AccountId);
    END;

    -- 4. In-transaction post-checks
    DECLARE @AfterProfileCount INT = (SELECT COUNT(*) FROM dbo.Profiles);
    IF @AfterProfileCount <> @BeforeProfileCount
        THROW 58204, 'Post-check failed: dbo.Profiles row count changed during migration.', 1;

    IF EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id
           AND i.index_id = ic.index_id
           AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id
           AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 1
          AND i.is_primary_key = 0
        GROUP BY i.index_id
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'AccountId'
    )
        THROW 58205, 'Post-check failed: UNIQUE constraint/index still exists on dbo.Profiles(AccountId).', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id
           AND i.index_id = ic.index_id
           AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id
           AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 0
          AND i.type > 0
        GROUP BY i.index_id
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'AccountId'
    )
        THROW 58206, 'Post-check failed: Non-unique index on dbo.Profiles(AccountId) was not found.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id
           AND i.index_id = ic.index_id
           AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id
           AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 1
        GROUP BY i.index_id
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'Slug'
    )
        THROW 58207, 'Post-check failed: UNIQUE constraint on dbo.Profiles(Slug) must remain intact.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys fk
        INNER JOIN sys.foreign_key_columns fkc
            ON fk.object_id = fkc.constraint_object_id
        INNER JOIN sys.columns c
            ON fkc.parent_object_id = c.object_id
           AND fkc.parent_column_id = c.column_id
        WHERE fk.parent_object_id = OBJECT_ID(N'dbo.Profiles')
          AND fk.referenced_object_id = OBJECT_ID(N'dbo.Accounts')
          AND c.name = N'AccountId'
    )
        THROW 58208, 'Post-check failed: Foreign key dbo.Profiles(AccountId) -> dbo.Accounts(Id) must remain intact.', 1;

    IF OBJECT_ID(N'dbo.WebsiteSites', N'U') IS NOT NULL
       AND NOT EXISTS (
            SELECT 1
            FROM sys.indexes i
            INNER JOIN sys.index_columns ic
                ON i.object_id = ic.object_id
               AND i.index_id = ic.index_id
               AND ic.is_included_column = 0
            INNER JOIN sys.columns c
                ON ic.object_id = c.object_id
               AND ic.column_id = c.column_id
            WHERE i.object_id = OBJECT_ID(N'dbo.WebsiteSites')
              AND i.is_unique = 1
            GROUP BY i.index_id
            HAVING COUNT(*) = 1
               AND MAX(c.name) = N'ProfileId'
       )
        THROW 58209, 'Post-check failed: UNIQUE constraint on dbo.WebsiteSites(ProfileId) must remain intact.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
