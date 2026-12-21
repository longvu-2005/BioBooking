const bookingService = require("../services/bookingService");

const listBookings = async (req, res, next) => {
    try {
        const bookings = await bookingService.listOwnerBookings(
            req.user.id,
            req.user.role,
            {
                status: req.query.status,
                date: req.query.date,
                search: req.query.search
            },
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            data: { bookings }
        });
    } catch (error) {
        return next(error);
    }
};

const updateBookingStatus = async (req, res, next) => {
    try {
        const { status } = req.body || {};
        const booking = await bookingService.updateBookingStatus(
            req.user.id,
            req.user.role,
            req.params.id,
            status,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            message: "Cập nhật trạng thái lịch hẹn thành công.",
            data: { booking }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    listBookings,
    updateBookingStatus
};
