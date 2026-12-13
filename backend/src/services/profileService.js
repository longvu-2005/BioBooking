const { sql, getPool } = require("../config/database");

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const createHttpError = (statusCode, message, field = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    if (field) {
        error.field = field;
    }
    return error;
};

const formatProfileResponse = (profile) => ({
    id: profile.Id,
    accountId: profile.AccountId,
    slug: profile.Slug,
    shopName: profile.ShopName,
    bio: profile.Bio ?? null,
    avatarUrl: profile.AvatarUrl ?? null,
    address: profile.Address ?? null,
    phone: profile.Phone ?? null,
    zaloUrl: profile.ZaloUrl ?? null,
    facebookUrl: profile.FacebookUrl ?? null,
    themeColor: profile.ThemeColor,
    isPro: Boolean(profile.IsPro),
    createdAt: profile.CreatedAt
});

const normalizeOptionalString = (value) => {
    if (typeof value !== "string") {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
};

const createProfile = async (accountId, userRole, payload) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được tạo Profile.");
    }

    const normalizedSlug = payload.slug.trim().toLowerCase();
    const trimmedShopName = payload.shopName.trim();
    const themeColor = normalizeOptionalString(payload.themeColor) || "pink";

    const pool = await getPool();

    const existingAccountProfile = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query("SELECT Id FROM dbo.Profiles WHERE AccountId = @AccountId");

    if (existingAccountProfile.recordset.length > 0) {
        throw createHttpError(409, "Tài khoản này đã có Profile.");
    }

    const existingSlug = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query("SELECT Id FROM dbo.Profiles WHERE LOWER(Slug) = @Slug");

    if (existingSlug.recordset.length > 0) {
        throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
    }

    try {
        const insertResult = await pool
            .request()
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("ShopName", sql.NVarChar(200), trimmedShopName)
            .input("Bio", sql.NVarChar(1000), normalizeOptionalString(payload.bio))
            .input("AvatarUrl", sql.NVarChar(500), normalizeOptionalString(payload.avatarUrl))
            .input("Address", sql.NVarChar(500), normalizeOptionalString(payload.address))
            .input("Phone", sql.VarChar(20), normalizeOptionalString(payload.phone))
            .input("ZaloUrl", sql.NVarChar(500), normalizeOptionalString(payload.zaloUrl))
            .input("FacebookUrl", sql.NVarChar(500), normalizeOptionalString(payload.facebookUrl))
            .input("ThemeColor", sql.VarChar(30), themeColor)
            .query(`
                INSERT INTO dbo.Profiles (
                    AccountId,
                    Slug,
                    ShopName,
                    Bio,
                    AvatarUrl,
                    Address,
                    Phone,
                    ZaloUrl,
                    FacebookUrl,
                    ThemeColor
                )
                OUTPUT
                    INSERTED.Id,
                    INSERTED.AccountId,
                    INSERTED.Slug,
                    INSERTED.ShopName,
                    INSERTED.Bio,
                    INSERTED.AvatarUrl,
                    INSERTED.Address,
                    INSERTED.Phone,
                    INSERTED.ZaloUrl,
                    INSERTED.FacebookUrl,
                    INSERTED.ThemeColor,
                    INSERTED.IsPro,
                    INSERTED.CreatedAt
                VALUES (
                    @AccountId,
                    @Slug,
                    @ShopName,
                    @Bio,
                    @AvatarUrl,
                    @Address,
                    @Phone,
                    @ZaloUrl,
                    @FacebookUrl,
                    @ThemeColor
                )
            `);

        return formatProfileResponse(insertResult.recordset[0]);
    } catch (error) {
        if (error.number === 2627 || error.number === 2601) {
            const detail = (error.message || "").toLowerCase();
            if (detail.includes("slug")) {
                throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
            }
            throw createHttpError(409, "Tài khoản này đã có Profile.");
        }
        throw error;
    }
};

const getMyProfile = async (accountId) => {
    const pool = await getPool();

    const result = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id,
                AccountId,
                Slug,
                ShopName,
                Bio,
                AvatarUrl,
                Address,
                Phone,
                ZaloUrl,
                FacebookUrl,
                ThemeColor,
                IsPro,
                CreatedAt
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cho tài khoản này.");
    }

    return formatProfileResponse(result.recordset[0]);
};

const updateMyProfile = async (accountId, userRole, payload) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được cập nhật Profile.");
    }

    const normalizedSlug = payload.slug.trim().toLowerCase();
    const trimmedShopName = payload.shopName.trim();
    const themeColor = normalizeOptionalString(payload.themeColor) || "pink";

    const pool = await getPool();

    const existingAccountProfile = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query("SELECT Id FROM dbo.Profiles WHERE AccountId = @AccountId");

    if (existingAccountProfile.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cho tài khoản này.");
    }

    const existingSlug = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query("SELECT Id FROM dbo.Profiles WHERE LOWER(Slug) = @Slug AND AccountId <> @AccountId");

    if (existingSlug.recordset.length > 0) {
        throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
    }

    try {
        const updateResult = await pool
            .request()
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("ShopName", sql.NVarChar(200), trimmedShopName)
            .input("Bio", sql.NVarChar(1000), normalizeOptionalString(payload.bio))
            .input("AvatarUrl", sql.NVarChar(500), normalizeOptionalString(payload.avatarUrl))
            .input("Address", sql.NVarChar(500), normalizeOptionalString(payload.address))
            .input("Phone", sql.VarChar(20), normalizeOptionalString(payload.phone))
            .input("ZaloUrl", sql.NVarChar(500), normalizeOptionalString(payload.zaloUrl))
            .input("FacebookUrl", sql.NVarChar(500), normalizeOptionalString(payload.facebookUrl))
            .input("ThemeColor", sql.VarChar(30), themeColor)
            .query(`
                UPDATE dbo.Profiles
                SET
                    Slug = @Slug,
                    ShopName = @ShopName,
                    Bio = @Bio,
                    AvatarUrl = @AvatarUrl,
                    Address = @Address,
                    Phone = @Phone,
                    ZaloUrl = @ZaloUrl,
                    FacebookUrl = @FacebookUrl,
                    ThemeColor = @ThemeColor
                OUTPUT
                    INSERTED.Id,
                    INSERTED.AccountId,
                    INSERTED.Slug,
                    INSERTED.ShopName,
                    INSERTED.Bio,
                    INSERTED.AvatarUrl,
                    INSERTED.Address,
                    INSERTED.Phone,
                    INSERTED.ZaloUrl,
                    INSERTED.FacebookUrl,
                    INSERTED.ThemeColor,
                    INSERTED.IsPro,
                    INSERTED.CreatedAt
                WHERE AccountId = @AccountId
            `);

        return formatProfileResponse(updateResult.recordset[0]);
    } catch (error) {
        if (error.number === 2627 || error.number === 2601) {
            throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
        }
        throw error;
    }
};

const checkSlugAvailability = async (rawSlug, excludeAccountId = null) => {
    const normalizedSlug = rawSlug.trim().toLowerCase();
    if (!normalizedSlug || normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
        throw createHttpError(
            400,
            "Slug chỉ được chứa chữ thường, số và dấu gạch ngang (ví dụ: lan-nail-spa).",
            "slug"
        );
    }

    const pool = await getPool();
    const request = pool.request().input("Slug", sql.VarChar(100), normalizedSlug);

    let query = "SELECT TOP 1 1 AS found FROM dbo.Profiles WHERE LOWER(Slug) = @Slug";
    if (excludeAccountId) {
        request.input("ExcludeAccountId", sql.UniqueIdentifier, excludeAccountId);
        query += " AND AccountId <> @ExcludeAccountId";
    }

    const result = await request.query(query);

    return {
        available: result.recordset.length === 0,
        slug: normalizedSlug
    };
};

module.exports = {
    createProfile,
    getMyProfile,
    updateMyProfile,
    checkSlugAvailability
};
