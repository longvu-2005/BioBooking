const publicService = require("../services/publicService");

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

module.exports = {
    getPublicBio,
    getPublicSlots,
    createPublicBooking,
    getPublicWebsiteOverview,
    getPublicPublishedPage
};
