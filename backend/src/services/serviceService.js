const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");
const { verifyImageUrlOwnership } = require("../website/assets/assetReferenceHelper");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const createHttpError = (statusCode, message, field = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    if (field) {
        error.field = field;
    }
    return error;
};

const assertValidUuid = (id, label = "ID dịch vụ") => {
    if (!id || !UUID_REGEX.test(String(id).trim())) {
        throw createHttpError(400, `${label} không hợp lệ.`);
    }
};

const getOwnerProfileId = async (pool, accountId, userRole, requestedProfileId = null) => {
    const context = await resolveOwnerProfileContext(
        pool,
        accountId,
        userRole,
        requestedProfileId
    );
    return context.profileId;
};

const formatService = (row) => ({
    id: row.Id,
    profileId: row.ProfileId,
    name: row.Name,
    description: row.Description ?? null,
    price: Number(row.Price),
    durationMinutes: Number(row.DurationMinutes),
    imageUrl: row.ImageUrl ?? null,
    isActive: Boolean(row.IsActive),
    createdAt: row.CreatedAt
});

const normalizeOptionalString = (value) => {
    if (typeof value !== "string") {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
};

const listServices = async (
    accountId,
    userRole,
    { search = "", status = "all" } = {},
    requestedProfileId = null
) => {
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);

    const request = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    const conditions = ["ProfileId = @ProfileId"];

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
        request.input("Search", sql.NVarChar(200), `%${trimmedSearch}%`);
        conditions.push("Name LIKE @Search");
    }

    if (status === "active") {
        conditions.push("IsActive = 1");
    } else if (status === "inactive") {
        conditions.push("IsActive = 0");
    }

    const result = await request.query(`
        SELECT Id, ProfileId, Name, Description, Price, DurationMinutes, ImageUrl, IsActive, CreatedAt
        FROM dbo.Services
        WHERE ${conditions.join(" AND ")}
        ORDER BY CreatedAt DESC
    `);

    return result.recordset.map(formatService);
};

const getServiceById = async (accountId, userRole, serviceId, requestedProfileId = null) => {
    assertValidUuid(serviceId);
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);

    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, serviceId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT Id, ProfileId, Name, Description, Price, DurationMinutes, ImageUrl, IsActive, CreatedAt
            FROM dbo.Services
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy dịch vụ.");
    }

    return formatService(result.recordset[0]);
};

const createService = async (accountId, userRole, payload, requestedProfileId = null) => {
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);
    const normalizedImageUrl = normalizeOptionalString(payload.imageUrl);
    if (normalizedImageUrl) {
        await verifyImageUrlOwnership(pool, profileId, normalizedImageUrl, "imageUrl");
    }

    const result = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("Name", sql.NVarChar(200), payload.name.trim())
        .input("Description", sql.NVarChar(1000), normalizeOptionalString(payload.description))
        .input("Price", sql.Int, payload.price)
        .input("DurationMinutes", sql.Int, payload.durationMinutes)
        .input("ImageUrl", sql.NVarChar(500), normalizeOptionalString(payload.imageUrl))
        .input("IsActive", sql.Bit, payload.isActive ? 1 : 0)
        .query(`
            INSERT INTO dbo.Services (ProfileId, Name, Description, Price, DurationMinutes, ImageUrl, IsActive)
            OUTPUT
                INSERTED.Id,
                INSERTED.ProfileId,
                INSERTED.Name,
                INSERTED.Description,
                INSERTED.Price,
                INSERTED.DurationMinutes,
                INSERTED.ImageUrl,
                INSERTED.IsActive,
                INSERTED.CreatedAt
            VALUES (@ProfileId, @Name, @Description, @Price, @DurationMinutes, @ImageUrl, @IsActive)
        `);

    return formatService(result.recordset[0]);
};

const updateService = async (accountId, userRole, serviceId, payload, requestedProfileId = null) => {
    assertValidUuid(serviceId);
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);
    const normalizedImageUrl = normalizeOptionalString(payload.imageUrl);
    if (normalizedImageUrl) {
        await verifyImageUrlOwnership(pool, profileId, normalizedImageUrl, "imageUrl");
    }

    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, serviceId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("Name", sql.NVarChar(200), payload.name.trim())
        .input("Description", sql.NVarChar(1000), normalizeOptionalString(payload.description))
        .input("Price", sql.Int, payload.price)
        .input("DurationMinutes", sql.Int, payload.durationMinutes)
        .input("ImageUrl", sql.NVarChar(500), normalizeOptionalString(payload.imageUrl))
        .input("IsActive", sql.Bit, payload.isActive ? 1 : 0)
        .query(`
            UPDATE dbo.Services
            SET
                Name = @Name,
                Description = @Description,
                Price = @Price,
                DurationMinutes = @DurationMinutes,
                ImageUrl = @ImageUrl,
                IsActive = @IsActive
            OUTPUT
                INSERTED.Id,
                INSERTED.ProfileId,
                INSERTED.Name,
                INSERTED.Description,
                INSERTED.Price,
                INSERTED.DurationMinutes,
                INSERTED.ImageUrl,
                INSERTED.IsActive,
                INSERTED.CreatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy dịch vụ.");
    }

    return formatService(result.recordset[0]);
};

const toggleServiceStatus = async (accountId, userRole, serviceId, requestedProfileId = null) => {
    assertValidUuid(serviceId);
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);

    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, serviceId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            UPDATE dbo.Services
            SET IsActive = CASE WHEN IsActive = 1 THEN 0 ELSE 1 END
            OUTPUT
                INSERTED.Id,
                INSERTED.ProfileId,
                INSERTED.Name,
                INSERTED.Description,
                INSERTED.Price,
                INSERTED.DurationMinutes,
                INSERTED.ImageUrl,
                INSERTED.IsActive,
                INSERTED.CreatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy dịch vụ.");
    }

    return formatService(result.recordset[0]);
};

const deleteService = async (accountId, userRole, serviceId, requestedProfileId = null) => {
    assertValidUuid(serviceId);
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);

    const bookingCheck = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, serviceId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("SELECT TOP 1 1 AS hasBooking FROM dbo.Bookings WHERE ServiceId = @Id AND ProfileId = @ProfileId");

    if (bookingCheck.recordset.length > 0) {
        throw createHttpError(
            409,
            "Không thể xóa dịch vụ đã có lịch sử đặt lịch. Hãy chuyển sang trạng thái tạm ẩn."
        );
    }

    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, serviceId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("DELETE FROM dbo.Services WHERE Id = @Id AND ProfileId = @ProfileId");

    if (result.rowsAffected[0] === 0) {
        throw createHttpError(404, "Không tìm thấy dịch vụ.");
    }

    return { deleted: true };
};

module.exports = {
    listServices,
    getServiceById,
    createService,
    updateService,
    toggleServiceStatus,
    deleteService
};
