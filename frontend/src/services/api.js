import axios from "axios";

const API_BASE_URL = (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) || "http://localhost:5000/api";

const PUBLIC_AUTH_PATHS = [
    "/auth/login",
    "/auth/register",
    "/auth/google",
    "/auth/forgot-password",
    "/auth/verify-otp",
    "/auth/reset-password"
];

let activeProfileIdMemory = null;

export const setActiveProfileContext = (profileId) => {
    if (typeof profileId === "string" && profileId.trim().length > 0 && profileId !== "undefined" && profileId !== "null") {
        activeProfileIdMemory = profileId.trim();
        return;
    }
    activeProfileIdMemory = null;
};

export const getActiveProfileContext = () => activeProfileIdMemory;

export const shouldAttachProfileHeader = (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== "string") {
        return false;
    }
    let normalized = rawUrl.trim();
    if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
        try {
            const parsed = new URL(normalized);
            normalized = `${parsed.pathname}${parsed.search}`;
        } catch {
            return false;
        }
    }
    if (normalized.startsWith("/api/")) {
        normalized = normalized.slice(4);
    } else if (normalized === "/api") {
        normalized = "/";
    }
    if (!normalized.startsWith("/")) {
        normalized = `/${normalized}`;
    }

    if (
        normalized === "/auth" ||
        normalized.startsWith("/auth/") ||
        normalized === "/public" ||
        normalized.startsWith("/public/") ||
        normalized === "/admin" ||
        normalized.startsWith("/admin/") ||
        normalized === "/profiles" ||
        normalized.startsWith("/profiles/") ||
        normalized.startsWith("/website/templates")
    ) {
        return false;
    }

    if (normalized.includes("/website/assets/") && normalized.includes("token=")) {
        return false;
    }

    return true;
};

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    },
    timeout: 10000
});

let isHandlingUnauthorized = false;

export const applyAuthAndProfileHeaders = (config) => {
    const nextConfig = config || {};
    nextConfig.headers = nextConfig.headers || {};

    const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
    if (token) {
        isHandlingUnauthorized = false;
        nextConfig.headers.Authorization = `Bearer ${token}`;
    }

    if (shouldAttachProfileHeader(nextConfig.url) && activeProfileIdMemory) {
        nextConfig.headers["X-Profile-Id"] = activeProfileIdMemory;
    } else if (nextConfig.headers["X-Profile-Id"] !== undefined) {
        delete nextConfig.headers["X-Profile-Id"];
    }

    return nextConfig;
};

api.interceptors.request.use((config) => applyAuthAndProfileHeaders(config));

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const errorCode = error.response?.data?.code;
        const requestUrl = error.config?.url || "";
        const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) => requestUrl.includes(path));
        const isAccountDisabled = status === 403 && errorCode === "ACCOUNT_DISABLED";

        if (
            (status === 401 || isAccountDisabled) &&
            !isPublicAuthRequest &&
            typeof localStorage !== "undefined" &&
            localStorage.getItem("token")
        ) {
            if (!isHandlingUnauthorized) {
                isHandlingUnauthorized = true;
                window.dispatchEvent(new Event("auth:unauthorized"));
            }
        }

        return Promise.reject(error);
    }
);

export default api;
