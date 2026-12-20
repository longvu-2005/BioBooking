const { sql, getPool } = require("../config/database");
const { normalizeBusinessType, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("./profileService");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const getOwnerProfileContext = async (pool, accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới có quyền xem thông báo.");
    }
    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const result = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT Id${schema.hasBusinessType ? ", BusinessType" : ""}
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cửa hàng.");
    }
    const profileRow = result.recordset[0];
    const businessType = normalizeBusinessType(profileRow.BusinessType);
    const moduleRows = await fetchProfileModuleRows(pool, profileRow.Id, schema);
    const enabledModules = resolveEffectiveModules(businessType, moduleRows);

    return {
        profileId: profileRow.Id,
        businessType,
        enabledModules
    };
};

const formatDateOnly = (value) =>
    value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);

const formatTimeOnly = (value) =>
    value instanceof Date ? value.toISOString().slice(11, 16) : String(value).slice(0, 5);

const buildBookingNotificationText = (row) => {
    const dateStr = formatDateOnly(row.BookingDate);
    const timeStr = formatTimeOnly(row.StartTime);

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

const buildReservationNotificationText = (row) => {
    const dateStr = formatDateOnly(row.ReservationDate);
    const timeStr = formatTimeOnly(row.StartTime);
    const summary = `${row.PartySize} khách · ${dateStr} lúc ${timeStr}`;

    switch (row.Status) {
        case "confirmed":
            return {
                title: `Đã xác nhận đặt bàn: ${row.CustomerName}`,
                message: summary
            };
        case "rejected":
            return {
                title: `Đã từ chối đặt bàn: ${row.CustomerName}`,
                message: summary
            };
        case "cancelled":
            return {
                title: `Đã hủy đặt bàn: ${row.CustomerName}`,
                message: summary
            };
        case "completed":
            return {
                title: `Hoàn thành lượt đặt bàn: ${row.CustomerName}`,
                message: summary
            };
        case "no_show":
            return {
                title: `Khách không đến (no-show): ${row.CustomerName}`,
                message: summary
            };
        default:
            return {
                title: `Yêu cầu đặt bàn mới từ ${row.CustomerName}`,
                message: summary
            };
    }
};

const hasTableReservationsSchema = async (pool) => {
    const res = await pool.request().query(`
        SELECT CASE WHEN OBJECT_ID(N'dbo.TableReservations', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasTableReservations
    `);
    return Boolean(res.recordset[0]?.HasTableReservations);
};

const listOwnerNotifications = async (accountId, userRole) => {
    const pool = await getPool();
    const { profileId, enabledModules } = await getOwnerProfileContext(pool, accountId, userRole);

    if (enabledModules.includes("table_reservation")) {
        const hasSchema = await hasTableReservationsSchema(pool);
        if (!hasSchema) {
            return [];
        }

        const res = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT TOP 15
                    Id, CustomerName, PartySize, ReservationDate, StartTime,
                    Status, CreatedAt, UpdatedAt
                FROM dbo.TableReservations
                WHERE ProfileId = @ProfileId
                ORDER BY COALESCE(UpdatedAt, CreatedAt) DESC, Id DESC
            `);

        return res.recordset.map((row) => {
            const reservationId = String(row.Id).toLowerCase();
            const text = buildReservationNotificationText(row);
            return {
                id: `resv:${reservationId}:${row.Status}`,
                reservationId,
                entityType: "table_reservation",
                status: row.Status,
                title: text.title,
                message: text.message,
                targetUrl: `/dashboard/reservations?reservationId=${reservationId}`,
                createdAt: row.UpdatedAt || row.CreatedAt
            };
        });
    }

    if (!enabledModules.includes("service_booking")) {
        return [];
    }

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
        const text = buildBookingNotificationText(row);
        return {
            id: row.Id,
            bookingId: row.Id,
            entityType: "booking",
            status: row.Status,
            title: text.title,
            message: text.message,
            targetUrl: "/dashboard/bookings",
            createdAt: row.CreatedAt
        };
    });
};

module.exports = {
    listOwnerNotifications
};
