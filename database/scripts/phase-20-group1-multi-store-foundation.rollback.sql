-- LongBio | Phase 20 Group 20.1 Rollback | Multi-Store Database Foundation
-- Target database: BioBookingDB
-- Safety:
--   - Refuses rollback if any AccountId currently owns more than 1 Profile.
--   - Never deletes or modifies existing Profiles rows.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58210, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58211, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
    THROW 58212, 'Prerequisite table dbo.Profiles must exist.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF EXISTS (
        SELECT 1
        FROM dbo.Profiles
        GROUP BY AccountId
        HAVING COUNT(*) > 1
    )
        THROW 58213, 'Rollback aborted: at least one AccountId already owns multiple Profiles. Do not delete data automatically.', 1;

    IF EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_Profiles_AccountId'
          AND object_id = OBJECT_ID(N'dbo.Profiles')
    )
    BEGIN
        DROP INDEX IX_Profiles_AccountId ON dbo.Profiles;
    END;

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
          AND i.is_primary_key = 0
        GROUP BY i.index_id
        HAVING COUNT(*) = 1
           AND MAX(c.name) = N'AccountId'
    )
    BEGIN
        ALTER TABLE dbo.Profiles
            ADD CONSTRAINT UQ_Profiles_AccountId UNIQUE (AccountId);
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
