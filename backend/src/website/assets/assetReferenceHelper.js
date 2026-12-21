const { sql } = require("../../config/database");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PUBLIC_ASSET_URL_REGEX =
    /^\/api\/public\/assets\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const createAssetError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
};

const extractPublicAssetId = (value) => {
    if (typeof value !== "string") return null;
    const match = value.trim().match(PUBLIC_ASSET_URL_REGEX);
    return match ? match[1].toLowerCase() : null;
};

const isSafeImageUrl = (value) => {
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 500) return false;
    if (PUBLIC_ASSET_URL_REGEX.test(trimmed)) return true;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const ensureWebsiteSiteForProfile = async (pool, profileId, shopName = "My LongBio Site") => {
    const existingRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("SELECT Id, ProfileId, SiteName, Status FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId");

    if (existingRes.recordset.length > 0) {
        return existingRes.recordset[0];
    }

    const safeSiteName = String(shopName || "My LongBio Site").trim().slice(0, 200) || "My LongBio Site";
    try {
        const insRes = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("SiteName", sql.NVarChar(200), safeSiteName)
            .query(`
                INSERT INTO dbo.WebsiteSites (ProfileId, SiteName, GlobalThemeJson, Status)
                OUTPUT INSERTED.Id, INSERTED.ProfileId, INSERTED.SiteName, INSERTED.Status
                VALUES (@ProfileId, @SiteName, N'{}', 'draft')
            `);
        return insRes.recordset[0];
    } catch (error) {
        if (error?.number === 2627 || error?.number === 2601) {
            const retryRes = await pool
                .request()
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query("SELECT Id, ProfileId, SiteName, Status FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId");
            if (retryRes.recordset.length > 0) {
                return retryRes.recordset[0];
            }
        }
        throw error;
    }
};

const assertAssetBelongsToProfile = async (pool, profileId, assetId, field = "assetId") => {
    if (!UUID_REGEX.test(String(assetId || ""))) {
        throw createAssetError(400, "AssetId không hợp lệ.", field, "INVALID_ASSET_REFERENCE");
    }

    const res = await pool
        .request()
        .input("AssetId", sql.UniqueIdentifier, assetId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT a.Id
            FROM dbo.WebsiteAssets a
            INNER JOIN dbo.WebsiteSites s ON s.Id = a.SiteId
            WHERE a.Id = @AssetId
              AND a.IsDeleted = 0
              AND s.ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createAssetError(
            400,
            "Hình ảnh không tồn tại, đã bị xóa hoặc không thuộc cửa hàng hiện tại.",
            field,
            "INVALID_ASSET_REFERENCE"
        );
    }

    return String(res.recordset[0].Id).toLowerCase();
};

const verifyImageUrlOwnership = async (pool, profileId, imageUrl, field = "imageUrl") => {
    const assetId = extractPublicAssetId(imageUrl);
    if (!assetId) return null;
    return assertAssetBelongsToProfile(pool, profileId, assetId, field);
};

module.exports = {
    UUID_REGEX,
    PUBLIC_ASSET_URL_REGEX,
    extractPublicAssetId,
    isSafeImageUrl,
    ensureWebsiteSiteForProfile,
    assertAssetBelongsToProfile,
    verifyImageUrlOwnership
};
