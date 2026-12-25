-- LongBio | Phase 23 Group 23.7 Migration | Cross-Device Onboarding Recovery
-- Target database: BioBookingDB
-- Purpose:
--   Add OnboardingStatus and OnboardingStep columns to dbo.Profiles so First Bio Onboarding
--   progress is persisted in SQL Server and recoverable across browsers/devices.
-- Safety:
--   - Additive only. Existing Profiles default to OnboardingStatus = 'completed', OnboardingStep = NULL.
--   - Idempotent: safe to re-run without error.
--   - Uses GO batches between ADD COLUMN and ADD CONSTRAINT to avoid SQL Error 207.

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58401, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.Profiles', N'U') IS NULL
    THROW 58402, 'Prerequisite table dbo.Profiles must exist.', 1;

IF COL_LENGTH(N'dbo.Profiles', N'OnboardingStatus') IS NULL
BEGIN
    ALTER TABLE dbo.Profiles
        ADD OnboardingStatus VARCHAR(20) NOT NULL
            CONSTRAINT DF_Profiles_OnboardingStatus DEFAULT ('completed');
END
GO

IF COL_LENGTH(N'dbo.Profiles', N'OnboardingStep') IS NULL
BEGIN
    ALTER TABLE dbo.Profiles
        ADD OnboardingStep TINYINT NULL;
END
GO

IF OBJECT_ID(N'dbo.CK_Profiles_OnboardingStatus', N'C') IS NULL
BEGIN
    ALTER TABLE dbo.Profiles
        ADD CONSTRAINT CK_Profiles_OnboardingStatus
            CHECK (OnboardingStatus IN ('in_progress', 'completed'));
END
GO

IF OBJECT_ID(N'dbo.CK_Profiles_OnboardingStep', N'C') IS NULL
BEGIN
    ALTER TABLE dbo.Profiles
        ADD CONSTRAINT CK_Profiles_OnboardingStep
            CHECK (OnboardingStep IS NULL OR (OnboardingStep BETWEEN 1 AND 6));
END
GO

SELECT
    COUNT(*) AS TotalProfiles,
    SUM(CASE WHEN OnboardingStatus = 'completed' THEN 1 ELSE 0 END) AS CompletedProfiles,
    SUM(CASE WHEN OnboardingStatus = 'in_progress' THEN 1 ELSE 0 END) AS InProgressProfiles
FROM dbo.Profiles;
GO
