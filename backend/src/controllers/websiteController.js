const websiteService = require("../services/websiteService");

const getMySite = async (req, res, next) => {
    try {
        const site = await websiteService.getMySite(req.user.id, req.user.role, req.requestedProfileId ?? null);
        return res.status(200).json({ success: true, data: { site } });
    } catch (error) {
        return next(error);
    }
};

const createMySite = async (req, res, next) => {
    try {
        const site = await websiteService.createMySite(req.user.id, req.user.role, req.body || {}, req.requestedProfileId ?? null);
        return res.status(201).json({
            success: true,
            message: "Khởi tạo Website Site thành công.",
            data: { site }
        });
    } catch (error) {
        return next(error);
    }
};

const listMyPages = async (req, res, next) => {
    try {
        const pages = await websiteService.listMyPages(req.user.id, req.user.role, req.requestedProfileId ?? null);
        return res.status(200).json({ success: true, data: { pages } });
    } catch (error) {
        return next(error);
    }
};

const createPage = async (req, res, next) => {
    try {
        const page = await websiteService.createPage(req.user.id, req.user.role, req.body || {}, req.requestedProfileId ?? null);
        return res.status(201).json({
            success: true,
            message: "Tạo trang website thành công.",
            data: { page }
        });
    } catch (error) {
        return next(error);
    }
};

const getPageById = async (req, res, next) => {
    try {
        const page = await websiteService.getPageById(req.user.id, req.user.role, req.params.pageId, req.requestedProfileId ?? null);
        return res.status(200).json({ success: true, data: { page } });
    } catch (error) {
        return next(error);
    }
};

const savePageDraft = async (req, res, next) => {
    try {
        const page = await websiteService.savePageDraft(
            req.user.id,
            req.user.role,
            req.params.pageId,
            req.body || {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Lưu bản nháp thành công.",
            data: { page }
        });
    } catch (error) {
        return next(error);
    }
};

const getPagePreview = async (req, res, next) => {
    try {
        const preview = await websiteService.getPagePreview(req.user.id, req.user.role, req.params.pageId, req.requestedProfileId ?? null);
        return res.status(200).json({ success: true, data: preview });
    } catch (error) {
        return next(error);
    }
};

const publishPage = async (req, res, next) => {
    try {
        const result = await websiteService.publishPage(
            req.user.id,
            req.user.role,
            req.params.pageId,
            req.body || {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Xuất bản trang website thành công.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const unpublishPage = async (req, res, next) => {
    try {
        const result = await websiteService.unpublishPage(
            req.user.id,
            req.user.role,
            req.params.pageId,
            req.body || {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Hủy xuất bản trang website thành công.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const listPageVersions = async (req, res, next) => {
    try {
        const result = await websiteService.listPageVersions(
            req.user.id,
            req.user.role,
            req.params.pageId,
            req.query || {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return next(error);
    }
};

const getPageVersionById = async (req, res, next) => {
    try {
        const version = await websiteService.getPageVersionById(
            req.user.id,
            req.user.role,
            req.params.pageId,
            req.params.versionId,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: version });
    } catch (error) {
        return next(error);
    }
};

const restorePageVersion = async (req, res, next) => {
    try {
        const result = await websiteService.restorePageVersion(
            req.user.id,
            req.user.role,
            req.params.pageId,
            req.params.versionId,
            req.body || {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Khôi phục phiên bản vào bản nháp thành công.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const listTemplates = async (req, res, next) => {
    try {
        const result = websiteService.listTemplates(req.query || {});
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return next(error);
    }
};

const getTemplateById = async (req, res, next) => {
    try {
        const template = websiteService.getTemplateById(req.params.templateId);
        return res.status(200).json({ success: true, data: { template } });
    } catch (error) {
        return next(error);
    }
};

const getTemplatePreview = async (req, res, next) => {
    try {
        const preview = websiteService.getTemplatePreview(req.params.templateId);
        return res.status(200).json({ success: true, data: preview });
    } catch (error) {
        return next(error);
    }
};

const createPageFromTemplate = async (req, res, next) => {
    try {
        const page = await websiteService.createPageFromTemplate(req.user.id, req.user.role, req.body || {}, req.requestedProfileId ?? null);
        return res.status(201).json({
            success: true,
            message: "Tạo trang từ Template thành công.",
            data: { page }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getMySite,
    createMySite,
    listMyPages,
    createPage,
    createPageFromTemplate,
    getPageById,
    savePageDraft,
    getPagePreview,
    publishPage,
    unpublishPage,
    listPageVersions,
    getPageVersionById,
    restorePageVersion,
    listTemplates,
    getTemplateById,
    getTemplatePreview
};
