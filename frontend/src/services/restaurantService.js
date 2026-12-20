import api from "./api";

export const getRestaurantSettings = async (signal) => {
    const res = await api.get("/restaurant/settings", { signal });
    return res.data;
};

export const updateRestaurantSettings = async (payload) => {
    const res = await api.put("/restaurant/settings", payload);
    return res.data;
};

export const listRestaurantTables = async (filters = {}, signal) => {
    const params = {};
    if (filters.areaName && filters.areaName !== "all") {
        params.areaName = filters.areaName;
    }
    if (filters.status && filters.status !== "all") {
        params.status = filters.status;
    }
    if (filters.search && filters.search.trim()) {
        params.search = filters.search.trim();
    }
    const res = await api.get("/restaurant/tables", { params, signal });
    return res.data;
};

export const getRestaurantTableById = async (id, signal) => {
    const res = await api.get(`/restaurant/tables/${encodeURIComponent(id)}`, { signal });
    return res.data;
};

export const createRestaurantTable = async (payload) => {
    const res = await api.post("/restaurant/tables", payload);
    return res.data;
};

export const updateRestaurantTable = async (id, payload) => {
    const res = await api.put(`/restaurant/tables/${encodeURIComponent(id)}`, payload);
    return res.data;
};

export const updateRestaurantTableStatus = async (id, status) => {
    const res = await api.patch(`/restaurant/tables/${encodeURIComponent(id)}/status`, { status });
    return res.data;
};

export const deleteRestaurantTable = async (id) => {
    const res = await api.delete(`/restaurant/tables/${encodeURIComponent(id)}`);
    return res.data;
};

export const reorderRestaurantTables = async (orderedIds) => {
    const res = await api.patch("/restaurant/tables/reorder", { orderedIds });
    return res.data;
};
