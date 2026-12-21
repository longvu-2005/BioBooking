const websiteAssetService = require("../services/websiteAssetService");
const { authenticate } = require("../middlewares/authMiddleware");

const uploadAsset = async (req, res, next) => {
    try {
        const asset = await websiteAssetService.uploadAsset(
            req.user.id,
            req.user.role,
            req.uploadedAssetFile,
            {},
            req.requestedProfileId ?? null
        );
        return res.status(201).json({
            success: true,
            message: "Tải ảnh lên thành công.",
            data: { asset }
        });
    } catch (error) {
        return next(error);
    }
};

const listAssets = async (req, res, next) => {
    try {
        const result = await websiteAssetService.listAssets(
            req.user.id,
            req.user.role,
            req.query || {},
            {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        return next(error);
    }
};

const getAssetById = async (req, res, next) => {
    try {
        const asset = await websiteAssetService.getAssetById(
            req.user.id,
            req.user.role,
            req.params.assetId,
            {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { asset } });
    } catch (error) {
        return next(error);
    }
};

const authenticateOwnerAssetRequest = (req, res, next) => {
    if (req.query?.token) {
        return next();
    }
    return authenticate(req, res, next);
};

const getOwnerAssetFile = async (req, res, next) => {
    try {
        const file = await websiteAssetService.getOwnerAssetFile(req.params.assetId, {
            accountId: req.user?.id,
            userRole: req.user?.role,
            profileId: req.requestedProfileId ?? req.headers?.["x-profile-id"] ?? null,
            token: req.query?.token
        });
        res.set({
            "Content-Type": file.mimeType,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store"
        });
        return res.status(200).send(file.buffer);
    } catch (error) {
        return next(error);
    }
};

const deleteAsset = async (req, res, next) => {
    try {
        const result = await websiteAssetService.deleteAsset(
            req.user.id,
            req.user.role,
            req.params.assetId,
            {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Xóa ảnh thành công.",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const getPublicAssetFile = async (req, res, next) => {
    try {
        const file = await websiteAssetService.getPublicAssetFile(req.params.assetId);
        res.set({
            "Content-Type": file.mimeType,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=3600"
        });
        return res.status(200).send(file.buffer);
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    uploadAsset,
    listAssets,
    getAssetById,
    authenticateOwnerAssetRequest,
    getOwnerAssetFile,
    deleteAsset,
    getPublicAssetFile
};
