-- LongBio | Phase 18 Group 1 Migration | Review before executing manually.
-- Target database: BioBookingDB
-- Purpose:
--   1. Add additive BusinessType column to dbo.Profiles (DEFAULT 'spa_salon') + CHECK constraint.
--   2. Create dbo.ProfileModules table (FK -> dbo.Profiles, UQ (ProfileId, ModuleKey), CK_ProfileModules_ModuleKey).
--   3. Idempotently backfill default 'service_booking' module for existing spa_salon Profiles.
--   4. In-transaction post-checks before COMMIT (full ROLLBACK on any error).
-- Safety:
--   - Additive only. Does NOT drop, truncate, reset, or modify Services, Bookings, Availabilities, or Website* tables.
--   - Checks existence before creating column/table/constraints/indexes.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58100, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58101, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
    THROW 58102, 'Prerequisite table dbo.Profiles must exist.', 1;

IF NOT EXISTS (
    SELECT 1
    FROM sys.columns c
    INNER JOIN sys.types t ON c.user_type_id = t.user_type_id
    WHERE c.object_id = OBJECT_ID(N'dbo.Profiles')
      AND c.name = N'Id'
      AND t.name = N'uniqueidentifier'
      AND c.is_nullable = 0
)
    THROW 58103, 'Prerequisite check failed: dbo.Profiles.Id must be NOT NULL UNIQUEIDENTIFIER.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- 1. Extend dbo.Profiles with BusinessType (DEFAULT 'spa_salon' for all existing rows)
    IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NULL
    BEGIN
        ALTER TABLE dbo.Profiles
            ADD BusinessType VARCHAR(30) NOT NULL
                CONSTRAINT DF_Profiles_BusinessType DEFAULT ('spa_salon');
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_Profiles_BusinessType'
          AND parent_object_id = OBJECT_ID(N'dbo.Profiles')
    )
    BEGIN
        EXEC sp_executesql N'
            ALTER TABLE dbo.Profiles
                ADD CONSTRAINT CK_Profiles_BusinessType
                    CHECK (BusinessType IN (''spa_salon'', ''restaurant'', ''cafe''));
        ';
    END;

    -- 2. Create dbo.ProfileModules
    IF OBJECT_ID(N'dbo.ProfileModules', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.ProfileModules (
            Id UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_ProfileModules_Id DEFAULT NEWID(),
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            ModuleKey VARCHAR(50) NOT NULL,
            IsEnabled BIT NOT NULL
                CONSTRAINT DF_ProfileModules_IsEnabled DEFAULT (1),
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_ProfileModules_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_ProfileModules_UpdatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_ProfileModules PRIMARY KEY (Id),
            CONSTRAINT FK_ProfileModules_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT UQ_ProfileModules_Profile_Module UNIQUE (ProfileId, ModuleKey),
            CONSTRAINT CK_ProfileModules_ModuleKey
                CHECK (ModuleKey IN ('service_booking', 'menu_catalog', 'table_reservation'))
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_ProfileModules_ProfileId'
          AND object_id = OBJECT_ID(N'dbo.ProfileModules')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_ProfileModules_ProfileId
            ON dbo.ProfileModules (ProfileId)
            INCLUDE (ModuleKey, IsEnabled);
    END;

    -- 3. Backfill default 'service_booking' module for existing spa_salon Profiles (idempotent)
    -- Use dynamic SQL inside the same transaction so T-SQL compiles cleanly even when BusinessType was added above.
    EXEC sp_executesql N'
        INSERT INTO dbo.ProfileModules (ProfileId, ModuleKey, IsEnabled)
        SELECT p.Id, ''service_booking'', 1
        FROM dbo.Profiles p
        WHERE p.BusinessType = ''spa_salon''
          AND NOT EXISTS (
              SELECT 1
              FROM dbo.ProfileModules pm
              WHERE pm.ProfileId = p.Id
                AND pm.ModuleKey = ''service_booking''
          );
    ';

    -- 4. Atomic in-transaction post-checks
    IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NULL
        THROW 58110, 'Post-check failed: dbo.Profiles.BusinessType missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_Profiles_BusinessType'
          AND parent_object_id = OBJECT_ID(N'dbo.Profiles')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58111, 'Post-check failed: CK_Profiles_BusinessType missing or untrusted.', 1;

    IF OBJECT_ID(N'dbo.ProfileModules', N'U') IS NULL
        THROW 58112, 'Post-check failed: dbo.ProfileModules missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_ProfileModules_Profiles'
          AND parent_object_id = OBJECT_ID(N'dbo.ProfileModules')
          AND referenced_object_id = OBJECT_ID(N'dbo.Profiles')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58113, 'Post-check failed: FK_ProfileModules_Profiles invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.key_constraints
        WHERE name = N'UQ_ProfileModules_Profile_Module'
          AND parent_object_id = OBJECT_ID(N'dbo.ProfileModules')
          AND type = 'UQ'
    )
        THROW 58114, 'Post-check failed: UQ_ProfileModules_Profile_Module missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_ProfileModules_ModuleKey'
          AND parent_object_id = OBJECT_ID(N'dbo.ProfileModules')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58115, 'Post-check failed: CK_ProfileModules_ModuleKey missing or untrusted.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_ProfileModules_ProfileId'
          AND object_id = OBJECT_ID(N'dbo.ProfileModules')
    )
        THROW 58116, 'Post-check failed: IX_ProfileModules_ProfileId missing.', 1;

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
    N'PHASE_18_GROUP_1_MIGRATION_VERIFIED' AS VerificationTag,
    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NOT NULL THEN 1 ELSE 0 END AS HasBusinessTypeColumn,
    CASE WHEN OBJECT_ID(N'dbo.ProfileModules', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasProfileModulesTable,
    (SELECT COUNT(*) FROM dbo.Profiles) AS TotalProfiles,
    (SELECT COUNT(*) FROM dbo.ProfileModules) AS TotalProfileModules;
GO
