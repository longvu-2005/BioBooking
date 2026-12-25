-- LongBio | Phase 23 Group 23.7 Preflight & Postcheck
SET NOCOUNT ON;

SELECT
    DB_NAME() AS CurrentDatabase,
    @@SERVERNAME AS ServerInstance,
    (SELECT COUNT(*) FROM dbo.Profiles) AS ProfileCount,
    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'OnboardingStatus') IS NOT NULL THEN 1 ELSE 0 END AS HasOnboardingStatus,
    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'OnboardingStep') IS NOT NULL THEN 1 ELSE 0 END AS HasOnboardingStep,
    CASE WHEN OBJECT_ID(N'dbo.CK_Profiles_OnboardingStatus', N'C') IS NOT NULL THEN 1 ELSE 0 END AS HasOnboardingStatusCheck,
    CASE WHEN OBJECT_ID(N'dbo.CK_Profiles_OnboardingStep', N'C') IS NOT NULL THEN 1 ELSE 0 END AS HasOnboardingStepCheck;
GO
