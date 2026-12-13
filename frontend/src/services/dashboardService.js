import api from "./api";

export const getDashboardOverview = async (signal) => {
    const response = await api.get("/dashboard/overview", { signal });
    return response.data;
};
