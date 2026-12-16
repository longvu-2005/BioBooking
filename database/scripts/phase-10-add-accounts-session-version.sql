-- LongBio | AUTH-01 / AUTH-02 Migration | Review before executing manually.
-- Target database: BioBookingDB
-- Purpose: Add non-null SessionVersion column with DEFAULT (1) and CHECK (SessionVersion >= 1) to dbo.Accounts.
-- One-time migration: stops safely if column or constraints already exist.
-- Do not run on a shared or implicit-transaction connection.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 52100, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 52101, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Accounts', N'U') IS NULL
    THROW 52102, 'Table dbo.Accounts does not exist.', 1;

IF COL_LENGTH(N'dbo.Accounts', N'SessionVersion') IS NOT NULL
    THROW 52103, 'Column dbo.Accounts.SessionVersion already exists.', 1;

IF EXISTS (
    SELECT 1
    FROM sys.default_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.Accounts')
      AND name = N'DF_Accounts_SessionVersion'
)
    THROW 52104, 'Default constraint DF_Accounts_SessionVersion already exists.', 1;

IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.Accounts')
      AND name = N'CK_Accounts_SessionVersion_Positive'
)
    THROW 52105, 'Check constraint CK_Accounts_SessionVersion_Positive already exists.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    ALTER TABLE dbo.Accounts
    ADD SessionVersion INT NOT NULL
        CONSTRAINT DF_Accounts_SessionVersion DEFAULT (1) WITH VALUES
        CONSTRAINT CK_Accounts_SessionVersion_Positive CHECK (SessionVersion >= 1);

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- Automated post-migration verification
DECLARE @ColId int = COLUMNPROPERTY(OBJECT_ID(N'dbo.Accounts'), N'SessionVersion', 'ColumnId');

IF NOT EXISTS (
    SELECT 1
    FROM sys.columns
    WHERE object_id = OBJECT_ID(N'dbo.Accounts')
      AND column_id = @ColId
      AND name = N'SessionVersion'
      AND TYPE_NAME(system_type_id) = N'int'
      AND is_nullable = 0
)
    THROW 52106, 'Post-check failed: dbo.Accounts.SessionVersion must be INT NOT NULL.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.default_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.Accounts')
      AND parent_column_id = @ColId
      AND name = N'DF_Accounts_SessionVersion'
      AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(definition, N'(', N''), N')', N''), N' ', N''), NCHAR(9), N''), NCHAR(10), N''), NCHAR(13), N'') = N'1'
)
    THROW 52107, 'Post-check failed: DF_Accounts_SessionVersion missing or has unexpected definition.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'dbo.Accounts')
      AND parent_column_id = @ColId
      AND name = N'CK_Accounts_SessionVersion_Positive'
      AND is_disabled = 0
      AND is_not_trusted = 0
      AND is_not_for_replication = 0
      AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(definition, N'[', N''), N']', N''), N'(', N''), N')', N''), N' ', N''), NCHAR(9), N''), NCHAR(10), N''), NCHAR(13), N'')
          IN (N'SessionVersion>=1', N'1<=SessionVersion')
)
    THROW 52108, 'Post-check failed: CK_Accounts_SessionVersion_Positive missing, untrusted, replication-exempt, or has unexpected definition.', 1;

IF EXISTS (
    SELECT 1
    FROM dbo.Accounts
    WHERE SessionVersion IS NULL OR SessionVersion < 1
)
    THROW 52109, 'Post-check failed: Found account rows with NULL or SessionVersion < 1.', 1;

SELECT
    N'MIGRATION_VERIFIED' AS outcome,
    c.TABLE_SCHEMA,
    c.TABLE_NAME,
    c.COLUMN_NAME,
    c.DATA_TYPE,
    c.IS_NULLABLE,
    dc.name AS default_constraint_name,
    dc.definition AS default_definition,
    cc.name AS check_constraint_name,
    cc.definition AS check_definition,
    cc.is_disabled,
    cc.is_not_trusted,
    cc.is_not_for_replication,
    (SELECT COUNT(*) FROM dbo.Accounts) AS total_accounts
FROM INFORMATION_SCHEMA.COLUMNS c
INNER JOIN sys.default_constraints dc
    ON dc.parent_object_id = OBJECT_ID(N'dbo.Accounts')
   AND dc.parent_column_id = @ColId
   AND dc.name = N'DF_Accounts_SessionVersion'
INNER JOIN sys.check_constraints cc
    ON cc.parent_object_id = OBJECT_ID(N'dbo.Accounts')
   AND cc.name = N'CK_Accounts_SessionVersion_Positive'
WHERE c.TABLE_SCHEMA = N'dbo'
  AND c.TABLE_NAME = N'Accounts'
  AND c.COLUMN_NAME = N'SessionVersion';
