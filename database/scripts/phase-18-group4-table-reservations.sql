-- LongBio | Phase 18 Group 4 Migration | Review before executing manually.
-- Target database: BioBookingDB
-- Prerequisites:
--   - Phase 18 Group 1 (Profiles.BusinessType, dbo.ProfileModules)
--   - Phase 18 Group 3 (dbo.RestaurantSettings, dbo.RestaurantTables)
-- Purpose:
--   1. Ensure UQ_RestaurantTables_Profile_Id (ProfileId, Id) on dbo.RestaurantTables.
--   2. Create dbo.TableReservations (FK -> dbo.Profiles, UQ (ProfileId, Id), CHECKs, indexes).
--   3. Create dbo.TableReservationTables (composite FKs enforcing same-Profile Reservation & Table).
--   4. Atomic in-transaction post-checks before COMMIT.
-- Safety:
--   - Additive only. Does NOT modify Bookings (Spa/Salon), Services, Availabilities, Menu*, or Website*.

IF @@TRANCOUNT <> 0 OR (@@OPTIONS & 2) <> 0
    THROW 58400, 'Use a new connection with implicit transactions OFF.', 1;

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 10000;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58401, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
   OR OBJECT_ID(N'dbo.RestaurantSettings', N'U') IS NULL
   OR OBJECT_ID(N'dbo.RestaurantTables', N'U') IS NULL
    THROW 58402, 'Prerequisite tables Profiles, RestaurantSettings, RestaurantTables must exist.', 1;

IF COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NULL
   OR OBJECT_ID(N'dbo.ProfileModules', N'U') IS NULL
    THROW 58403, 'Prerequisite Phase 18 Group 1 migration must be applied first.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- 1. Ensure UQ (ProfileId, Id) on dbo.RestaurantTables for composite FK
    IF NOT EXISTS (
        SELECT 1
        FROM sys.key_constraints
        WHERE name = N'UQ_RestaurantTables_Profile_Id'
          AND parent_object_id = OBJECT_ID(N'dbo.RestaurantTables')
          AND type = 'UQ'
    )
    BEGIN
        ALTER TABLE dbo.RestaurantTables
            ADD CONSTRAINT UQ_RestaurantTables_Profile_Id UNIQUE (ProfileId, Id);
    END;

    -- 2. Create dbo.TableReservations
    IF OBJECT_ID(N'dbo.TableReservations', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.TableReservations (
            Id UNIQUEIDENTIFIER NOT NULL
                CONSTRAINT DF_TableReservations_Id DEFAULT NEWID(),
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            CustomerName NVARCHAR(150) NOT NULL,
            CustomerPhone NVARCHAR(30) NOT NULL,
            CustomerEmail NVARCHAR(255) NULL,
            ReservationDate DATE NOT NULL,
            StartTime TIME NOT NULL,
            EndTime TIME NOT NULL,
            DurationMinutes INT NOT NULL,
            PartySize INT NOT NULL,
            AreaPreference NVARCHAR(100) NULL,
            CustomerNote NVARCHAR(1000) NULL,
            Status VARCHAR(30) NOT NULL
                CONSTRAINT DF_TableReservations_Status DEFAULT ('pending'),
            OwnerNote NVARCHAR(1000) NULL,
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_TableReservations_CreatedAt DEFAULT SYSUTCDATETIME(),
            UpdatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_TableReservations_UpdatedAt DEFAULT SYSUTCDATETIME(),
            ConfirmedAt DATETIME2 NULL,
            CancelledAt DATETIME2 NULL,
            CONSTRAINT PK_TableReservations PRIMARY KEY (Id),
            CONSTRAINT FK_TableReservations_Profiles FOREIGN KEY (ProfileId)
                REFERENCES dbo.Profiles (Id) ON DELETE NO ACTION,
            CONSTRAINT UQ_TableReservations_Profile_Id UNIQUE (ProfileId, Id),
            CONSTRAINT CK_TableReservations_CustomerName CHECK (LEN(LTRIM(RTRIM(CustomerName))) > 0),
            CONSTRAINT CK_TableReservations_CustomerPhone CHECK (LEN(LTRIM(RTRIM(CustomerPhone))) > 0),
            CONSTRAINT CK_TableReservations_PartySize CHECK (PartySize > 0 AND PartySize <= 200),
            CONSTRAINT CK_TableReservations_DurationMinutes CHECK (DurationMinutes BETWEEN 15 AND 720),
            CONSTRAINT CK_TableReservations_TimeRange CHECK (StartTime < EndTime),
            CONSTRAINT CK_TableReservations_Status
                CHECK (Status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed', 'no_show'))
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_TableReservations_Profile_Date_Status'
          AND object_id = OBJECT_ID(N'dbo.TableReservations')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_TableReservations_Profile_Date_Status
            ON dbo.TableReservations (ProfileId, ReservationDate, Status, StartTime)
            INCLUDE (EndTime, PartySize);
    END;

    -- 3. Create dbo.TableReservationTables
    IF OBJECT_ID(N'dbo.TableReservationTables', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.TableReservationTables (
            ReservationId UNIQUEIDENTIFIER NOT NULL,
            TableId UNIQUEIDENTIFIER NOT NULL,
            ProfileId UNIQUEIDENTIFIER NOT NULL,
            CreatedAt DATETIME2 NOT NULL
                CONSTRAINT DF_TableReservationTables_CreatedAt DEFAULT SYSUTCDATETIME(),
            CONSTRAINT PK_TableReservationTables PRIMARY KEY (ReservationId, TableId),
            CONSTRAINT FK_TableReservationTables_Reservation_SameProfile FOREIGN KEY (ProfileId, ReservationId)
                REFERENCES dbo.TableReservations (ProfileId, Id) ON DELETE NO ACTION,
            CONSTRAINT FK_TableReservationTables_Table_SameProfile FOREIGN KEY (ProfileId, TableId)
                REFERENCES dbo.RestaurantTables (ProfileId, Id) ON DELETE NO ACTION
        );
    END;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE name = N'IX_TableReservationTables_TableId'
          AND object_id = OBJECT_ID(N'dbo.TableReservationTables')
    )
    BEGIN
        CREATE NONCLUSTERED INDEX IX_TableReservationTables_TableId
            ON dbo.TableReservationTables (TableId)
            INCLUDE (ReservationId, ProfileId);
    END;

    -- 4. Atomic in-transaction post-checks
    IF OBJECT_ID(N'dbo.TableReservations', N'U') IS NULL
        THROW 58410, 'Post-check failed: dbo.TableReservations missing.', 1;

    IF OBJECT_ID(N'dbo.TableReservationTables', N'U') IS NULL
        THROW 58411, 'Post-check failed: dbo.TableReservationTables missing.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_TableReservations_Profiles'
          AND parent_object_id = OBJECT_ID(N'dbo.TableReservations')
          AND referenced_object_id = OBJECT_ID(N'dbo.Profiles')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58412, 'Post-check failed: FK_TableReservations_Profiles invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_TableReservationTables_Reservation_SameProfile'
          AND parent_object_id = OBJECT_ID(N'dbo.TableReservationTables')
          AND referenced_object_id = OBJECT_ID(N'dbo.TableReservations')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58413, 'Post-check failed: FK_TableReservationTables_Reservation_SameProfile invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE name = N'FK_TableReservationTables_Table_SameProfile'
          AND parent_object_id = OBJECT_ID(N'dbo.TableReservationTables')
          AND referenced_object_id = OBJECT_ID(N'dbo.RestaurantTables')
          AND delete_referential_action = 0
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58414, 'Post-check failed: FK_TableReservationTables_Table_SameProfile invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_TableReservations_TimeRange'
          AND parent_object_id = OBJECT_ID(N'dbo.TableReservations')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58415, 'Post-check failed: CK_TableReservations_TimeRange invalid.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM sys.check_constraints
        WHERE name = N'CK_TableReservations_Status'
          AND parent_object_id = OBJECT_ID(N'dbo.TableReservations')
          AND is_disabled = 0
          AND is_not_trusted = 0
    )
        THROW 58416, 'Post-check failed: CK_TableReservations_Status invalid.', 1;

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
    N'PHASE_18_GROUP_4_MIGRATION_VERIFIED' AS VerificationTag,
    CASE WHEN OBJECT_ID(N'dbo.TableReservations', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasTableReservations,
    CASE WHEN OBJECT_ID(N'dbo.TableReservationTables', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasTableReservationTables;
GO
