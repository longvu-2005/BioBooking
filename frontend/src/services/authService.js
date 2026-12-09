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
