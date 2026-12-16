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

const toggleOwnerActive = async (req, res, next) => {
    try {
        const owner = await adminService.toggleOwnerActive(
            req.user.id,
            req.user.role,
            req.params.id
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
    toggleOwnerActive,
    listShops
};
