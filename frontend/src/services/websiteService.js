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

export const getTemplates = async (params = {}, config = {}) => {
    const response = await api.get("/website/templates", { ...config, params });
    return response.data;
};

export const getTemplateDetail = async (templateId, config = {}) => {
    const response = await api.get(`/website/templates/${templateId}`, config);
    return response.data;
};

export const getTemplatePreview = async (templateId, config = {}) => {
    const response = await api.get(`/website/templates/${templateId}/preview`, config);
    return response.data;
};

export const createPageFromTemplate = async (payload) => {
    const response = await api.post("/website/pages/from-template", payload);
    return response.data;
};

export const uploadAsset = async (file, options = {}) => {
    const formData = new FormData();
    formData.append("file", file);

    const config = {};
    if (options.signal) config.signal = options.signal;
    if (typeof options.onUploadProgress === "function") {
        config.onUploadProgress = options.onUploadProgress;
    }

    // Do not set Content-Type manually so Axios/browser attaches multipart boundary
    const response = await api.post("/website/assets", formData, config);
    return response.data;
};

export const getAssets = async (params = {}, config = {}) => {
    const response = await api.get("/website/assets", { ...config, params });
    return response.data;
};

export const getAssetById = async (assetId, config = {}) => {
    const response = await api.get(`/website/assets/${assetId}`, config);
    return response.data;
};

export const deleteAsset = async (assetId) => {
    const response = await api.delete(`/website/assets/${assetId}`);
    return response.data;
};

export const getAssetFileUrl = (assetId) => {
    if (!assetId) return null;
    return `/api/public/assets/${encodeURIComponent(String(assetId))}`;
};

export const getOwnerAssetFileUrl = (assetId) => {
    if (!assetId) return null;
    return `/api/website/assets/${encodeURIComponent(String(assetId))}/file`;
};

export const formatAssetApiError = (err, fallback = "Thao tác với hình ảnh thất bại.") => {
    const status = err?.response?.status;
    const serverMsg = err?.response?.data?.message;
    if (status === 413) return serverMsg || "Kích thước ảnh vượt quá giới hạn 2 MB.";
    if (status === 409) return serverMsg || "Ảnh đang được sử dụng trong trang và không thể xóa.";
    if (status === 404) return serverMsg || "Không tìm thấy hình ảnh hoặc bạn không có quyền truy cập.";
    if (status === 403) return serverMsg || "Chỉ tài khoản chủ tiệm (owner) mới có quyền thực hiện.";
    if (status === 401) return serverMsg || "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    if (status === 400) return serverMsg || "Dữ liệu tệp ảnh không hợp lệ.";
    if (status >= 500) return serverMsg || "Lỗi máy chủ khi xử lý hình ảnh. Vui lòng thử lại.";
    return serverMsg || err?.message || fallback;
};
