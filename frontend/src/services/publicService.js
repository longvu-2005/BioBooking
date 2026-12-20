import api from "./api";

export const getPublicBio = async (slug, signal) => {
    const response = await api.get(`/public/${encodeURIComponent(slug)}`, { signal });
    return response.data;
};

export const getPublicSlots = async (slug, serviceId, date, signal) => {
    const response = await api.get(`/public/${encodeURIComponent(slug)}/slots`, {
        params: { serviceId, date },
        signal
    });
    return response.data;
};

export const createPublicBooking = async (slug, payload) => {
    const response = await api.post(`/public/${encodeURIComponent(slug)}/bookings`, payload);
    return response.data;
};

export const getPublicWebsiteOverview = async (slug, signal) => {
    const response = await api.get(`/public/${encodeURIComponent(slug)}/website`, { signal });
    return response.data;
};

export const getPublicPublishedPage = async (slug, pageSlug, signal) => {
    const response = await api.get(
        `/public/${encodeURIComponent(slug)}/pages/${encodeURIComponent(pageSlug)}`,
        { signal }
    );
    return response.data;
};
