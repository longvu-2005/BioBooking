import api from "./api";

export const listMenuCategories = async (signal) => {
    const res = await api.get("/menu/categories", { signal });
    return res.data;
};

export const createMenuCategory = async (payload) => {
    const res = await api.post("/menu/categories", payload);
    return res.data;
};

export const updateMenuCategory = async (id, payload) => {
    const res = await api.put(`/menu/categories/${encodeURIComponent(id)}`, payload);
    return res.data;
};

export const updateMenuCategoryStatus = async (id, isActive) => {
    const res = await api.patch(`/menu/categories/${encodeURIComponent(id)}/status`, { isActive });
    return res.data;
};

export const deleteMenuCategory = async (id, { unassign = false } = {}) => {
    const res = await api.delete(`/menu/categories/${encodeURIComponent(id)}`, {
        params: unassign ? { unassign: "true" } : undefined
    });
    return res.data;
};

export const reorderMenuCategories = async (orderedIds) => {
    const res = await api.patch("/menu/categories/reorder", { orderedIds });
    return res.data;
};

export const listMenuItems = async (filters = {}, signal) => {
    const params = {};
    if (filters.categoryId && filters.categoryId !== "all") {
        params.categoryId = filters.categoryId;
    }
    if (filters.status && filters.status !== "all") {
        params.status = filters.status;
    }
    if (filters.search && filters.search.trim()) {
        params.search = filters.search.trim();
    }
    const res = await api.get("/menu/items", { params, signal });
    return res.data;
};

export const getMenuItemById = async (id, signal) => {
    const res = await api.get(`/menu/items/${encodeURIComponent(id)}`, { signal });
    return res.data;
};

export const createMenuItem = async (payload) => {
    const res = await api.post("/menu/items", payload);
    return res.data;
};

export const updateMenuItem = async (id, payload) => {
    const res = await api.put(`/menu/items/${encodeURIComponent(id)}`, payload);
    return res.data;
};

export const updateMenuItemAvailability = async (id, availabilityStatus) => {
    const res = await api.patch(`/menu/items/${encodeURIComponent(id)}/availability`, {
        availabilityStatus
    });
    return res.data;
};

export const deleteMenuItem = async (id) => {
    const res = await api.delete(`/menu/items/${encodeURIComponent(id)}`);
    return res.data;
};

export const reorderMenuItems = async (orderedIds) => {
    const res = await api.patch("/menu/items/reorder", { orderedIds });
    return res.data;
};
