import api from "./api";

export const listReservations = async (filters = {}, signal) => {
    const params = {};
    if (filters.status && filters.status !== "all") {
        params.status = filters.status;
    }
    if (filters.date && filters.date.trim()) {
        params.date = filters.date.trim();
    }
    if (filters.search && filters.search.trim()) {
        params.search = filters.search.trim();
    }
    const res = await api.get("/restaurant/reservations", { params, signal });
    return res.data;
};

export const getReservationById = async (id, signal) => {
    const res = await api.get(`/restaurant/reservations/${encodeURIComponent(id)}`, { signal });
    return res.data;
};

export const confirmReservation = async (id, ownerNote = "") => {
    const res = await api.patch(`/restaurant/reservations/${encodeURIComponent(id)}/confirm`, {
        ownerNote
    });
    return res.data;
};

export const rejectReservation = async (id, ownerNote = "") => {
    const res = await api.patch(`/restaurant/reservations/${encodeURIComponent(id)}/reject`, {
        ownerNote
    });
    return res.data;
};

export const cancelReservation = async (id, ownerNote = "") => {
    const res = await api.patch(`/restaurant/reservations/${encodeURIComponent(id)}/cancel`, {
        ownerNote
    });
    return res.data;
};

export const completeReservation = async (id, ownerNote = "") => {
    const res = await api.patch(`/restaurant/reservations/${encodeURIComponent(id)}/complete`, {
        ownerNote
    });
    return res.data;
};

export const noShowReservation = async (id, ownerNote = "") => {
    const res = await api.patch(`/restaurant/reservations/${encodeURIComponent(id)}/no-show`, {
        ownerNote
    });
    return res.data;
};
