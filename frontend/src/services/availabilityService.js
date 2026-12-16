import api from "./api";

export const getAvailabilities = async (signal) => {
    const response = await api.get("/availabilities", { signal });
    return response.data;
};

export const updateAvailabilities = async (availabilities) => {
    const response = await api.put("/availabilities", { availabilities });
    return response.data;
};
