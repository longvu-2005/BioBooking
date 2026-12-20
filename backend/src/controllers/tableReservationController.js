const tableReservationService = require("../services/tableReservationService");

const listReservations = async (req, res, next) => {
    try {
        const reservations = await tableReservationService.listOwnerReservations(
            req.user.id,
            req.user.role,
            {
                status: req.query?.status,
                date: req.query?.date,
                search: req.query?.search
            }
        );
        return res.status(200).json({ success: true, data: { reservations } });
    } catch (error) {
        return next(error);
    }
};

const getReservationById = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.getOwnerReservationById(
            req.user.id,
            req.user.role,
            req.params.id
        );
        return res.status(200).json({ success: true, data: { reservation } });
    } catch (error) {
        return next(error);
    }
};

const confirmReservation = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.confirmOwnerReservation(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body || {}
        );
        return res.status(200).json({
            success: true,
            message: "Đã xác nhận yêu cầu đặt bàn và phân bổ bàn.",
            data: { reservation }
        });
    } catch (error) {
        return next(error);
    }
};

const rejectReservation = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.rejectOwnerReservation(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body || {}
        );
        return res.status(200).json({
            success: true,
            message: "Đã từ chối yêu cầu đặt bàn.",
            data: { reservation }
        });
    } catch (error) {
        return next(error);
    }
};

const cancelReservation = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.cancelOwnerReservation(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body || {}
        );
        return res.status(200).json({
            success: true,
            message: "Đã hủy đặt bàn.",
            data: { reservation }
        });
    } catch (error) {
        return next(error);
    }
};

const completeReservation = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.completeOwnerReservation(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body || {}
        );
        return res.status(200).json({
            success: true,
            message: "Đã hoàn thành lượt đặt bàn.",
            data: { reservation }
        });
    } catch (error) {
        return next(error);
    }
};

const noShowReservation = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.noShowOwnerReservation(
            req.user.id,
            req.user.role,
            req.params.id,
            req.body || {}
        );
        return res.status(200).json({
            success: true,
            message: "Đã đánh dấu khách không đến (no-show).",
            data: { reservation }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    listReservations,
    getReservationById,
    confirmReservation,
    rejectReservation,
    cancelReservation,
    completeReservation,
    noShowReservation
};
