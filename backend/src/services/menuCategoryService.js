const { sql, getPool } = require("../config/database");
const {
    UUID_REGEX,
    createHttpError,
    getOwnerMenuContext,
    validateCategoryPayload,
    validateReorderIds
} = require("../utils/menuValidator");

const formatCategory = (row) => ({
    id: String(row.Id).toLowerCase(),
    profileId: String(row.ProfileId).toLowerCase(),
    name: row.Name,
    description: row.Description ?? null,
    sortOrder: Number(row.SortOrder || 0),
    isActive: Boolean(row.IsActive),
    itemCount: row.ItemCount !== undefined ? Number(row.ItemCount) : 0,
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt
});

const listCategories = async (accountId, userRole, requestedProfileId = null) => {
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT
                c.Id, c.ProfileId, c.Name, c.Description, c.SortOrder, c.IsActive,
                c.CreatedAt, c.UpdatedAt,
                (
                    SELECT COUNT(*)
                    FROM dbo.MenuItems mi
                    WHERE mi.CategoryId = c.Id AND mi.ProfileId = c.ProfileId
                ) AS ItemCount
            FROM dbo.MenuCategories c
            WHERE c.ProfileId = @ProfileId
            ORDER BY c.SortOrder ASC, c.CreatedAt ASC
        `);

    return res.recordset.map(formatCategory);
};

const createCategory = async (accountId, userRole, payload, requestedProfileId = null) => {
    const data = validateCategoryPayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("Name", sql.NVarChar(150), data.name)
        .input("Description", sql.NVarChar(500), data.description)
        .input("SortOrder", sql.Int, data.sortOrder)
        .input("IsActive", sql.Bit, data.isActive ? 1 : 0)
        .query(`
            INSERT INTO dbo.MenuCategories (ProfileId, Name, Description, SortOrder, IsActive)
            OUTPUT
                INSERTED.Id, INSERTED.ProfileId, INSERTED.Name, INSERTED.Description,
                INSERTED.SortOrder, INSERTED.IsActive, INSERTED.CreatedAt, INSERTED.UpdatedAt
            VALUES (@ProfileId, @Name, @Description, @SortOrder, @IsActive)
        `);

    return formatCategory({ ...res.recordset[0], ItemCount: 0 });
};

const updateCategory = async (accountId, userRole, categoryId, payload, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(categoryId || ""))) {
        throw createHttpError(400, "ID danh mục không hợp lệ.");
    }
    const data = validateCategoryPayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, categoryId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("Name", sql.NVarChar(150), data.name)
        .input("Description", sql.NVarChar(500), data.description)
        .input("SortOrder", sql.Int, data.sortOrder)
        .input("IsActive", sql.Bit, data.isActive ? 1 : 0)
        .query(`
            UPDATE dbo.MenuCategories
            SET
                Name = @Name,
                Description = @Description,
                SortOrder = @SortOrder,
                IsActive = @IsActive,
                UpdatedAt = SYSUTCDATETIME()
            OUTPUT
                INSERTED.Id, INSERTED.ProfileId, INSERTED.Name, INSERTED.Description,
                INSERTED.SortOrder, INSERTED.IsActive, INSERTED.CreatedAt, INSERTED.UpdatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy danh mục thực đơn.");
    }

    const countRes = await pool
        .request()
        .input("CategoryId", sql.UniqueIdentifier, categoryId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("SELECT COUNT(*) AS ItemCount FROM dbo.MenuItems WHERE CategoryId = @CategoryId AND ProfileId = @ProfileId");

    return formatCategory({
        ...res.recordset[0],
        ItemCount: countRes.recordset[0]?.ItemCount || 0
    });
};

const updateCategoryStatus = async (
    accountId,
    userRole,
    categoryId,
    payload = {},
    requestedProfileId = null
) => {
    if (!UUID_REGEX.test(String(categoryId || ""))) {
        throw createHttpError(400, "ID danh mục không hợp lệ.");
    }
    if (typeof payload.isActive !== "boolean") {
        throw createHttpError(400, "isActive phải là giá trị boolean.", "isActive");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerMenuContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, categoryId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("IsActive", sql.Bit, payload.isActive ? 1 : 0)
        .query(`
            UPDATE dbo.MenuCategories
            SET IsActive = @IsActive, UpdatedAt = SYSUTCDATETIME()
            OUTPUT
                INSERTED.Id, INSERTED.ProfileId, INSERTED.Name, INSERTED.Description,
                INSERTED.SortOrder, INSERTED.IsActive, INSERTED.CreatedAt, INSERTED.UpdatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy danh mục thực đơn.");
    }

    return formatCategory(res.recordset[0]);
};

const deleteCategory = async (
    accountId,
    userRole,
    categoryId,
    { unassignItems = false } = {},
    requestedProfileId = null
) => {
    if (!UUID_REGEX.test(String(categoryId || ""))) {
        throw createHttpError(400, "ID danh mục không hợp lệ.");
    }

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

        const catRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, categoryId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Id
                FROM dbo.MenuCategories ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND ProfileId = @ProfileId
            `);

        if (catRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy danh mục thực đơn.");
        }

        const itemsRes = await getRequest()
            .input("CategoryId", sql.UniqueIdentifier, categoryId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT COUNT(*) AS ItemCount
                FROM dbo.MenuItems ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE CategoryId = @CategoryId AND ProfileId = @ProfileId
            `);

        const itemCount = Number(itemsRes.recordset[0]?.ItemCount || 0);
        if (itemCount > 0) {
            if (!unassignItems) {
                throw createHttpError(
                    409,
                    `Danh mục đang có ${itemCount} món ăn/đồ uống. Vui lòng chuyển món sang danh mục khác trước khi xóa.`,
                    "categoryId",
                    "CATEGORY_HAS_ITEMS"
                );
            }

            await getRequest()
                .input("CategoryId", sql.UniqueIdentifier, categoryId)
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`
                    UPDATE dbo.MenuItems
                    SET CategoryId = NULL, UpdatedAt = SYSUTCDATETIME()
                    WHERE CategoryId = @CategoryId AND ProfileId = @ProfileId
                `);
        }

        await getRequest()
            .input("Id", sql.UniqueIdentifier, categoryId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query("DELETE FROM dbo.MenuCategories WHERE Id = @Id AND ProfileId = @ProfileId");

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return { id: String(categoryId).toLowerCase(), unassignedItemCount: unassignItems ? itemCount : 0 };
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

const reorderCategories = async (accountId, userRole, payload, requestedProfileId = null) => {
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
                FROM dbo.MenuCategories ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE ProfileId = @ProfileId
            `);

        const ownedIds = new Set(existingRes.recordset.map((r) => String(r.Id).toLowerCase()));
        for (const id of orderedIds) {
            if (!ownedIds.has(id)) {
                throw createHttpError(404, "Danh mục không tồn tại hoặc không thuộc cửa hàng.", "orderedIds");
            }
        }

        for (let i = 0; i < orderedIds.length; i += 1) {
            await getRequest()
                .input("Id", sql.UniqueIdentifier, orderedIds[i])
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .input("SortOrder", sql.Int, i)
                .query(`
                    UPDATE dbo.MenuCategories
                    SET SortOrder = @SortOrder, UpdatedAt = SYSUTCDATETIME()
                    WHERE Id = @Id AND ProfileId = @ProfileId
                `);
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return listCategories(accountId, userRole);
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
    listCategories,
    createCategory,
    updateCategory,
    updateCategoryStatus,
    deleteCategory,
    reorderCategories
};
