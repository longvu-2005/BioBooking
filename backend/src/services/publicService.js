const { sql, getPool } = require("../config/database");
const bookingService = require("./bookingService");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const formatTimeOnly = (value) => {
    if (!value) return "09:00";
    if (value instanceof Date) return value.toISOString().slice(11, 16);
    return String(value).slice(0, 5);
};

const findActiveProfileBySlug = async (pool, rawSlug) => {
    const normalizedSlug = String(rawSlug || "").trim().toLowerCase();
    if (!normalizedSlug) {
        throw createHttpError(404, "Không tìm thấy trang Bio.");
    }

    const result = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query(`
            SELECT
                p.Id, p.Slug, p.ShopName, p.Bio, p.AvatarUrl,
                p.Address, p.Phone, p.ZaloUrl, p.FacebookUrl, p.ThemeColor, p.IsPro
            FROM dbo.Profiles p
            INNER JOIN dbo.Accounts a ON p.AccountId = a.Id
            WHERE LOWER(p.Slug) = @Slug AND a.IsActive = 1
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Trang Bio không tồn tại hoặc tạm ngưng hoạt động.");
    }

    return result.recordset[0];
};

const getPublicBioBySlug = async (rawSlug) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);

    const [servicesRes, availRes] = await Promise.all([
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
            .query(`
                SELECT Id, Name, Description, Price, DurationMinutes, ImageUrl
                FROM dbo.Services
                WHERE ProfileId = @ProfileId AND IsActive = 1
                ORDER BY CreatedAt ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
            .query(`
                SELECT DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff
                FROM dbo.Availabilities
                WHERE ProfileId = @ProfileId
                ORDER BY DayOfWeek ASC
            `)
    ]);

    return {
        profile: {
            slug: p.Slug,
            shopName: p.ShopName,
            bio: p.Bio ?? null,
            avatarUrl: p.AvatarUrl ?? null,
            address: p.Address ?? null,
            phone: p.Phone ?? null,
            zaloUrl: p.ZaloUrl ?? null,
            facebookUrl: p.FacebookUrl ?? null,
            themeColor: p.ThemeColor,
            isPro: Boolean(p.IsPro)
        },
        services: servicesRes.recordset.map((s) => ({
            id: s.Id,
            name: s.Name,
            description: s.Description ?? null,
            price: Number(s.Price),
            durationMinutes: Number(s.DurationMinutes),
            imageUrl: s.ImageUrl ?? null
        })),
        availabilities: availRes.recordset.map((a) => ({
            dayOfWeek: Number(a.DayOfWeek),
            startTime: formatTimeOnly(a.StartTime),
            endTime: formatTimeOnly(a.EndTime),
            slotInterval: Number(a.SlotInterval),
            isDayOff: Boolean(a.IsDayOff)
        }))
    };
};

const getPublicSlotsBySlug = async (rawSlug, serviceId, date) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    return bookingService.getAvailableSlots(p.Id, serviceId, date);
};

const createPublicBookingBySlug = async (rawSlug, payload) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    return bookingService.createBookingForProfile(p.Id, payload);
};

module.exports = {
    getPublicBioBySlug,
    getPublicSlotsBySlug,
    createPublicBookingBySlug
};
