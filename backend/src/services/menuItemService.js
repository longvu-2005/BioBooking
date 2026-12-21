const { sql, getPool } = require("../config/database");
const { buildOwnerAssetUrl } = require("./websiteAssetService");
const {
    UUID_REGEX,
    ALLOWED_AVAILABILITY_STATUSES,
    createHttpError,
    getOwnerMenuContext,
    validateMenuItemPayload,
    validateReorderIds
} = require("../utils/menuValidator");

const formatMenuItem = (row) => {
    const assetId = row.AssetId ? String(row.AssetId).toLowerCase() : null;
    const siteId = row.AssetSiteId ? String(row.AssetSiteId).toLowerCase() : null;
    return {
        id: String(row.Id).toLowerCase(),
        profileId: String(row.ProfileId).toLowerCase(),
        categoryId: row.CategoryId ? String(row.CategoryId).toLowerCase() : null,
        categoryName: row.CategoryName ?? null,
        name: row.Name,
        description: row.Description ?? null,
        price: Number(row.Price),
        assetId,
        imageUrl: assetId && siteId ? buildOwnerAssetUrl(assetId, siteId) : null,
        availabilityStatus: row.AvailabilityStatus,
        isFeatured: Boolean(row.IsFeatured),
        sortOrder: Number(row.SortOrder || 0),
        createdAt: row.CreatedAt,
        updatedAt: row.UpdatedAt
    };
};

const verifyCategoryOwnership = async (runner, profileId, categoryId) => {
    if (!categoryId) return;
    const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const res = await req
        .input("Id", sql.UniqueIdentifier, categoryId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("SELECT Id FROM dbo.MenuCategories WHERE Id = @Id AND ProfileId = @ProfileId");

    if (res.recordset.length === 0) {
        throw createHttpError(400, "Danh mục không tồn tại hoặc không thuộc cửa hàng.", "categoryId");
    }
};

const verifyAssetOwnershipForProfile = async (runner, profileId, assetId) => {
    if (!assetId) return null;
    const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const res = await req
        .input("AssetId", sql.UniqueIdentifier, assetId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT a.Id, a.SiteId
            FROM dbo.WebsiteAssets a
            INNER JOIN dbo.WebsiteSites s ON s.Id = a.SiteId
            WHERE a.Id = @AssetId
              AND s.ProfileId = @ProfileId
              AND a.IsDeleted = 0
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(
            400,
            "Hình ảnh không tồn tại, đã bị xóa hoặc không thuộc Website của cửa hàng.",
            "assetId",
            "INVALID_ASSET_REFERENCE"
        );
    }

    return res.recordset[0].SiteId;
};

const listMenuItems = async (
    accountId,
    userRole,
    { categoryId = "", status = "all", search = "" } = {},
    requestedProfileId = null
) => {
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const request = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    const conditions = ["mi.ProfileId = @ProfileId"];

    if (categoryId === "uncategorized") {
        conditions.push("mi.CategoryId IS NULL");
    } else if (categoryId && categoryId !== "all") {
        if (!UUID_REGEX.test(String(categoryId))) {
            throw createHttpError(400, "categoryId lọc không hợp lệ.", "categoryId");
        }
        request.input("CategoryId", sql.UniqueIdentifier, categoryId);
        conditions.push("mi.CategoryId = @CategoryId");
    }

    if (status && status !== "all") {
        if (!ALLOWED_AVAILABILITY_STATUSES.includes(status)) {
            throw createHttpError(400, "Trạng thái lọc không hợp lệ.", "status");
        }
        request.input("AvailabilityStatus", sql.VarChar(20), status);
        conditions.push("mi.AvailabilityStatus = @AvailabilityStatus");
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
        request.input("Search", sql.NVarChar(200), `%${trimmedSearch}%`);
        conditions.push("mi.Name LIKE @Search");
    }

    const res = await request.query(`
        SELECT
            mi.Id, mi.ProfileId, mi.CategoryId, c.Name AS CategoryName,
            mi.Name, mi.Description, mi.Price, mi.AssetId, a.SiteId AS AssetSiteId,
            mi.AvailabilityStatus, mi.IsFeatured, mi.SortOrder, mi.CreatedAt, mi.UpdatedAt
        FROM dbo.MenuItems mi
        LEFT JOIN dbo.MenuCategories c ON c.Id = mi.CategoryId AND c.ProfileId = mi.ProfileId
        LEFT JOIN dbo.WebsiteAssets a ON a.Id = mi.AssetId AND a.IsDeleted = 0
        WHERE ${conditions.join(" AND ")}
        ORDER BY mi.SortOrder ASC, mi.CreatedAt DESC
    `);

    return res.recordset.map(formatMenuItem);
};

const getMenuItemById = async (accountId, userRole, itemId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(itemId || ""))) {
        throw createHttpError(400, "ID món không hợp lệ.");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT
                mi.Id, mi.ProfileId, mi.CategoryId, c.Name AS CategoryName,
                mi.Name, mi.Description, mi.Price, mi.AssetId, a.SiteId AS AssetSiteId,
                mi.AvailabilityStatus, mi.IsFeatured, mi.SortOrder, mi.CreatedAt, mi.UpdatedAt
            FROM dbo.MenuItems mi
            LEFT JOIN dbo.MenuCategories c ON c.Id = mi.CategoryId AND c.ProfileId = mi.ProfileId
            LEFT JOIN dbo.WebsiteAssets a ON a.Id = mi.AssetId AND a.IsDeleted = 0
            WHERE mi.Id = @Id AND mi.ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy món trong thực đơn.");
    }

    return formatMenuItem(res.recordset[0]);
};

const createMenuItem = async (accountId, userRole, payload, requestedProfileId = null) => {
    const data = validateMenuItemPayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    await verifyCategoryOwnership(pool, profileId, data.categoryId);
    await verifyAssetOwnershipForProfile(pool, profileId, data.assetId);

    const insertRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("CategoryId", sql.UniqueIdentifier, data.categoryId)
        .input("Name", sql.NVarChar(200), data.name)
        .input("Description", sql.NVarChar(2000), data.description)
        .input("Price", sql.Decimal(18, 2), data.price)
        .input("AssetId", sql.UniqueIdentifier, data.assetId)
        .input("AvailabilityStatus", sql.VarChar(20), data.availabilityStatus)
        .input("IsFeatured", sql.Bit, data.isFeatured ? 1 : 0)
        .input("SortOrder", sql.Int, data.sortOrder)
        .query(`
            INSERT INTO dbo.MenuItems (
                ProfileId, CategoryId, Name, Description, Price,
                AssetId, AvailabilityStatus, IsFeatured, SortOrder
            )
            OUTPUT INSERTED.Id
            VALUES (
                @ProfileId, @CategoryId, @Name, @Description, @Price,
                @AssetId, @AvailabilityStatus, @IsFeatured, @SortOrder
            )
        `);

    return getMenuItemById(accountId, userRole, insertRes.recordset[0].Id, requestedProfileId);
};

const updateMenuItem = async (accountId, userRole, itemId, payload, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(itemId || ""))) {
        throw createHttpError(400, "ID món không hợp lệ.");
    }
    const data = validateMenuItemPayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    await verifyCategoryOwnership(pool, profileId, data.categoryId);
    await verifyAssetOwnershipForProfile(pool, profileId, data.assetId);

    const updateRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("CategoryId", sql.UniqueIdentifier, data.categoryId)
        .input("Name", sql.NVarChar(200), data.name)
        .input("Description", sql.NVarChar(2000), data.description)
        .input("Price", sql.Decimal(18, 2), data.price)
        .input("AssetId", sql.UniqueIdentifier, data.assetId)
        .input("AvailabilityStatus", sql.VarChar(20), data.availabilityStatus)
        .input("IsFeatured", sql.Bit, data.isFeatured ? 1 : 0)
        .input("SortOrder", sql.Int, data.sortOrder)
        .query(`
            UPDATE dbo.MenuItems
            SET
                CategoryId = @CategoryId,
                Name = @Name,
                Description = @Description,
                Price = @Price,
                AssetId = @AssetId,
                AvailabilityStatus = @AvailabilityStatus,
                IsFeatured = @IsFeatured,
                SortOrder = @SortOrder,
                UpdatedAt = SYSUTCDATETIME()
            OUTPUT INSERTED.Id
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (updateRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy món trong thực đơn.");
    }

    return getMenuItemById(accountId, userRole, itemId, requestedProfileId);
};

const updateMenuItemAvailability = async (
    accountId,
    userRole,
    itemId,
    payload = {},
    requestedProfileId = null
) => {
    if (!UUID_REGEX.test(String(itemId || ""))) {
        throw createHttpError(400, "ID món không hợp lệ.");
    }
    const statusStr = String(payload.availabilityStatus || "").trim().toLowerCase();
    if (!ALLOWED_AVAILABILITY_STATUSES.includes(statusStr)) {
        throw createHttpError(
            400,
            "Trạng thái món chỉ hỗ trợ: available, sold_out, hidden.",
            "availabilityStatus"
        );
    }

    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("AvailabilityStatus", sql.VarChar(20), statusStr)
        .query(`
            UPDATE dbo.MenuItems
            SET AvailabilityStatus = @AvailabilityStatus, UpdatedAt = SYSUTCDATETIME()
            OUTPUT INSERTED.Id
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy món trong thực đơn.");
    }

    return getMenuItemById(accountId, userRole, itemId, requestedProfileId);
};

const deleteMenuItem = async (accountId, userRole, itemId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(itemId || ""))) {
        throw createHttpError(400, "ID món không hợp lệ.");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    // Delete only MenuItem row; never delete WebsiteAssets when deleting a MenuItem.
    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, itemId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            DELETE FROM dbo.MenuItems
            OUTPUT DELETED.Id
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy món trong thực đơn.");
    }

    return { id: String(itemId).toLowerCase() };
};

const reorderMenuItems = async (accountId, userRole, payload, requestedProfileId = null) => {
    const orderedIds = validateReorderIds(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const existingRes = await getRequest()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Id
                FROM dbo.MenuItems ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE ProfileId = @ProfileId
            `);

        const ownedIds = new Set(existingRes.recordset.map((r) => String(r.Id).toLowerCase()));
        for (const id of orderedIds) {
            if (!ownedIds.has(id)) {
                throw createHttpError(404, "Món ăn không tồn tại hoặc không thuộc cửa hàng.", "orderedIds");
            }
        }

        for (let i = 0; i < orderedIds.length; i += 1) {
            await getRequest()
                .input("Id", sql.UniqueIdentifier, orderedIds[i])
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .input("SortOrder", sql.Int, i)
                .query(`
                    UPDATE dbo.MenuItems
                    SET SortOrder = @SortOrder, UpdatedAt = SYSUTCDATETIME()
                    WHERE Id = @Id AND ProfileId = @ProfileId
                `);
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return listMenuItems(accountId, userRole, {});
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback errors
            }
        }
        throw error;
    }
};

module.exports = {
    listMenuItems,
    getMenuItemById,
    createMenuItem,
    updateMenuItem,
    updateMenuItemAvailability,
    deleteMenuItem,
    reorderMenuItems
};
