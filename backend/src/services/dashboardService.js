const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const formatBookingDate = (value) => {
    if (!value) {
        return null;
    }
    if (value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }
    return String(value).slice(0, 10);
};

const formatStartTime = (value) => {
    if (!value) {
        return null;
    }
    if (value instanceof Date) {
        return value.toISOString().slice(11, 16);
    }
    return String(value).slice(0, 5);
};

const getOverview = async (accountId, userRole, requestedProfileId = null) => {
    const pool = await getPool();
    const { profileId } = await resolveOwnerProfileContext(
        pool,
        accountId,
        userRole,
        requestedProfileId
    );

    const [bookingStatsResult, serviceStatsResult, recentBookingsResult] = await Promise.all([
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT
                    COUNT(*) AS totalBookings,
                    ISNULL(SUM(CASE WHEN Status = 'pending' THEN 1 ELSE 0 END), 0) AS pendingBookings,
                    ISNULL(SUM(CASE WHEN Status = 'confirmed' THEN 1 ELSE 0 END), 0) AS confirmedBookings,
                    ISNULL(SUM(CASE WHEN Status = 'completed' THEN TotalPrice ELSE 0 END), 0) AS completedRevenue
                FROM dbo.Bookings
                WHERE ProfileId = @ProfileId
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT COUNT(*) AS activeServicesCount
                FROM dbo.Services
                WHERE ProfileId = @ProfileId AND IsActive = 1
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT TOP 5
                    b.Id,
                    b.CustomerName,
                    b.CustomerPhone,
                    s.Name AS ServiceName,
                    b.BookingDate,
                    b.StartTime,
                    b.TotalPrice,
                    b.Status,
                    b.CreatedAt
                FROM dbo.Bookings b
                INNER JOIN dbo.Services s ON b.ServiceId = s.Id AND b.ProfileId = s.ProfileId
                WHERE b.ProfileId = @ProfileId
                ORDER BY b.CreatedAt DESC
            `)
    ]);

    const bookingStats = bookingStatsResult.recordset[0] || {};
    const serviceStats = serviceStatsResult.recordset[0] || {};

    return {
        statistics: {
            totalBookings: Number(bookingStats.totalBookings || 0),
            pendingBookings: Number(bookingStats.pendingBookings || 0),
            confirmedBookings: Number(bookingStats.confirmedBookings || 0),
            completedRevenue: Number(bookingStats.completedRevenue || 0),
            activeServicesCount: Number(serviceStats.activeServicesCount || 0)
        },
        recentBookings: recentBookingsResult.recordset.map((row) => ({
            id: row.Id,
            customerName: row.CustomerName,
            customerPhone: row.CustomerPhone,
            serviceName: row.ServiceName,
            bookingDate: formatBookingDate(row.BookingDate),
            startTime: formatStartTime(row.StartTime),
            totalPrice: Number(row.TotalPrice || 0),
            status: row.Status,
            createdAt: row.CreatedAt
        }))
    };
};

module.exports = {
    getOverview
};
