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
        if (nextProfile) {
            localStorage.setItem("profile", JSON.stringify(nextProfile));
            setProfile(nextProfile);
        }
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
                if (isMounted && freshUser) {
                    localStorage.setItem("user", JSON.stringify(freshUser));
                    setUser(freshUser);
                }
            } catch (error) {
                const status = error.response?.status;
                if (isMounted && (status === 401 || status === 403 || status === 404)) {
                    clearAuthSession();
                }
            } finally {
                if (isMounted) {
                    setIsCheckingAuth(false);
                }
            }
        };

        verifySession();

        return () => {
            isMounted = false;
        };
    }, [clearAuthSession]);

    const value = useMemo(
        () => ({
            token,
            user,
            profile,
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
