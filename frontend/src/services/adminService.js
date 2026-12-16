import api from "./api";

export const getAdminOverview = async (params = {}, signal) => {
    const response = await api.get("/admin/overview", { params, signal });
    return response.data;
};

export const getAdminOwners = async (params = {}, signal) => {
    const response = await api.get("/admin/owners", { params, signal });
    return response.data;
};

export const updateOwnerStatus = async (ownerId, isActive) => {
    if (typeof isActive !== "boolean") {
        throw new TypeError("isActive must be a boolean.");
    }
    const response = await api.patch(`/admin/owners/${ownerId}/status`, { isActive });
    return response.data;
};

export const getAdminShops = async (params = {}, signal) => {
    const response = await api.get("/admin/shops", { params, signal });
    return response.data;
};
