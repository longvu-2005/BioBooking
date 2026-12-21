const { sql } = require("../config/database");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) {
        error.field = field;
    }
    if (appCode) {
        error.appCode = appCode;
    }
    return error;
};

const formatResolvedProfile = (row) => ({
    id: row.Id,
    accountId: row.AccountId,
    slug: row.Slug,
    shopName: row.ShopName,
    bio: row.Bio ?? null,
    avatarUrl: row.AvatarUrl ?? null,
    address: row.Address ?? null,
    phone: row.Phone ?? null,
    zaloUrl: row.ZaloUrl ?? null,
    facebookUrl: row.FacebookUrl ?? null,
    themeColor: row.ThemeColor,
    isPro: Boolean(row.IsPro),
    ...(row.BusinessType !== undefined ? { businessType: row.BusinessType } : {}),
    createdAt: row.CreatedAt
});

/**
 * Central Profile Resolver for Owner-scoped Multi-Store context.
 *
 * - Validates authenticated accountId & owner role (admin/other roles are NOT granted
 *   cross-owner access through this resolver).
 * - When requestedProfileId is provided, validates UUID format (400 on invalid) and
 *   enforces ownership via `WHERE Id = @ProfileId AND AccountId = @AccountId` (404 if not found/owned).
 * - When requestedProfileId is omitted, falls back deterministically to the Owner's
 *   earliest Profile (`ORDER BY CreatedAt ASC, Id ASC`) for backward compatibility.
 */
const resolveOwnerProfileContext = async (
    pool,
    accountId,
    userRole,
    requestedProfileId = null,
    options = {}
) => {
    const {
        allowMissing = false,
        hasBusinessType = false,
        includeDetails = false
    } = options || {};

    const selectColumns = [
        "Id",
        "AccountId",
        "Slug",
        "ShopName",
        ...(includeDetails ? ["Bio", "AvatarUrl", "Address", "Phone", "ZaloUrl", "FacebookUrl"] : []),
        "ThemeColor",
        "IsPro",
        ...(hasBusinessType ? ["BusinessType"] : []),
        "CreatedAt"
    ].join(", ");

    if (!pool || typeof pool.request !== "function") {
        throw new Error("Database connection pool is required.");
    }

    if (typeof accountId !== "string" || !UUID_REGEX.test(accountId.trim())) {
        throw createHttpError(401, "Tài khoản chưa được xác thực hợp lệ.");
    }

    if (userRole !== "owner") {
        throw createHttpError(
            403,
            "Chỉ tài khoản chủ tiệm (owner) mới có quyền truy cập hồ sơ cửa hàng.",
            null,
            "PROFILE_ACCESS_DENIED"
        );
    }

    const normalizedAccountId = accountId.trim();

    let normalizedRequestedProfileId = null;
    if (requestedProfileId !== undefined && requestedProfileId !== null) {
        if (typeof requestedProfileId !== "string") {
            throw createHttpError(
                400,
                "ProfileId không hợp lệ.",
                "profileId",
                "INVALID_PROFILE_ID"
            );
        }

        const trimmed = requestedProfileId.trim();
        if (trimmed.length > 0) {
            if (!UUID_REGEX.test(trimmed)) {
                throw createHttpError(
                    400,
                    "ProfileId không đúng định dạng UUID.",
                    "profileId",
                    "INVALID_PROFILE_ID"
                );
            }
            normalizedRequestedProfileId = trimmed;
        }
    }

    if (normalizedRequestedProfileId) {
        const result = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, normalizedRequestedProfileId)
            .input("AccountId", sql.UniqueIdentifier, normalizedAccountId)
            .query(`
                SELECT ${selectColumns}
                FROM dbo.Profiles
                WHERE Id = @ProfileId AND AccountId = @AccountId
            `);

        if (result.recordset.length === 0) {
            throw createHttpError(
                404,
                "Không tìm thấy hồ sơ cửa hàng hoặc bạn không có quyền truy cập.",
                "profileId",
                "PROFILE_NOT_FOUND"
            );
        }

        const profileRow = result.recordset[0];
        return {
            profileId: profileRow.Id,
            accountId: profileRow.AccountId,
            profile: formatResolvedProfile(profileRow)
        };
    }

    const fallbackResult = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, normalizedAccountId)
        .query(`
            SELECT TOP 1 ${selectColumns}
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
            ORDER BY CreatedAt ASC, Id ASC
        `);

    if (fallbackResult.recordset.length === 0) {
        if (allowMissing) {
            return null;
        }
        throw createHttpError(
            404,
            "Chưa có Profile cửa hàng.",
            null,
            "PROFILE_NOT_FOUND"
        );
    }

    const profileRow = fallbackResult.recordset[0];
    return {
        profileId: profileRow.Id,
        accountId: profileRow.AccountId,
        profile: formatResolvedProfile(profileRow)
    };
};

module.exports = {
    UUID_REGEX,
    resolveOwnerProfileContext
};
