import api from "./api";

export const getAdminOverview = async (params = {}, signal) => {
    const response = await api.get("/admin/overview", { params, signal });
    return response.data;
};

export const getAdminOwners = async (params = {}, signal) => {
    const response = await api.get("/admin/owners", { params, signal });
    return response.data;
};

export const toggleOwnerActive = async (ownerId) => {
    const response = await api.patch(`/admin/owners/${ownerId}/toggle-active`);
    return response.data;
};

export const getAdminShops = async (params = {}, signal) => {
    const response = await api.get("/admin/shops", { params, signal });
    return response.data;
};
