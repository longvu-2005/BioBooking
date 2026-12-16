const adminService = require("../services/adminService");

const getOverview = async (req, res, next) => {
    try {
        const data = await adminService.getAdminOverview(req.user.role, {
            startDate: req.query.startDate,
            endDate: req.query.endDate
        });
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

const listOwners = async (req, res, next) => {
    try {
        const owners = await adminService.listOwners(req.user.role, {
            search: req.query.search
        });
        return res.status(200).json({ success: true, data: { owners } });
    } catch (error) {
        return next(error);
    }
};

const updateOwnerStatus = async (req, res, next) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                field: "isActive",
                message: "Trạng thái isActive phải là giá trị boolean (true hoặc false)."
            });
        }

        const owner = await adminService.updateOwnerStatus(
            req.user.id,
            req.user.role,
            req.params.id,
            isActive
        );
        return res.status(200).json({
            success: true,
            message: owner.isActive ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.",
            data: { owner }
        });
    } catch (error) {
        return next(error);
    }
};

const listShops = async (req, res, next) => {
    try {
        const shops = await adminService.listShops(req.user.role, {
            search: req.query.search
        });
        return res.status(200).json({ success: true, data: { shops } });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getOverview,
    listOwners,
    updateOwnerStatus,
    listShops
};
