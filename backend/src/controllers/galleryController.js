const galleryService = require("../services/galleryService");

const listGalleryItems = async (req, res, next) => {
    try {
        const items = await galleryService.listGalleryItems(
            req.user.id,
            req.user.role,
            req.requestedProfileId
        );
        return res.status(200).json({ items });
    } catch (error) {
        return next(error);
    }
};

const createGalleryItem = async (req, res, next) => {
    try {
        const item = await galleryService.createGalleryItem(
            req.user.id,
            req.user.role,
            req.requestedProfileId,
            req.body || {}
        );
        return res.status(201).json({
            message: "Đã thêm ảnh vào thư viện.",
            item
        });
    } catch (error) {
        return next(error);
    }
};

const updateGalleryItem = async (req, res, next) => {
    try {
        const item = await galleryService.updateGalleryItem(
            req.user.id,
            req.user.role,
            req.requestedProfileId,
            req.params.id,
            req.body || {}
        );
        return res.status(200).json({
            message: "Đã cập nhật ảnh thư viện.",
            item
        });
    } catch (error) {
        return next(error);
    }
};

const reorderGalleryItems = async (req, res, next) => {
    try {
        const items = await galleryService.reorderGalleryItems(
            req.user.id,
            req.user.role,
            req.requestedProfileId,
            req.body?.orderedIds
        );
        return res.status(200).json({
            message: "Đã cập nhật thứ tự ảnh thư viện.",
            items
        });
    } catch (error) {
        return next(error);
    }
};

const deleteGalleryItem = async (req, res, next) => {
    try {
        const result = await galleryService.deleteGalleryItem(
            req.user.id,
            req.user.role,
            req.requestedProfileId,
            req.params.id
        );
        return res.status(200).json({
            message: "Đã xóa ảnh khỏi thư viện.",
            ...result
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    listGalleryItems,
    createGalleryItem,
    updateGalleryItem,
    reorderGalleryItems,
    deleteGalleryItem
};
