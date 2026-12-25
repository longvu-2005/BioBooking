import { createContext } from "react";

export const AuthContext = createContext(null);

export const reconcileActiveProfile = (profileList, preferredIds = []) => {
    if (!Array.isArray(profileList) || profileList.length === 0) {
        return { activeProfileId: null, activeProfile: null };
    }

    for (const candidateId of preferredIds) {
        if (typeof candidateId === "string" && candidateId.trim()) {
            const found = profileList.find((item) => item?.id === candidateId);
            if (found) {
                return { activeProfileId: found.id, activeProfile: found };
            }
        }
    }

    return { activeProfileId: profileList[0].id, activeProfile: profileList[0] };
};

export const FIRST_BIO_ONBOARDING_KEY_PREFIX = "longbio_first_bio_onboarding_";

export const getFirstBioOnboardingStorageKey = (accountId) =>
    accountId ? `${FIRST_BIO_ONBOARDING_KEY_PREFIX}${accountId}` : null;

export const normalizeFirstBioOnboardingState = (raw) => {
    if (!raw || typeof raw !== "object") {
        return null;
    }

    const numericStep = Number(raw.step);
    const step = Number.isInteger(numericStep)
        ? Math.min(6, Math.max(1, numericStep))
        : 1;

    return {
        profileId: typeof raw.profileId === "string" && raw.profileId.trim() ? raw.profileId.trim() : null,
        step,
        bioTypeOption:
            typeof raw.bioTypeOption === "string" && raw.bioTypeOption.trim()
                ? raw.bioTypeOption.trim()
                : null,
        isPublished: Boolean(raw.isPublished)
    };
};

export const findOnboardingProfile = (profiles) => {
    if (!Array.isArray(profiles)) {
        return null;
    }
    return profiles.find((item) => item?.onboardingStatus === "in_progress") || null;
};

export const isFirstBioOnboardingInProgress = ({
    user,
    profilesLoading,
    profiles,
    onboardingState
}) => {
    if (!user || user.role !== "owner") {
        return false;
    }

    if (findOnboardingProfile(profiles)) {
        return true;
    }

    if (!onboardingState || onboardingState.isPublished || !onboardingState.profileId) {
        return false;
    }

    if (profilesLoading) {
        return true;
    }

    if (!Array.isArray(profiles) || profiles.length === 0) {
        return false;
    }

    return profiles.some(
        (item) =>
            item?.id === onboardingState.profileId && item?.onboardingStatus !== "completed"
    );
};
