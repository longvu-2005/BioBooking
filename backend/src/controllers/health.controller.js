const healthService = require("../services/health.service");

const getHealth = async (req, res, next) => {
    try {
        const health = await healthService.checkHealth();
        const statusCode = health.healthy ? 200 : 503;

        return res.status(statusCode).json({
            success: health.healthy,
            message: health.healthy
                ? "Server and database are healthy."
                : "Server is running, but database connection failed.",
            data: {
                status: health.status,
                timestamp: health.timestamp,
                server: health.server,
                database: health.database
            }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = { getHealth };
