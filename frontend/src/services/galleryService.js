import api from "./api";

const API_BASE_URL =
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
    "http://localhost:5000/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export const resolveMediaUrl = (url) => {
    if (!url || typeof url !== "string") return "";
    const trimmed = url.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("/api/")) {
        return `${API_ORIGIN}${trimmed}`;
    }
    return trimmed;
};

export const listGalleryItems = async () => {
    const response = await api.get("/gallery");
    return response.data;
};

export const createGalleryItem = async (payload) => {
    const response = await api.post("/gallery", payload);
    return response.data;
};

export const updateGalleryItem = async (id, payload) => {
    const response = await api.put(`/gallery/${encodeURIComponent(id)}`, payload);
    return response.data;
};

export const reorderGalleryItems = async (orderedIds) => {
    const response = await api.patch("/gallery/reorder", { orderedIds });
    return response.data;
};

export const deleteGalleryItem = async (id) => {
    const response = await api.delete(`/gallery/${encodeURIComponent(id)}`);
    return response.data;
};
