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
