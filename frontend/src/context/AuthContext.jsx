import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentUser } from "../services/authService";
import { listMyProfiles } from "../services/profileService";
import { setActiveProfileContext } from "../services/api";
import {
    AuthContext,
    getFirstBioOnboardingStorageKey,
    isFirstBioOnboardingInProgress,
    normalizeFirstBioOnboardingState,
    reconcileActiveProfile
} from "./authContextObject";

const ACTIVE_PROFILE_KEY_PREFIX = "activeProfileId_";

const getActiveProfileStorageKey = (accountId) =>
    accountId ? `${ACTIVE_PROFILE_KEY_PREFIX}${accountId}` : null;

const readStoredJson = (key) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const clearStoredActiveProfileKeys = () => {
    try {
        localStorage.removeItem("profile");
        for (let i = localStorage.length - 1; i >= 0; i -= 1) {
            const key = localStorage.key(i);
            if (key && key.startsWith(ACTIVE_PROFILE_KEY_PREFIX)) {
                localStorage.removeItem(key);
            }
        }
    } catch {
        // Ignore storage errors
    }
};

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [user, setUser] = useState(() => readStoredJson("user"));
    const [profiles, setProfiles] = useState([]);
    const [activeProfileId, setActiveProfileIdState] = useState(null);
    const [profilesLoading, setProfilesLoading] = useState(() => Boolean(localStorage.getItem("token")));
    const [isCheckingAuth, setIsCheckingAuth] = useState(() => Boolean(localStorage.getItem("token")));
    const [firstBioOnboardingState, setFirstBioOnboardingState] = useState(() => {
        const storedUser = readStoredJson("user");
        const key = getFirstBioOnboardingStorageKey(storedUser?.id);
        return key ? normalizeFirstBioOnboardingState(readStoredJson(key)) : null;
    });

    const activeProfileIdRef = useRef(activeProfileId);
    const userRef = useRef(user);
    useEffect(() => {
        activeProfileIdRef.current = activeProfileId;
    }, [activeProfileId]);
    useEffect(() => {
        userRef.current = user;
    }, [user]);

    const applyActiveProfileSelection = useCallback((nextList, preferredIds = [], accountIdOverride = null) => {
        const { activeProfileId: resolvedId, activeProfile: resolvedProfile } = reconcileActiveProfile(
            nextList,
            preferredIds
        );

        setActiveProfileIdState(resolvedId);
        activeProfileIdRef.current = resolvedId;
        setActiveProfileContext(resolvedId);

        const accountId = accountIdOverride || userRef.current?.id;
        const storageKey = getActiveProfileStorageKey(accountId);
        if (resolvedProfile && resolvedId) {
            localStorage.setItem("profile", JSON.stringify(resolvedProfile));
            if (storageKey) {
                localStorage.setItem(storageKey, resolvedId);
            }
        } else {
            localStorage.removeItem("profile");
            if (storageKey) {
                localStorage.removeItem(storageKey);
            }
        }

        return { activeProfileId: resolvedId, activeProfile: resolvedProfile };
    }, []);

    const refreshProfiles = useCallback(
        async ({ preferredProfileId = null, accountIdOverride = null } = {}) => {
            const currentToken = localStorage.getItem("token");
            const effectiveUser = userRef.current;
            const targetAccountId = accountIdOverride || effectiveUser?.id;

            if (!currentToken || (effectiveUser && effectiveUser.role !== "owner")) {
                setProfiles([]);
                applyActiveProfileSelection([], [], targetAccountId);
                setProfilesLoading(false);
                return [];
            }

            setProfilesLoading(true);
            try {
                const res = await listMyProfiles();
                const fetchedProfiles = Array.isArray(res?.data?.profiles) ? res.data.profiles : [];
                const storageKey = getActiveProfileStorageKey(targetAccountId);
                const storedActiveId = storageKey ? localStorage.getItem(storageKey) : null;

                setProfiles(fetchedProfiles);
                applyActiveProfileSelection(
                    fetchedProfiles,
                    [preferredProfileId, activeProfileIdRef.current, storedActiveId],
                    targetAccountId
                );
                return fetchedProfiles;
            } finally {
                setProfilesLoading(false);
            }
        },
        [applyActiveProfileSelection]
    );

    const clearAuthSession = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        clearStoredActiveProfileKeys();
        setActiveProfileContext(null);
        setToken(null);
        setUser(null);
        setProfiles([]);
        setActiveProfileIdState(null);
        activeProfileIdRef.current = null;
        setProfilesLoading(false);
        setFirstBioOnboardingState(null);
    }, []);

    const setFirstBioOnboardingProgress = useCallback((nextState) => {
        const accountId = userRef.current?.id;
        const key = getFirstBioOnboardingStorageKey(accountId);
        const normalized = normalizeFirstBioOnboardingState(nextState);
        setFirstBioOnboardingState(normalized);
        if (!key) {
            return;
        }
        try {
            if (normalized) {
                localStorage.setItem(key, JSON.stringify(normalized));
            } else {
                localStorage.removeItem(key);
            }
        } catch {
            // Ignore storage errors
        }
    }, []);

    const clearFirstBioOnboardingProgress = useCallback(() => {
        const accountId = userRef.current?.id;
        const key = getFirstBioOnboardingStorageKey(accountId);
        setFirstBioOnboardingState(null);
        if (!key) {
            return;
        }
        try {
            localStorage.removeItem(key);
        } catch {
            // Ignore storage errors
        }
    }, []);

    const switchProfile = useCallback(
        (profileId) => {
            if (!profileId || typeof profileId !== "string") {
                return false;
            }
            const exists = profiles.some((item) => item?.id === profileId);
            if (!exists) {
                return false;
            }
            applyActiveProfileSelection(profiles, [profileId]);
            return true;
        },
        [profiles, applyActiveProfileSelection]
    );

    const setAuthSession = useCallback(
        ({ token: nextToken, user: nextUser, profile: nextProfile, profiles: nextProfiles }) => {
            if (nextToken) {
                localStorage.setItem("token", nextToken);
                setToken(nextToken);
            }
            if (nextUser) {
                localStorage.setItem("user", JSON.stringify(nextUser));
                setUser(nextUser);
                userRef.current = nextUser;
                const key = getFirstBioOnboardingStorageKey(nextUser.id);
                setFirstBioOnboardingState(
                    key ? normalizeFirstBioOnboardingState(readStoredJson(key)) : null
                );
            }

            const effectiveRole = nextUser?.role || userRef.current?.role;
            const effectiveAccountId = nextUser?.id || userRef.current?.id;

            if (Array.isArray(nextProfiles)) {
                setProfiles(nextProfiles);
                applyActiveProfileSelection(
                    nextProfiles,
                    [nextProfile?.id, activeProfileIdRef.current],
                    effectiveAccountId
                );
                return;
            }

            if (nextProfile !== undefined) {
                if (nextProfile === null) {
                    setProfiles([]);
                    applyActiveProfileSelection([], [], effectiveAccountId);
                } else {
                    setProfiles((prev) => {
                        const idx = prev.findIndex((item) => item?.id === nextProfile.id);
                        const updatedList =
                            idx >= 0
                                ? prev.map((item, i) => (i === idx ? nextProfile : item))
                                : [...prev, nextProfile];
                        applyActiveProfileSelection(
                            updatedList,
                            [nextProfile.id],
                            effectiveAccountId
                        );
                        return updatedList;
                    });
                }
            }

            if (nextToken && effectiveRole === "owner") {
                refreshProfiles({
                    preferredProfileId: nextProfile?.id || null,
                    accountIdOverride: effectiveAccountId
                }).catch(() => {
                    // Fallback profile from login remains until next refresh
                });
            }
        },
        [applyActiveProfileSelection, refreshProfiles]
    );

    useEffect(() => {
        let isMounted = true;

        const verifySession = async () => {
            const storedToken = localStorage.getItem("token");
            if (!storedToken) {
                setActiveProfileContext(null);
                if (isMounted) {
                    setProfilesLoading(false);
                    setIsCheckingAuth(false);
                }
                return;
            }

            try {
                const res = await getCurrentUser();
                const freshUser = res?.data?.user;
                const freshProfile = res?.data?.profile;
                if (!isMounted || !freshUser) {
                    return;
                }

                localStorage.setItem("user", JSON.stringify(freshUser));
                setUser(freshUser);
                userRef.current = freshUser;
                const onboardingKey = getFirstBioOnboardingStorageKey(freshUser.id);
                setFirstBioOnboardingState(
                    onboardingKey
                        ? normalizeFirstBioOnboardingState(readStoredJson(onboardingKey))
                        : null
                );

                if (freshUser.role === "owner") {
                    try {
                        const listRes = await listMyProfiles();
                        if (!isMounted) return;
                        const fetchedProfiles = Array.isArray(listRes?.data?.profiles)
                            ? listRes.data.profiles
                            : [];
                        const storageKey = getActiveProfileStorageKey(freshUser.id);
                        const storedActiveId = storageKey ? localStorage.getItem(storageKey) : null;
                        setProfiles(fetchedProfiles);
                        applyActiveProfileSelection(
                            fetchedProfiles,
                            [storedActiveId, freshProfile?.id],
                            freshUser.id
                        );
                    } catch {
                        if (!isMounted) return;
                        const fallbackList = freshProfile ? [freshProfile] : [];
                        setProfiles(fallbackList);
                        applyActiveProfileSelection(fallbackList, [freshProfile?.id], freshUser.id);
                    }
                } else {
                    setProfiles([]);
                    applyActiveProfileSelection([], [], freshUser.id);
                }
            } catch (error) {
                const status = error.response?.status;
                const code = error.response?.data?.code;
                if (
                    isMounted &&
                    (status === 401 || status === 404 || (status === 403 && code === "ACCOUNT_DISABLED"))
                ) {
                    clearAuthSession();
                }
            } finally {
                if (isMounted) {
                    setProfilesLoading(false);
                    setIsCheckingAuth(false);
                }
            }
        };

        verifySession();

        const handleUnauthorized = () => {
            if (isMounted) {
                clearAuthSession();
            }
        };
        window.addEventListener("auth:unauthorized", handleUnauthorized);

        return () => {
            isMounted = false;
            window.removeEventListener("auth:unauthorized", handleUnauthorized);
        };
    }, [applyActiveProfileSelection, clearAuthSession]);

    const activeProfile = useMemo(
        () => profiles.find((item) => item?.id === activeProfileId) || null,
        [profiles, activeProfileId]
    );

    const isCompletingFirstBio = useMemo(
        () =>
            isFirstBioOnboardingInProgress({
                user,
                profilesLoading,
                profiles,
                onboardingState: firstBioOnboardingState
            }),
        [user, profilesLoading, profiles, firstBioOnboardingState]
    );

    const value = useMemo(
        () => ({
            token,
            user,
            profiles,
            activeProfileId,
            activeProfile,
            profile: activeProfile,
            profilesLoading,
            needsProfileSetup: Boolean(user?.role === "owner" && !profilesLoading && profiles.length === 0),
            isCompletingFirstBio,
            firstBioOnboardingState,
            setFirstBioOnboardingProgress,
            clearFirstBioOnboardingProgress,
            isAuthenticated: Boolean(token),
            isCheckingAuth,
            switchProfile,
            setActiveProfile: switchProfile,
            refreshProfiles,
            setAuthSession,
            clearAuthSession,
            logout: clearAuthSession
        }),
        [
            token,
            user,
            profiles,
            activeProfileId,
            activeProfile,
            profilesLoading,
            isCompletingFirstBio,
            firstBioOnboardingState,
            setFirstBioOnboardingProgress,
            clearFirstBioOnboardingProgress,
            isCheckingAuth,
            switchProfile,
            refreshProfiles,
            setAuthSession,
            clearAuthSession
        ]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
