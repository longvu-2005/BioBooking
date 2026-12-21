const notificationService = require("../services/notificationService");

const listNotifications = async (req, res, next) => {
    try {
        const notifications = await notificationService.listOwnerNotifications(
            req.user.id,
            req.user.role,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            data: { notifications }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    listNotifications
};
