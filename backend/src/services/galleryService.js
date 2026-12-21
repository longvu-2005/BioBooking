const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");
const {
    isSafeImageUrl,
    extractPublicAssetId,
    assertAssetBelongsToProfile,
    verifyImageUrlOwnership
} = require("../website/assets/assetReferenceHelper");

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

const formatGalleryItem = (row) => ({
    id: row.Id,
    profileId: row.ProfileId,
    assetId: row.AssetId ?? null,
    imageUrl: row.ImageUrl,
    caption: row.Caption ?? null,
    displayOrder: Number(row.DisplayOrder ?? 0),
    isActive: Boolean(row.IsActive),
    createdAt: row.CreatedAt
});

const hasGalleryTable = async (pool) => {
    const res = await pool.request().query(`
        SELECT CASE WHEN OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasGalleryTable
    `);
    return Boolean(res.recordset?.[0]?.HasGalleryTable);
};

const requireGalleryTable = async (pool) => {
    const exists = await hasGalleryTable(pool);
    if (!exists) {
        throw createHttpError(
            503,
            "Cơ sở dữ liệu chưa chạy migration Phase 22 Group 2 cho Gallery.",
            null,
            "SERVICE_UNAVAILABLE"
        );
    }
};

const normalizeOptionalCaption = (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") {
        throw createHttpError(400, "Chú thích ảnh phải là chuỗi ký tự.", "caption");
    }
    const trimmed = value.trim();
    if (trimmed.length > 300) {
        throw createHttpError(400, "Chú thích ảnh không được vượt quá 300 ký tự.", "caption");
    }
    return trimmed || null;
};

const resolveGalleryImageAndAsset = async (pool, profileId, payload) => {
    const rawAssetId =
        payload.assetId === undefined || payload.assetId === null || payload.assetId === ""
            ? null
            : String(payload.assetId).trim();
    const rawImageUrl =
        payload.imageUrl === undefined || payload.imageUrl === null || payload.imageUrl === ""
            ? null
            : String(payload.imageUrl).trim();

    if (!rawAssetId && !rawImageUrl) {
        throw createHttpError(400, "Vui lòng chọn ảnh từ thư viện hoặc nhập URL ảnh hợp lệ.", "imageUrl");
    }

    let resolvedAssetId = null;
    let resolvedImageUrl = null;

    if (rawAssetId) {
        if (!UUID_REGEX.test(rawAssetId)) {
            throw createHttpError(400, "assetId không hợp lệ.", "assetId");
        }
        await assertAssetBelongsToProfile(pool, profileId, rawAssetId, "assetId");
        resolvedAssetId = rawAssetId;
        resolvedImageUrl = rawImageUrl || `/api/public/assets/${rawAssetId}`;
    }

    if (rawImageUrl) {
        if (!isSafeImageUrl(rawImageUrl)) {
            throw createHttpError(400, "URL ảnh không hợp lệ (chỉ chấp nhận http/https hoặc asset nội bộ).", "imageUrl");
        }
        if (rawImageUrl.length > 500) {
            throw createHttpError(400, "URL ảnh không được vượt quá 500 ký tự.", "imageUrl");
        }
        await verifyImageUrlOwnership(pool, profileId, rawImageUrl, "imageUrl");
        resolvedImageUrl = rawImageUrl;
        if (!resolvedAssetId) {
            resolvedAssetId = extractPublicAssetId(rawImageUrl);
        }
    }

    return {
        assetId: resolvedAssetId,
        imageUrl: resolvedImageUrl
    };
};

const listGalleryItems = async (accountId, userRole, requestedProfileId) => {
    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId);
    const exists = await hasGalleryTable(pool);
    if (!exists) {
        return [];
    }

    const res = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, context.profileId)
        .query(`
            SELECT Id, ProfileId, AssetId, ImageUrl, Caption, DisplayOrder, IsActive, CreatedAt
            FROM dbo.ProfileGalleryItems
            WHERE ProfileId = @ProfileId
            ORDER BY DisplayOrder ASC, CreatedAt ASC
        `);

    return res.recordset.map(formatGalleryItem);
};

const createGalleryItem = async (accountId, userRole, requestedProfileId, payload = {}) => {
    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId);
    await requireGalleryTable(pool);

    const { assetId, imageUrl } = await resolveGalleryImageAndAsset(pool, context.profileId, payload);
    const caption = normalizeOptionalCaption(payload.caption);
    const isActive = payload.isActive === undefined ? true : Boolean(payload.isActive);

    let displayOrder = payload.displayOrder;
    if (displayOrder !== undefined && displayOrder !== null) {
        const parsed = Number(displayOrder);
        if (!Number.isInteger(parsed) || parsed < 0) {
            throw createHttpError(400, "Thứ tự hiển thị phải là số nguyên không âm.", "displayOrder");
        }
        displayOrder = parsed;
    } else {
        const maxRes = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, context.profileId)
            .query(`
                SELECT ISNULL(MAX(DisplayOrder), -1) + 1 AS NextOrder
                FROM dbo.ProfileGalleryItems
                WHERE ProfileId = @ProfileId
            `);
        displayOrder = Number(maxRes.recordset?.[0]?.NextOrder ?? 0);
    }

    const insertRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, context.profileId)
        .input("AssetId", sql.UniqueIdentifier, assetId)
        .input("ImageUrl", sql.NVarChar(500), imageUrl)
        .input("Caption", sql.NVarChar(300), caption)
        .input("DisplayOrder", sql.Int, displayOrder)
        .input("IsActive", sql.Bit, isActive ? 1 : 0)
        .query(`
            INSERT INTO dbo.ProfileGalleryItems (ProfileId, AssetId, ImageUrl, Caption, DisplayOrder, IsActive)
            OUTPUT INSERTED.Id, INSERTED.ProfileId, INSERTED.AssetId, INSERTED.ImageUrl, INSERTED.Caption, INSERTED.DisplayOrder, INSERTED.IsActive, INSERTED.CreatedAt
            VALUES (@ProfileId, @AssetId, @ImageUrl, @Caption, @DisplayOrder, @IsActive)
        `);

    return formatGalleryItem(insertRes.recordset[0]);
};

const updateGalleryItem = async (accountId, userRole, requestedProfileId, itemId, payload = {}) => {
    if (!UUID_REGEX.test(String(itemId || ""))) {
        throw createHttpError(400, "ID ảnh gallery không hợp lệ.", "id");
    }

    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId);
    await requireGalleryTable(pool);

    const existingRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, context.profileId)
        .query(`
            SELECT Id, ProfileId, AssetId, ImageUrl, Caption, DisplayOrder, IsActive, CreatedAt
            FROM dbo.ProfileGalleryItems
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    const existing = existingRes.recordset?.[0];
    if (!existing) {
        throw createHttpError(404, "Không tìm thấy ảnh trong thư viện của cửa hàng.", "id", "GALLERY_ITEM_NOT_FOUND");
    }

    let nextAssetId = existing.AssetId;
    let nextImageUrl = existing.ImageUrl;
    if (payload.assetId !== undefined || payload.imageUrl !== undefined) {
        const resolved = await resolveGalleryImageAndAsset(pool, context.profileId, payload);
        nextAssetId = resolved.assetId;
        nextImageUrl = resolved.imageUrl;
    }

    const nextCaption =
        payload.caption !== undefined ? normalizeOptionalCaption(payload.caption) : existing.Caption;

    let nextDisplayOrder = Number(existing.DisplayOrder ?? 0);
    if (payload.displayOrder !== undefined && payload.displayOrder !== null) {
        const parsed = Number(payload.displayOrder);
        if (!Number.isInteger(parsed) || parsed < 0) {
            throw createHttpError(400, "Thứ tự hiển thị phải là số nguyên không âm.", "displayOrder");
        }
        nextDisplayOrder = parsed;
    }

    const nextIsActive =
        payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(existing.IsActive);

    const updateRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, context.profileId)
        .input("AssetId", sql.UniqueIdentifier, nextAssetId)
        .input("ImageUrl", sql.NVarChar(500), nextImageUrl)
        .input("Caption", sql.NVarChar(300), nextCaption)
        .input("DisplayOrder", sql.Int, nextDisplayOrder)
        .input("IsActive", sql.Bit, nextIsActive ? 1 : 0)
        .query(`
            UPDATE dbo.ProfileGalleryItems
            SET AssetId = @AssetId,
                ImageUrl = @ImageUrl,
                Caption = @Caption,
                DisplayOrder = @DisplayOrder,
                IsActive = @IsActive
            OUTPUT INSERTED.Id, INSERTED.ProfileId, INSERTED.AssetId, INSERTED.ImageUrl, INSERTED.Caption, INSERTED.DisplayOrder, INSERTED.IsActive, INSERTED.CreatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    return formatGalleryItem(updateRes.recordset[0]);
};

const reorderGalleryItems = async (accountId, userRole, requestedProfileId, orderedIds) => {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
        throw createHttpError(400, "orderedIds phải là danh sách ID hợp lệ.", "orderedIds");
    }

    const normalizedIds = orderedIds.map((id) => String(id || "").trim());
    for (const id of normalizedIds) {
        if (!UUID_REGEX.test(id)) {
            throw createHttpError(400, "Danh sách orderedIds chứa ID không hợp lệ.", "orderedIds");
        }
    }

    if (new Set(normalizedIds.map((id) => id.toLowerCase())).size !== normalizedIds.length) {
        throw createHttpError(400, "Danh sách orderedIds không được chứa ID trùng lặp.", "orderedIds");
    }

    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId);
    await requireGalleryTable(pool);

    const existingRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, context.profileId)
        .query(`
            SELECT Id
            FROM dbo.ProfileGalleryItems
            WHERE ProfileId = @ProfileId
        `);

    const existingSet = new Set(existingRes.recordset.map((r) => String(r.Id).toLowerCase()));
    for (const id of normalizedIds) {
        if (!existingSet.has(id.toLowerCase())) {
            throw createHttpError(
                404,
                "Một hoặc nhiều ảnh không thuộc thư viện của cửa hàng hiện tại.",
                "orderedIds",
                "GALLERY_ITEM_NOT_FOUND"
            );
        }
    }

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        for (let index = 0; index < normalizedIds.length; index += 1) {
            await getRequest()
                .input("Id", sql.UniqueIdentifier, normalizedIds[index])
                .input("ProfileId", sql.UniqueIdentifier, context.profileId)
                .input("DisplayOrder", sql.Int, index)
                .query(`
                    UPDATE dbo.ProfileGalleryItems
                    SET DisplayOrder = @DisplayOrder
                    WHERE Id = @Id AND ProfileId = @ProfileId
                `);
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        throw error;
    }

    return listGalleryItems(accountId, userRole, context.profileId);
};

const deleteGalleryItem = async (accountId, userRole, requestedProfileId, itemId) => {
    if (!UUID_REGEX.test(String(itemId || ""))) {
        throw createHttpError(400, "ID ảnh gallery không hợp lệ.", "id");
    }

    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId);
    await requireGalleryTable(pool);

    const deleteRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, context.profileId)
        .query(`
            DELETE FROM dbo.ProfileGalleryItems
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (!deleteRes.rowsAffected || deleteRes.rowsAffected[0] === 0) {
        throw createHttpError(404, "Không tìm thấy ảnh trong thư viện của cửa hàng.", "id", "GALLERY_ITEM_NOT_FOUND");
    }

    return { deletedId: itemId };
};

module.exports = {
    listGalleryItems,
    createGalleryItem,
    updateGalleryItem,
    reorderGalleryItems,
    deleteGalleryItem
};
