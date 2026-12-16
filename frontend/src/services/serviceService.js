import api from "./api";

export const getServices = async (params = {}, signal) => {
    const response = await api.get("/services", { params, signal });
    return response.data;
};

export const getServiceById = async (id) => {
    const response = await api.get(`/services/${id}`);
    return response.data;
};

export const createService = async (payload) => {
    const response = await api.post("/services", payload);
    return response.data;
};

export const updateService = async (id, payload) => {
    const response = await api.put(`/services/${id}`, payload);
    return response.data;
};

export const toggleServiceStatus = async (id) => {
    const response = await api.patch(`/services/${id}/toggle`);
    return response.data;
};

export const deleteService = async (id) => {
    const response = await api.delete(`/services/${id}`);
    return response.data;
};
