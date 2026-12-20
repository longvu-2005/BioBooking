const { sql } = require("../config/database");
const { normalizeBusinessType, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("../services/profileService");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_APPROVAL_MODES = Object.freeze(["AUTO_APPROVE", "MANUAL_APPROVAL"]);
const ALLOWED_TABLE_STATUSES = Object.freeze(["active", "maintenance", "inactive"]);
const ALLOWED_RESTAURANT_BUSINESS_TYPES = Object.freeze(["restaurant", "cafe"]);

const DEFAULT_RESTAURANT_SETTINGS = Object.freeze({
    approvalMode: "MANUAL_APPROVAL",
    defaultDiningMinutes: 90,
    allowTableCombine: false,
    maxPartySize: 20
});

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
};

const getOwnerRestaurantContext = async (pool, accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được quản lý nhà hàng.");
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
    if (!ALLOWED_RESTAURANT_BUSINESS_TYPES.includes(businessType)) {
        throw createHttpError(
            403,
            "Chức năng này chỉ khả dụng cho loại hình Nhà hàng hoặc Café.",
            null,
            "MODULE_DISABLED"
        );
    }

    const moduleRows = await fetchProfileModuleRows(pool, profileRow.Id, schema);
    const enabledModules = resolveEffectiveModules(businessType, moduleRows);

    if (!enabledModules.includes("table_reservation")) {
        throw createHttpError(
            403,
            "Cửa hàng chưa kích hoạt module Quản lý bàn & Đặt bàn (table_reservation).",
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

const validateSettingsPayload = (body = {}) => {
    const { approvalMode, defaultDiningMinutes, allowTableCombine, maxPartySize } = body;

    if (typeof approvalMode !== "string" || !ALLOWED_APPROVAL_MODES.includes(approvalMode.trim())) {
        throw createHttpError(
            400,
            "Phương thức xác nhận chỉ hỗ trợ: AUTO_APPROVE hoặc MANUAL_APPROVAL.",
            "approvalMode"
        );
    }

    const parsedMinutes = Number(defaultDiningMinutes);
    if (!Number.isInteger(parsedMinutes) || parsedMinutes < 15 || parsedMinutes > 720) {
        throw createHttpError(
            400,
            "Thời lượng mặc định mỗi lượt phải là số nguyên từ 15 đến 720 phút.",
            "defaultDiningMinutes"
        );
    }

    if (typeof allowTableCombine !== "boolean") {
        throw createHttpError(
            400,
            "Cấu hình cho phép ghép bàn (allowTableCombine) phải là boolean.",
            "allowTableCombine"
        );
    }

    const parsedMaxParty = Number(maxPartySize);
    if (!Number.isInteger(parsedMaxParty) || parsedMaxParty < 1 || parsedMaxParty > 200) {
        throw createHttpError(
            400,
            "Số khách tối đa mỗi lượt phải là số nguyên từ 1 đến 200.",
            "maxPartySize"
        );
    }

    return {
        approvalMode: approvalMode.trim(),
        defaultDiningMinutes: parsedMinutes,
        allowTableCombine,
        maxPartySize: parsedMaxParty
    };
};

const validateTablePayload = (body = {}) => {
    const { tableCode, tableName, areaName, capacity, allowCombine, status, sortOrder } = body;

    if (typeof tableCode !== "string" || tableCode.trim().length === 0) {
        throw createHttpError(400, "Mã bàn (tableCode) là bắt buộc.", "tableCode");
    }
    const trimmedCode = tableCode.trim();
    if (trimmedCode.length > 50) {
        throw createHttpError(400, "Mã bàn tối đa 50 ký tự.", "tableCode");
    }

    let normalizedName = null;
    if (tableName !== undefined && tableName !== null && tableName !== "") {
        if (typeof tableName !== "string") {
            throw createHttpError(400, "Tên bàn phải là chuỗi ký tự.", "tableName");
        }
        const trimmedName = tableName.trim();
        if (trimmedName.length > 150) {
            throw createHttpError(400, "Tên bàn tối đa 150 ký tự.", "tableName");
        }
        normalizedName = trimmedName || null;
    }

    let normalizedArea = null;
    if (areaName !== undefined && areaName !== null && areaName !== "") {
        if (typeof areaName !== "string") {
            throw createHttpError(400, "Tên khu vực phải là chuỗi ký tự.", "areaName");
        }
        const trimmedArea = areaName.trim();
        if (trimmedArea.length > 100) {
            throw createHttpError(400, "Tên khu vực tối đa 100 ký tự.", "areaName");
        }
        normalizedArea = trimmedArea || null;
    }

    const parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 500) {
        throw createHttpError(400, "Sức chứa bàn phải là số nguyên dương (1–500).", "capacity");
    }

    let normalizedAllowCombine = false;
    if (allowCombine !== undefined) {
        if (typeof allowCombine !== "boolean") {
            throw createHttpError(400, "allowCombine phải là boolean.", "allowCombine");
        }
        normalizedAllowCombine = allowCombine;
    }

    const statusStr =
        status === undefined || status === null || status === ""
            ? "active"
            : String(status).trim().toLowerCase();
    if (!ALLOWED_TABLE_STATUSES.includes(statusStr)) {
        throw createHttpError(
            400,
            "Trạng thái bàn chỉ hỗ trợ: active, maintenance, inactive.",
            "status"
        );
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
        tableCode: trimmedCode,
        tableName: normalizedName,
        areaName: normalizedArea,
        capacity: parsedCapacity,
        allowCombine: normalizedAllowCombine,
        status: statusStr,
        sortOrder: normalizedSort
    };
};

module.exports = {
    UUID_REGEX,
    ALLOWED_APPROVAL_MODES,
    ALLOWED_TABLE_STATUSES,
    DEFAULT_RESTAURANT_SETTINGS,
    createHttpError,
    getOwnerRestaurantContext,
    validateSettingsPayload,
    validateTablePayload
};
