const publicService = require("../services/publicService");
const tableReservationService = require("../services/tableReservationService");

const getPublicBio = async (req, res, next) => {
    try {
        const data = await publicService.getPublicBioBySlug(req.params.slug);
        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return next(error);
    }
};

const getPublicSlots = async (req, res, next) => {
    try {
        const { serviceId, date } = req.query;
        const data = await publicService.getPublicSlotsBySlug(req.params.slug, serviceId, date);
        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return next(error);
    }
};

const createPublicBooking = async (req, res, next) => {
    try {
        const booking = await publicService.createPublicBookingBySlug(req.params.slug, req.body || {});
        return res.status(201).json({
            success: true,
            message: "Đặt lịch thành công! Tiệm sẽ sớm xác nhận lịch hẹn của bạn.",
            data: { booking }
        });
    } catch (error) {
        return next(error);
    }
};

const getPublicWebsiteOverview = async (req, res, next) => {
    try {
        const data = await publicService.getPublicWebsiteOverviewBySlug(req.params.slug);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

const getPublicPublishedPage = async (req, res, next) => {
    try {
        const data = await publicService.getPublicPublishedPageBySlug(
            req.params.slug,
            req.params.pageSlug
        );
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

const getPublicMenu = async (req, res, next) => {
    try {
        const data = await publicService.getPublicMenuBySlug(req.params.slug);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

const getPublicReservationOptions = async (req, res, next) => {
    try {
        const data = await tableReservationService.getPublicReservationOptionsBySlug(req.params.slug);
        return res.status(200).json({ success: true, data });
    } catch (error) {
        return next(error);
    }
};

const createPublicReservation = async (req, res, next) => {
    try {
        const reservation = await tableReservationService.createPublicReservationBySlug(
            req.params.slug,
            req.body || {}
        );
        const message =
            reservation.status === "confirmed"
                ? "Đặt bàn thành công! Bàn của bạn đã được xác nhận."
                : "Đã gửi yêu cầu đặt bàn! Nhà hàng sẽ sớm duyệt và phản hồi.";
        return res.status(201).json({
            success: true,
            message,
            data: { reservation }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getPublicBio,
    getPublicSlots,
    createPublicBooking,
    getPublicWebsiteOverview,
    getPublicPublishedPage,
    getPublicMenu,
    getPublicReservationOptions,
    createPublicReservation
};
