const menuCategoryService = require("../services/menuCategoryService");
const menuItemService = require("../services/menuItemService");

const listCategories = async (req, res, next) => {
    try {
        const categories = await menuCategoryService.listCategories(
            req.user.id,
            req.user.role,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { categories } });
    } catch (error) {
        return next(error);
    }
};

const createCategory = async (req, res, next) => {
    try {
        const category = await menuCategoryService.createCategory(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(201).json({
            success: true,
            message: "Tạo danh mục thực đơn thành công.",
            data: { category }
        });
    } catch (error) {
        return next(error);
    }
};

const updateCategory = async (req, res, next) => {
    try {
        const category = await menuCategoryService.updateCategory(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật danh mục thực đơn thành công.",
            data: { category }
        });
    } catch (error) {
        return next(error);
    }
};

const updateCategoryStatus = async (req, res, next) => {
    try {
        const category = await menuCategoryService.updateCategoryStatus(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật trạng thái danh mục thành công.",
            data: { category }
        });
    } catch (error) {
        return next(error);
    }
};

const deleteCategory = async (req, res, next) => {
    try {
        const unassignItems =
            req.query?.unassign === "true" || req.body?.unassignItems === true;
        const data = await menuCategoryService.deleteCategory(
            req.user.id,
            req.user.role,
            req.params.id,
            { unassignItems },
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Xóa danh mục thực đơn thành công.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const reorderCategories = async (req, res, next) => {
    try {
        const categories = await menuCategoryService.reorderCategories(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật thứ tự danh mục thành công.",
            data: { categories }
        });
    } catch (error) {
        return next(error);
    }
};

const listMenuItems = async (req, res, next) => {
    try {
        const items = await menuItemService.listMenuItems(
            req.user.id,
            req.user.role,
            {
                categoryId: req.query?.categoryId,
                status: req.query?.status,
                search: req.query?.search
            },
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { items } });
    } catch (error) {
        return next(error);
    }
};

const getMenuItemById = async (req, res, next) => {
    try {
        const item = await menuItemService.getMenuItemById(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { item } });
    } catch (error) {
        return next(error);
    }
};

const createMenuItem = async (req, res, next) => {
    try {
        const item = await menuItemService.createMenuItem(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(201).json({
            success: true,
            message: "Thêm món vào thực đơn thành công.",
            data: { item }
        });
    } catch (error) {
        return next(error);
    }
};

const updateMenuItem = async (req, res, next) => {
    try {
        const item = await menuItemService.updateMenuItem(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật món thành công.",
            data: { item }
        });
    } catch (error) {
        return next(error);
    }
};

const updateMenuItemAvailability = async (req, res, next) => {
    try {
        const item = await menuItemService.updateMenuItemAvailability(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật trạng thái món thành công.",
            data: { item }
        });
    } catch (error) {
        return next(error);
    }
};

const deleteMenuItem = async (req, res, next) => {
    try {
        const data = await menuItemService.deleteMenuItem(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Xóa món khỏi thực đơn thành công.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const reorderMenuItems = async (req, res, next) => {
    try {
        const items = await menuItemService.reorderMenuItems(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật thứ tự món thành công.",
            data: { items }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    listCategories,
    createCategory,
    updateCategory,
    updateCategoryStatus,
    deleteCategory,
    reorderCategories,
    listMenuItems,
    getMenuItemById,
    createMenuItem,
    updateMenuItem,
    updateMenuItemAvailability,
    deleteMenuItem,
    reorderMenuItems
};
