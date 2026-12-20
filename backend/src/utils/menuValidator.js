const { sql } = require("../config/database");
const { normalizeBusinessType, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("../services/profileService");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_AVAILABILITY_STATUSES = Object.freeze(["available", "sold_out", "hidden"]);

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
};

const getOwnerMenuContext = async (pool, accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được quản lý thực đơn.");
    }

    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const profRes = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT Id${schema.hasBusinessType ? ", BusinessType" : ""}
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (profRes.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cửa hàng.");
    }

    const profileRow = profRes.recordset[0];
    const businessType = normalizeBusinessType(profileRow.BusinessType);
    const moduleRows = await fetchProfileModuleRows(pool, profileRow.Id, schema);
    const enabledModules = resolveEffectiveModules(businessType, moduleRows);

    if (!enabledModules.includes("menu_catalog")) {
        throw createHttpError(
            403,
            "Cửa hàng chưa kích hoạt module Thực đơn (menu_catalog).",
            null,
            "MODULE_DISABLED"
        );
    }

    return {
        profileId: profileRow.Id,
        businessType,
        enabledModules
    };
};

const validateCategoryPayload = (body = {}) => {
    const { name, description, sortOrder, isActive } = body;

    if (typeof name !== "string" || name.trim().length === 0) {
        throw createHttpError(400, "Tên danh mục là bắt buộc.", "name");
    }
    const trimmedName = name.trim();
    if (trimmedName.length > 150) {
        throw createHttpError(400, "Tên danh mục tối đa 150 ký tự.", "name");
    }

    let normalizedDesc = null;
    if (description !== undefined && description !== null && description !== "") {
        if (typeof description !== "string") {
            throw createHttpError(400, "Mô tả danh mục phải là chuỗi ký tự.", "description");
        }
        const trimmedDesc = description.trim();
        if (trimmedDesc.length > 500) {
            throw createHttpError(400, "Mô tả danh mục tối đa 500 ký tự.", "description");
        }
        normalizedDesc = trimmedDesc || null;
    }

    let normalizedSort = 0;
    if (sortOrder !== undefined && sortOrder !== null && sortOrder !== "") {
        const parsedSort = Number(sortOrder);
        if (!Number.isInteger(parsedSort) || parsedSort < 0 || parsedSort > 1000000) {
            throw createHttpError(400, "Thứ tự sắp xếp phải là số nguyên >= 0.", "sortOrder");
        }
        normalizedSort = parsedSort;
    }

    let normalizedActive = true;
    if (isActive !== undefined) {
        if (typeof isActive !== "boolean") {
            throw createHttpError(400, "Trạng thái kích hoạt danh mục không hợp lệ.", "isActive");
        }
        normalizedActive = isActive;
    }

    return {
        name: trimmedName,
        description: normalizedDesc,
        sortOrder: normalizedSort,
        isActive: normalizedActive
    };
};

const validateMenuItemPayload = (body = {}) => {
    const {
        categoryId,
        name,
        description,
        price,
        assetId,
        availabilityStatus,
        isFeatured,
        sortOrder
    } = body;

    if (typeof name !== "string" || name.trim().length === 0) {
        throw createHttpError(400, "Tên món là bắt buộc.", "name");
    }
    const trimmedName = name.trim();
    if (trimmedName.length > 200) {
        throw createHttpError(400, "Tên món tối đa 200 ký tự.", "name");
    }

    let normalizedDesc = null;
    if (description !== undefined && description !== null && description !== "") {
        if (typeof description !== "string") {
            throw createHttpError(400, "Mô tả món phải là chuỗi ký tự.", "description");
        }
        const trimmedDesc = description.trim();
        if (trimmedDesc.length > 2000) {
            throw createHttpError(400, "Mô tả món tối đa 2000 ký tự.", "description");
        }
        normalizedDesc = trimmedDesc || null;
    }

    if (price === undefined || price === null || price === "") {
        throw createHttpError(400, "Giá món là bắt buộc.", "price");
    }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0 || numericPrice > 999999999.99) {
        throw createHttpError(400, "Giá món phải là số hợp lệ >= 0.", "price");
    }
    const normalizedPrice = Math.round(numericPrice * 100) / 100;

    let normalizedCategoryId = null;
    if (categoryId !== undefined && categoryId !== null && categoryId !== "") {
        if (!UUID_REGEX.test(String(categoryId))) {
            throw createHttpError(400, "CategoryId không hợp lệ.", "categoryId");
        }
        normalizedCategoryId = String(categoryId).toLowerCase();
    }

    let normalizedAssetId = null;
    if (assetId !== undefined && assetId !== null && assetId !== "") {
        if (!UUID_REGEX.test(String(assetId))) {
            throw createHttpError(400, "AssetId không hợp lệ.", "assetId");
        }
        normalizedAssetId = String(assetId).toLowerCase();
    }

    const statusStr =
        availabilityStatus === undefined || availabilityStatus === null || availabilityStatus === ""
            ? "available"
            : String(availabilityStatus).trim().toLowerCase();

    if (!ALLOWED_AVAILABILITY_STATUSES.includes(statusStr)) {
        throw createHttpError(
            400,
            "Trạng thái món chỉ hỗ trợ: available, sold_out, hidden.",
            "availabilityStatus"
        );
    }

    let normalizedFeatured = false;
    if (isFeatured !== undefined) {
        if (typeof isFeatured !== "boolean") {
            throw createHttpError(400, "Trường nổi bật (isFeatured) không hợp lệ.", "isFeatured");
        }
        normalizedFeatured = isFeatured;
    }

    let normalizedSort = 0;
    if (sortOrder !== undefined && sortOrder !== null && sortOrder !== "") {
        const parsedSort = Number(sortOrder);
        if (!Number.isInteger(parsedSort) || parsedSort < 0 || parsedSort > 1000000) {
            throw createHttpError(400, "Thứ tự sắp xếp phải là số nguyên >= 0.", "sortOrder");
        }
        normalizedSort = parsedSort;
    }

    return {
        categoryId: normalizedCategoryId,
        name: trimmedName,
        description: normalizedDesc,
        price: normalizedPrice,
        assetId: normalizedAssetId,
        availabilityStatus: statusStr,
        isFeatured: normalizedFeatured,
        sortOrder: normalizedSort
    };
};

const validateReorderIds = (body = {}) => {
    const { orderedIds } = body;
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
        throw createHttpError(400, "Danh sách orderedIds không được rỗng.", "orderedIds");
    }
    const seen = new Set();
    const result = [];
    for (const rawId of orderedIds) {
        const id = String(rawId || "").trim().toLowerCase();
        if (!UUID_REGEX.test(id)) {
            throw createHttpError(400, "orderedIds chứa ID không hợp lệ.", "orderedIds");
        }
        if (seen.has(id)) {
            throw createHttpError(400, "orderedIds không được chứa ID trùng lặp.", "orderedIds");
        }
        seen.add(id);
        result.push(id);
    }
    return result;
};

module.exports = {
    UUID_REGEX,
    ALLOWED_AVAILABILITY_STATUSES,
    createHttpError,
    getOwnerMenuContext,
    validateCategoryPayload,
    validateMenuItemPayload,
    validateReorderIds
};
