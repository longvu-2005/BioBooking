const { sql, getPool } = require("../config/database");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const getOwnerProfileId = async (pool, accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới có quyền xem thông báo.");
    }
    const result = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query("SELECT Id FROM dbo.Profiles WHERE AccountId = @AccountId");

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cửa hàng.");
    }
    return result.recordset[0].Id;
};

const buildNotificationText = (row) => {
    const dateStr = row.BookingDate instanceof Date
        ? row.BookingDate.toISOString().slice(0, 10)
        : String(row.BookingDate).slice(0, 10);
    const timeStr = row.StartTime instanceof Date
        ? row.StartTime.toISOString().slice(11, 16)
        : String(row.StartTime).slice(0, 5);

    switch (row.Status) {
        case "confirmed":
            return {
                title: `Đã xác nhận lịch hẹn: ${row.CustomerName}`,
                message: `${row.ServiceName} · ${dateStr} lúc ${timeStr}`
            };
        case "completed":
            return {
                title: `Hoàn thành lịch hẹn: ${row.CustomerName}`,
                message: `${row.ServiceName} · ${dateStr} lúc ${timeStr}`
            };
        case "cancelled":
            return {
                title: `Đã hủy lịch hẹn: ${row.CustomerName}`,
                message: `${row.ServiceName} · ${dateStr} lúc ${timeStr}`
            };
        default:
            return {
                title: `Lịch hẹn mới từ ${row.CustomerName}`,
                message: `${row.ServiceName} · ${dateStr} lúc ${timeStr}`
            };
    }
};

const listOwnerNotifications = async (accountId, userRole) => {
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole);

    const result = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT TOP 15
                b.Id, b.CustomerName, b.BookingDate, b.StartTime, b.Status, b.CreatedAt,
                s.Name AS ServiceName
            FROM dbo.Bookings b
            INNER JOIN dbo.Services s ON b.ServiceId = s.Id AND b.ProfileId = s.ProfileId
            WHERE b.ProfileId = @ProfileId
            ORDER BY b.CreatedAt DESC
        `);

    return result.recordset.map((row) => {
        const text = buildNotificationText(row);
        return {
            id: row.Id,
            bookingId: row.Id,
            status: row.Status,
            title: text.title,
            message: text.message,
            createdAt: row.CreatedAt
        };
    });
};

module.exports = {
    listOwnerNotifications
};
