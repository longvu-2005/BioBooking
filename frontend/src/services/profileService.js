import api from "./api";

export const listMyProfiles = async () => {
    const response = await api.get("/profiles");
    return response.data;
};

export const createProfile = async (payload) => {
    const response = await api.post("/profiles", payload);
    return response.data;
};

export const getProfileById = async (profileId) => {
    const response = await api.get(`/profiles/${encodeURIComponent(profileId)}`);
    return response.data;
};

export const updateProfileById = async (profileId, payload) => {
    const response = await api.put(`/profiles/${encodeURIComponent(profileId)}`, payload);
    return response.data;
};

export const updateProfileModulesById = async (profileId, payload) => {
    const response = await api.patch(`/profiles/${encodeURIComponent(profileId)}/modules`, payload);
    return response.data;
};

export const getMyProfile = async () => {
    const response = await api.get("/profiles/me");
    return response.data;
};

export const updateMyProfile = async (payload) => {
    const response = await api.put("/profiles/me", payload);
    return response.data;
};

export const getBusinessTypes = async () => {
    const response = await api.get("/profiles/business-types");
    return response.data;
};

export const updateMyBusinessModules = async (payload) => {
    const response = await api.patch("/profiles/me/modules", payload);
    return response.data;
};

export const checkSlug = async (slug, signal, profileId = null) => {
    const response = await api.get(`/profiles/check-slug/${encodeURIComponent(slug)}`, {
        signal,
        ...(profileId ? { params: { profileId } } : {})
    });
    return response.data;
};
