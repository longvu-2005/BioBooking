const dashboardService = require("../services/dashboardService");

const getOverview = async (req, res, next) => {
    try {
        const data = await dashboardService.getOverview(
            req.user.id,
            req.user.role,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getOverview
};
