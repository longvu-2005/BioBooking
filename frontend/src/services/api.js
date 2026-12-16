import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const PUBLIC_AUTH_PATHS = [
    "/auth/login",
    "/auth/register",
    "/auth/google",
    "/auth/forgot-password",
    "/auth/verify-otp",
    "/auth/reset-password"
];

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    },
    timeout: 10000
});

let isHandlingUnauthorized = false;

api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");
    if (token) {
        isHandlingUnauthorized = false;
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const errorCode = error.response?.data?.code;
        const requestUrl = error.config?.url || "";
        const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) => requestUrl.includes(path));
        const isAccountDisabled = status === 403 && errorCode === "ACCOUNT_DISABLED";

        if ((status === 401 || isAccountDisabled) && !isPublicAuthRequest && localStorage.getItem("token")) {
            if (!isHandlingUnauthorized) {
                isHandlingUnauthorized = true;
                window.dispatchEvent(new Event("auth:unauthorized"));
            }
        }

        return Promise.reject(error);
    }
);

export default api;
