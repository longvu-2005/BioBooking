-- LongBio | Phase 23 Group 23.7 Rollback | Cross-Device Onboarding Recovery
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'BioBookingDB'
    THROW 58411, 'Connected database must be BioBookingDB.', 1;

IF OBJECT_ID(N'dbo.CK_Profiles_OnboardingStep', N'C') IS NOT NULL
    ALTER TABLE dbo.Profiles DROP CONSTRAINT CK_Profiles_OnboardingStep;

IF OBJECT_ID(N'dbo.CK_Profiles_OnboardingStatus', N'C') IS NOT NULL
    ALTER TABLE dbo.Profiles DROP CONSTRAINT CK_Profiles_OnboardingStatus;

IF OBJECT_ID(N'dbo.DF_Profiles_OnboardingStatus', N'D') IS NOT NULL
    ALTER TABLE dbo.Profiles DROP CONSTRAINT DF_Profiles_OnboardingStatus;

IF COL_LENGTH(N'dbo.Profiles', N'OnboardingStep') IS NOT NULL
    ALTER TABLE dbo.Profiles DROP COLUMN OnboardingStep;

IF COL_LENGTH(N'dbo.Profiles', N'OnboardingStatus') IS NOT NULL
    ALTER TABLE dbo.Profiles DROP COLUMN OnboardingStatus;
GO
