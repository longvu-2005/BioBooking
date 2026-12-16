import api from "./api";

export const getBookings = async (params = {}, signal) => {
    const response = await api.get("/bookings", { params, signal });
    return response.data;
};

export const updateBookingStatus = async (id, status) => {
    const response = await api.patch(`/bookings/${id}/status`, { status });
    return response.data;
};
