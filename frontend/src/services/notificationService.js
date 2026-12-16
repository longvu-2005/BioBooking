import api from "./api";

export const getNotifications = async (signal) => {
    const response = await api.get("/notifications", { signal });
    return response.data;
};
