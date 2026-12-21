const { sql, getPool } = require("../config/database");
const { validateReorderIds } = require("../utils/menuValidator");
const {
    UUID_REGEX,
    ALLOWED_TABLE_STATUSES,
    createHttpError,
    getOwnerRestaurantContext,
    validateTablePayload
} = require("../utils/restaurantValidator");

const formatTable = (row) => ({
    id: String(row.Id).toLowerCase(),
    profileId: String(row.ProfileId).toLowerCase(),
    tableCode: row.TableCode,
    tableName: row.TableName ?? null,
    areaName: row.AreaName ?? null,
    capacity: Number(row.Capacity),
    allowCombine: Boolean(row.AllowCombine),
    status: row.Status,
    sortOrder: Number(row.SortOrder || 0),
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt
});

const listTables = async (
    accountId,
    userRole,
    { areaName = "", status = "all", search = "" } = {},
    requestedProfileId = null
) => {
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const request = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    const conditions = ["ProfileId = @ProfileId"];

    if (status && status !== "all") {
        if (!ALLOWED_TABLE_STATUSES.includes(status)) {
            throw createHttpError(400, "Trạng thái lọc không hợp lệ.", "status");
        }
        request.input("Status", sql.VarChar(30), status);
        conditions.push("Status = @Status");
    }

    const trimmedArea = typeof areaName === "string" ? areaName.trim() : "";
    if (trimmedArea && trimmedArea !== "all") {
        request.input("AreaName", sql.NVarChar(100), trimmedArea);
        conditions.push("AreaName = @AreaName");
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
        request.input("Search", sql.NVarChar(150), `%${trimmedSearch}%`);
        conditions.push("(TableCode LIKE @Search OR TableName LIKE @Search)");
    }

    const res = await request.query(`
        SELECT
            Id, ProfileId, TableCode, TableName, AreaName,
            Capacity, AllowCombine, Status, SortOrder, CreatedAt, UpdatedAt
        FROM dbo.RestaurantTables
        WHERE ${conditions.join(" AND ")}
        ORDER BY SortOrder ASC, CreatedAt ASC
    `);

    return res.recordset.map(formatTable);
};

const getTableById = async (accountId, userRole, tableId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(tableId || ""))) {
        throw createHttpError(400, "ID bàn không hợp lệ.");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, tableId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT
                Id, ProfileId, TableCode, TableName, AreaName,
                Capacity, AllowCombine, Status, SortOrder, CreatedAt, UpdatedAt
            FROM dbo.RestaurantTables
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy bàn.");
    }

    return formatTable(res.recordset[0]);
};

const createTable = async (accountId, userRole, payload, requestedProfileId = null) => {
    const data = validateTablePayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const dupRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("TableCode", sql.NVarChar(50), data.tableCode)
        .query("SELECT Id FROM dbo.RestaurantTables WHERE ProfileId = @ProfileId AND LOWER(TableCode) = LOWER(@TableCode)");

    if (dupRes.recordset.length > 0) {
        throw createHttpError(
            409,
            `Mã bàn '${data.tableCode}' đã tồn tại trong cửa hàng.`,
            "tableCode",
            "TABLE_CODE_DUPLICATE"
        );
    }

    try {
        const res = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("TableCode", sql.NVarChar(50), data.tableCode)
            .input("TableName", sql.NVarChar(150), data.tableName)
            .input("AreaName", sql.NVarChar(100), data.areaName)
            .input("Capacity", sql.Int, data.capacity)
            .input("AllowCombine", sql.Bit, data.allowCombine ? 1 : 0)
            .input("Status", sql.VarChar(30), data.status)
            .input("SortOrder", sql.Int, data.sortOrder)
            .query(`
                INSERT INTO dbo.RestaurantTables (
                    ProfileId, TableCode, TableName, AreaName,
                    Capacity, AllowCombine, Status, SortOrder
                )
                OUTPUT
                    INSERTED.Id, INSERTED.ProfileId, INSERTED.TableCode, INSERTED.TableName,
                    INSERTED.AreaName, INSERTED.Capacity, INSERTED.AllowCombine,
                    INSERTED.Status, INSERTED.SortOrder, INSERTED.CreatedAt, INSERTED.UpdatedAt
                VALUES (
                    @ProfileId, @TableCode, @TableName, @AreaName,
                    @Capacity, @AllowCombine, @Status, @SortOrder
                )
            `);

        return formatTable(res.recordset[0]);
    } catch (error) {
        if (error?.number === 2601 || error?.number === 2627) {
            throw createHttpError(
                409,
                `Mã bàn '${data.tableCode}' đã tồn tại trong cửa hàng.`,
                "tableCode",
                "TABLE_CODE_DUPLICATE"
            );
        }
        throw error;
    }
};

const updateTable = async (accountId, userRole, tableId, payload, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(tableId || ""))) {
        throw createHttpError(400, "ID bàn không hợp lệ.");
    }
    const data = validateTablePayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const dupRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("TableCode", sql.NVarChar(50), data.tableCode)
        .input("ExcludeId", sql.UniqueIdentifier, tableId)
        .query(`
            SELECT Id
            FROM dbo.RestaurantTables
            WHERE ProfileId = @ProfileId
              AND LOWER(TableCode) = LOWER(@TableCode)
              AND Id <> @ExcludeId
        `);

    if (dupRes.recordset.length > 0) {
        throw createHttpError(
            409,
            `Mã bàn '${data.tableCode}' đã tồn tại trong cửa hàng.`,
            "tableCode",
            "TABLE_CODE_DUPLICATE"
        );
    }

    try {
        const res = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, tableId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("TableCode", sql.NVarChar(50), data.tableCode)
            .input("TableName", sql.NVarChar(150), data.tableName)
            .input("AreaName", sql.NVarChar(100), data.areaName)
            .input("Capacity", sql.Int, data.capacity)
            .input("AllowCombine", sql.Bit, data.allowCombine ? 1 : 0)
            .input("Status", sql.VarChar(30), data.status)
            .input("SortOrder", sql.Int, data.sortOrder)
            .query(`
                UPDATE dbo.RestaurantTables
                SET
                    TableCode = @TableCode,
                    TableName = @TableName,
                    AreaName = @AreaName,
                    Capacity = @Capacity,
                    AllowCombine = @AllowCombine,
                    Status = @Status,
                    SortOrder = @SortOrder,
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT
                    INSERTED.Id, INSERTED.ProfileId, INSERTED.TableCode, INSERTED.TableName,
                    INSERTED.AreaName, INSERTED.Capacity, INSERTED.AllowCombine,
                    INSERTED.Status, INSERTED.SortOrder, INSERTED.CreatedAt, INSERTED.UpdatedAt
                WHERE Id = @Id AND ProfileId = @ProfileId
            `);

        if (res.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy bàn.");
        }

        return formatTable(res.recordset[0]);
    } catch (error) {
        if (error?.number === 2601 || error?.number === 2627) {
            throw createHttpError(
                409,
                `Mã bàn '${data.tableCode}' đã tồn tại trong cửa hàng.`,
                "tableCode",
                "TABLE_CODE_DUPLICATE"
            );
        }
        throw error;
    }
};

const updateTableStatus = async (accountId, userRole, tableId, payload = {}, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(tableId || ""))) {
        throw createHttpError(400, "ID bàn không hợp lệ.");
    }
    const statusStr = String(payload.status || "").trim().toLowerCase();
    if (!ALLOWED_TABLE_STATUSES.includes(statusStr)) {
        throw createHttpError(
            400,
            "Trạng thái bàn chỉ hỗ trợ: active, maintenance, inactive.",
            "status"
        );
    }

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, tableId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("Status", sql.VarChar(30), statusStr)
        .query(`
            UPDATE dbo.RestaurantTables
            SET Status = @Status, UpdatedAt = SYSUTCDATETIME()
            OUTPUT
                INSERTED.Id, INSERTED.ProfileId, INSERTED.TableCode, INSERTED.TableName,
                INSERTED.AreaName, INSERTED.Capacity, INSERTED.AllowCombine,
                INSERTED.Status, INSERTED.SortOrder, INSERTED.CreatedAt, INSERTED.UpdatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy bàn.");
    }

    return formatTable(res.recordset[0]);
};

const deleteTable = async (accountId, userRole, tableId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(tableId || ""))) {
        throw createHttpError(400, "ID bàn không hợp lệ.");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const tableRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, tableId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Id
                FROM dbo.RestaurantTables ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND ProfileId = @ProfileId
            `);

        if (tableRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy bàn.");
        }

        // Guard for Group 4 TableReservations references: never hard-delete referenced tables
        const resvTblRes = await getRequest()
            .query("SELECT CASE WHEN OBJECT_ID(N'dbo.TableReservationTables', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasResvTables");
        if (resvTblRes.recordset[0]?.HasResvTables) {
            const refRes = await getRequest()
                .input("TableId", sql.UniqueIdentifier, tableId)
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`
                    SELECT TOP 1 1 AS Found
                    FROM dbo.TableReservationTables ${transaction ? "WITH (HOLDLOCK)" : ""}
                    WHERE TableId = @TableId AND ProfileId = @ProfileId
                `);
            if (refRes.recordset.length > 0) {
                throw createHttpError(
                    409,
                    "Bàn đã có dữ liệu đặt bàn liên quan và không thể xóa.",
                    null,
                    "TABLE_IN_USE"
                );
            }
        }

        await getRequest()
            .input("Id", sql.UniqueIdentifier, tableId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                DELETE FROM dbo.RestaurantTables
                WHERE Id = @Id AND ProfileId = @ProfileId
            `);

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return { id: String(tableId).toLowerCase() };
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

const reorderTables = async (accountId, userRole, payload, requestedProfileId = null) => {
    const orderedIds = validateReorderIds(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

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
                FROM dbo.RestaurantTables ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE ProfileId = @ProfileId
            `);

        const ownedIds = new Set(existingRes.recordset.map((r) => String(r.Id).toLowerCase()));
        for (const id of orderedIds) {
            if (!ownedIds.has(id)) {
                throw createHttpError(404, "Bàn không tồn tại hoặc không thuộc cửa hàng.", "orderedIds");
            }
        }

        for (let i = 0; i < orderedIds.length; i += 1) {
            await getRequest()
                .input("Id", sql.UniqueIdentifier, orderedIds[i])
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .input("SortOrder", sql.Int, i)
                .query(`
                    UPDATE dbo.RestaurantTables
                    SET SortOrder = @SortOrder, UpdatedAt = SYSUTCDATETIME()
                    WHERE Id = @Id AND ProfileId = @ProfileId
                `);
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return listTables(accountId, userRole, {});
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
    listTables,
    getTableById,
    createTable,
    updateTable,
    updateTableStatus,
    deleteTable,
    reorderTables
};
