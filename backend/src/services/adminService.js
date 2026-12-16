const { sql, getPool } = require("../config/database");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const assertAdmin = (userRole) => {
    if (userRole !== "admin") {
        throw createHttpError(403, "Chỉ tài khoản Quản trị viên (Admin) mới có quyền truy cập.");
    }
};

const formatDateOnly = (value) => {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return String(value).slice(0, 10);
};

const getAdminOverview = async (userRole, { startDate = "", endDate = "" } = {}) => {
    assertAdmin(userRole);
    const pool = await getPool();

    const bookingReq = pool.request();
    const reportReq = pool.request();
    const bookingConditions = ["1 = 1"];

    if (DATE_REGEX.test(String(startDate).trim())) {
        bookingReq.input("StartDate", sql.Date, startDate.trim());
        reportReq.input("StartDate", sql.Date, startDate.trim());
        bookingConditions.push("BookingDate >= @StartDate");
    }

    if (DATE_REGEX.test(String(endDate).trim())) {
        bookingReq.input("EndDate", sql.Date, endDate.trim());
        reportReq.input("EndDate", sql.Date, endDate.trim());
        bookingConditions.push("BookingDate <= @EndDate");
    }

    const whereClause = bookingConditions.join(" AND ");

    const [accountStats, profileStats, bookingStats, dailyReport] = await Promise.all([
        pool.request().query(`
            SELECT
                COUNT(*) AS totalOwners,
                ISNULL(SUM(CASE WHEN IsActive = 1 THEN 1 ELSE 0 END), 0) AS activeOwners
            FROM dbo.Accounts
            WHERE Role = 'owner'
        `),
        pool.request().query("SELECT COUNT(*) AS totalShops FROM dbo.Profiles"),
        bookingReq.query(`
            SELECT
                COUNT(*) AS totalBookings,
                ISNULL(SUM(CASE WHEN Status = 'completed' THEN 1 ELSE 0 END), 0) AS completedBookings,
                ISNULL(SUM(CASE WHEN Status = 'completed' THEN TotalPrice ELSE 0 END), 0) AS totalRevenue
            FROM dbo.Bookings
            WHERE ${whereClause}
        `),
        reportReq.query(`
            SELECT TOP 14
                BookingDate,
                COUNT(*) AS bookingsCount,
                ISNULL(SUM(CASE WHEN Status = 'completed' THEN TotalPrice ELSE 0 END), 0) AS revenue
            FROM dbo.Bookings
            WHERE ${whereClause}
            GROUP BY BookingDate
            ORDER BY BookingDate DESC
        `)
    ]);

    const acc = accountStats.recordset[0] || {};
    const prof = profileStats.recordset[0] || {};
    const bk = bookingStats.recordset[0] || {};

    return {
        summary: {
            totalOwners: Number(acc.totalOwners || 0),
            activeOwners: Number(acc.activeOwners || 0),
            totalShops: Number(prof.totalShops || 0),
            totalBookings: Number(bk.totalBookings || 0),
            completedBookings: Number(bk.completedBookings || 0),
            totalRevenue: Number(bk.totalRevenue || 0)
        },
        dailyReports: dailyReport.recordset.map((r) => ({
            date: formatDateOnly(r.BookingDate),
            bookingsCount: Number(r.bookingsCount || 0),
            revenue: Number(r.revenue || 0)
        }))
    };
};

const listOwners = async (userRole, { search = "" } = {}) => {
    assertAdmin(userRole);
    const pool = await getPool();
    const request = pool.request();
    const conditions = ["a.Role = 'owner'"];

    const trimmed = typeof search === "string" ? search.trim() : "";
    if (trimmed) {
        request.input("Search", sql.NVarChar(255), `%${trimmed}%`);
        conditions.push("(a.Email LIKE @Search OR a.FullName LIKE @Search OR p.ShopName LIKE @Search)");
    }

    const result = await request.query(`
        SELECT
            a.Id, a.Email, a.FullName, a.IsActive, a.CreatedAt,
            p.Id AS ProfileId, p.ShopName, p.Slug
        FROM dbo.Accounts a
        LEFT JOIN dbo.Profiles p ON p.AccountId = a.Id
        WHERE ${conditions.join(" AND ")}
        ORDER BY a.CreatedAt DESC
    `);

    return result.recordset.map((row) => ({
        id: row.Id,
        email: row.Email,
        fullName: row.FullName,
        isActive: Boolean(row.IsActive),
        createdAt: row.CreatedAt,
        profileId: row.ProfileId || null,
        shopName: row.ShopName || null,
        slug: row.Slug || null
    }));
};

const updateOwnerStatus = async (adminId, userRole, ownerId, isActive) => {
    assertAdmin(userRole);
    if (!UUID_REGEX.test(String(ownerId || ""))) {
        throw createHttpError(400, "ID tài khoản không hợp lệ.");
    }
    if (typeof isActive !== "boolean") {
        throw createHttpError(400, "Trạng thái isActive phải là giá trị boolean (true hoặc false).");
    }
    if (String(adminId).toLowerCase() === String(ownerId).toLowerCase()) {
        throw createHttpError(400, "Không thể tự khóa tài khoản của chính bạn.");
    }

    const pool = await getPool();
    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, ownerId)
        .input("IsActive", sql.Bit, isActive)
        .query(`
            UPDATE dbo.Accounts
            SET
                SessionVersion = CASE
                    WHEN IsActive = 1 AND @IsActive = 0
                        THEN SessionVersion + 1
                    ELSE SessionVersion
                END,
                IsActive = @IsActive
            OUTPUT
                INSERTED.Id,
                INSERTED.Email,
                INSERTED.FullName,
                INSERTED.IsActive,
                INSERTED.SessionVersion
            WHERE Id = @Id
              AND Role = 'owner';
        `);

    if (result.recordset.length === 0) {
        const checkResult = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, ownerId)
            .query("SELECT Id, Role FROM dbo.Accounts WHERE Id = @Id");

        if (checkResult.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy tài khoản Owner.");
        }

        throw createHttpError(400, "Chỉ được phép cập nhật trạng thái tài khoản Owner.");
    }

    const row = result.recordset[0];
    return {
        id: row.Id,
        email: row.Email,
        fullName: row.FullName,
        isActive: Boolean(row.IsActive),
        sessionVersion: Number(row.SessionVersion)
    };
};

const listShops = async (userRole, { search = "" } = {}) => {
    assertAdmin(userRole);
    const pool = await getPool();
    const request = pool.request();
    const conditions = ["1 = 1"];

    const trimmed = typeof search === "string" ? search.trim() : "";
    if (trimmed) {
        request.input("Search", sql.NVarChar(200), `%${trimmed}%`);
        conditions.push("(p.ShopName LIKE @Search OR p.Slug LIKE @Search OR a.Email LIKE @Search)");
    }

    const result = await request.query(`
        SELECT
            p.Id, p.ShopName, p.Slug, p.ThemeColor, p.IsPro, p.CreatedAt,
            a.Email AS OwnerEmail, a.IsActive AS OwnerActive,
            COUNT(b.Id) AS totalBookings,
            ISNULL(SUM(CASE WHEN b.Status = 'completed' THEN b.TotalPrice ELSE 0 END), 0) AS totalRevenue
        FROM dbo.Profiles p
        INNER JOIN dbo.Accounts a ON p.AccountId = a.Id
        LEFT JOIN dbo.Bookings b ON b.ProfileId = p.Id
        WHERE ${conditions.join(" AND ")}
        GROUP BY p.Id, p.ShopName, p.Slug, p.ThemeColor, p.IsPro, p.CreatedAt, a.Email, a.IsActive
        ORDER BY p.CreatedAt DESC
    `);

    return result.recordset.map((row) => ({
        id: row.Id,
        shopName: row.ShopName,
        slug: row.Slug,
        themeColor: row.ThemeColor,
        isPro: Boolean(row.IsPro),
        createdAt: row.CreatedAt,
        ownerEmail: row.OwnerEmail,
        ownerActive: Boolean(row.OwnerActive),
        totalBookings: Number(row.totalBookings || 0),
        totalRevenue: Number(row.totalRevenue || 0)
    }));
};

module.exports = {
    getAdminOverview,
    listOwners,
    updateOwnerStatus,
    listShops
};
