import api from "./api";

export const registerAccount = async ({ shopName, slug, email, password }) => {
    const response = await api.post("/auth/register", {
        shopName,
        slug,
        email,
        password
    });
    return response.data;
};

export const loginAccount = async ({ email, password }) => {
    const response = await api.post("/auth/login", { email, password });
    return response.data;
};

export const googleLoginAccount = async ({ credential }) => {
    const response = await api.post("/auth/google", { credential });
    return response.data;
};

export const getCurrentUser = async () => {
    const response = await api.get("/auth/me");
    return response.data;
};

export const updateAccountProfile = async ({ fullName }) => {
    const response = await api.put("/auth/account", { fullName });
    return response.data;
};

export const changeAccountPassword = async ({ currentPassword, newPassword }) => {
    const response = await api.put("/auth/change-password", {
        currentPassword,
        newPassword
    });
    return response.data;
};

export const requestPasswordResetOtp = async ({ email }) => {
    const response = await api.post("/auth/forgot-password", { email });
    return response.data;
};

export const resetPasswordWithOtp = async ({ email, otp, newPassword }) => {
    const response = await api.post("/auth/reset-password", {
        email,
        otp,
        newPassword
    });
    return response.data;
};
