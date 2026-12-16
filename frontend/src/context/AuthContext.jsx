import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentUser } from "../services/authService";
import { AuthContext } from "./authContextObject";

const readStoredJson = (key) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const syncProfileStorage = (nextProfile, setProfile) => {
    if (nextProfile === undefined) {
        return;
    }
    if (nextProfile === null) {
        localStorage.removeItem("profile");
        setProfile(null);
        return;
    }
    localStorage.setItem("profile", JSON.stringify(nextProfile));
    setProfile(nextProfile);
};

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [user, setUser] = useState(() => readStoredJson("user"));
    const [profile, setProfile] = useState(() => readStoredJson("profile"));
    const [isCheckingAuth, setIsCheckingAuth] = useState(() => Boolean(localStorage.getItem("token")));

    const clearAuthSession = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        localStorage.removeItem("profile");
        setToken(null);
        setUser(null);
        setProfile(null);
    }, []);

    const setAuthSession = useCallback(({ token: nextToken, user: nextUser, profile: nextProfile }) => {
        if (nextToken) {
            localStorage.setItem("token", nextToken);
            setToken(nextToken);
        }
        if (nextUser) {
            localStorage.setItem("user", JSON.stringify(nextUser));
            setUser(nextUser);
        }
        syncProfileStorage(nextProfile, setProfile);
    }, []);

    useEffect(() => {
        let isMounted = true;

        const verifySession = async () => {
            const storedToken = localStorage.getItem("token");
            if (!storedToken) {
                if (isMounted) {
                    setIsCheckingAuth(false);
                }
                return;
            }

            try {
                const res = await getCurrentUser();
                const freshUser = res?.data?.user;
                const freshProfile = res?.data?.profile;
                if (isMounted && freshUser) {
                    localStorage.setItem("user", JSON.stringify(freshUser));
                    setUser(freshUser);
                    syncProfileStorage(freshProfile, setProfile);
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
    }, [clearAuthSession]);

    const value = useMemo(
        () => ({
            token,
            user,
            profile,
            needsProfileSetup: Boolean(user?.role === "owner" && !profile),
            isAuthenticated: Boolean(token),
            isCheckingAuth,
            setAuthSession,
            clearAuthSession,
            logout: clearAuthSession
        }),
        [token, user, profile, isCheckingAuth, setAuthSession, clearAuthSession]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
