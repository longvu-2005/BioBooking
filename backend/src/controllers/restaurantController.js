const restaurantSettingsService = require("../services/restaurantSettingsService");
const restaurantTableService = require("../services/restaurantTableService");

const getSettings = async (req, res, next) => {
    try {
        const settings = await restaurantSettingsService.getSettings(
            req.user.id,
            req.user.role,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { settings } });
    } catch (error) {
        return next(error);
    }
};

const updateSettings = async (req, res, next) => {
    try {
        const settings = await restaurantSettingsService.upsertSettings(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Lưu cấu hình nhà hàng thành công.",
            data: { settings }
        });
    } catch (error) {
        return next(error);
    }
};

const listTables = async (req, res, next) => {
    try {
        const tables = await restaurantTableService.listTables(
            req.user.id,
            req.user.role,
            {
                areaName: req.query?.areaName,
                status: req.query?.status,
                search: req.query?.search
            },
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { tables } });
    } catch (error) {
        return next(error);
    }
};

const getTableById = async (req, res, next) => {
    try {
        const table = await restaurantTableService.getTableById(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({ success: true, data: { table } });
    } catch (error) {
        return next(error);
    }
};

const createTable = async (req, res, next) => {
    try {
        const table = await restaurantTableService.createTable(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(201).json({
            success: true,
            message: "Thêm bàn thành công.",
            data: { table }
        });
    } catch (error) {
        return next(error);
    }
};

const updateTable = async (req, res, next) => {
    try {
        const table = await restaurantTableService.updateTable(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật thông tin bàn thành công.",
            data: { table }
        });
    } catch (error) {
        return next(error);
    }
};

const updateTableStatus = async (req, res, next) => {
    try {
        const table = await restaurantTableService.updateTableStatus(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật trạng thái bàn thành công.",
            data: { table }
        });
    } catch (error) {
        return next(error);
    }
};

const deleteTable = async (req, res, next) => {
    try {
        const data = await restaurantTableService.deleteTable(
            req.user.id,
            req.user.role,
            req.params.id,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Xóa bàn thành công.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const reorderTables = async (req, res, next) => {
    try {
        const tables = await restaurantTableService.reorderTables(
            req.user.id,
            req.user.role,
            req.body,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            message: "Cập nhật thứ tự bàn thành công.",
            data: { tables }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getSettings,
    updateSettings,
    listTables,
    getTableById,
    createTable,
    updateTable,
    updateTableStatus,
    deleteTable,
    reorderTables
};
