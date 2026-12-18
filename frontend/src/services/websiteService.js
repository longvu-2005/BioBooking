import api from "./api";

export const getMySite = async (config = {}) => {
    const response = await api.get("/website/sites/me", config);
    return response.data;
};

export const createMySite = async (payload = {}) => {
    const response = await api.post("/website/sites", payload);
    return response.data;
};

export const listMyPages = async (config = {}) => {
    const response = await api.get("/website/pages", config);
    return response.data;
};

export const createPage = async (payload) => {
    const response = await api.post("/website/pages", payload);
    return response.data;
};

export const getPageById = async (pageId, config = {}) => {
    const response = await api.get(`/website/pages/${pageId}`, config);
    return response.data;
};

export const savePageDraft = async (pageId, payload) => {
    const response = await api.put(`/website/pages/${pageId}/draft`, payload);
    return response.data;
};

export const getPagePreview = async (pageId, config = {}) => {
    const response = await api.get(`/website/pages/${pageId}/preview`, config);
    return response.data;
};
