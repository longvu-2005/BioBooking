const DEFAULT_BUSINESS_TYPE = "spa_salon";

const BUSINESS_MODULES = Object.freeze({
    service_booking: Object.freeze({
        key: "service_booking",
        label: "Dịch vụ & Lịch hẹn",
        description: "Quản lý dịch vụ, khung giờ hoạt động và đặt lịch hẹn theo slot.",
        implemented: true
    }),
    menu_catalog: Object.freeze({
        key: "menu_catalog",
        label: "Thực đơn (Menu)",
        description: "Quản lý danh mục, món ăn/đồ uống, giá và trạng thái bán.",
        implemented: false
    }),
    table_reservation: Object.freeze({
        key: "table_reservation",
        label: "Quản lý bàn & Đặt bàn",
        description: "Quản lý bàn, khu vực, sức chứa và tiếp nhận đặt bàn.",
        implemented: false
    })
});

const BUSINESS_TYPES = Object.freeze({
    spa_salon: Object.freeze({
        key: "spa_salon",
        label: "Spa / Salon",
        description: "Quản lý dịch vụ và lịch hẹn theo khung giờ.",
        supportedModules: Object.freeze(["service_booking"]),
        defaultModules: Object.freeze(["service_booking"])
    }),
    restaurant: Object.freeze({
        key: "restaurant",
        label: "Nhà hàng / Quán ăn",
        description: "Quản lý thực đơn món ăn, bàn và đặt bàn.",
        supportedModules: Object.freeze(["menu_catalog", "table_reservation"]),
        defaultModules: Object.freeze(["menu_catalog", "table_reservation"])
    }),
    cafe: Object.freeze({
        key: "cafe",
        label: "Café / Trà sữa",
        description: "Quản lý thực đơn đồ uống và đặt chỗ.",
        supportedModules: Object.freeze(["menu_catalog", "table_reservation"]),
        defaultModules: Object.freeze(["menu_catalog", "table_reservation"])
    }),
    personal_brand: Object.freeze({
        key: "personal_brand",
        label: "Thương hiệu cá nhân",
        description: "Giới thiệu thương hiệu cá nhân, portfolio, liên kết và dịch vụ tư vấn.",
        supportedModules: Object.freeze(["service_booking"]),
        defaultModules: Object.freeze(["service_booking"])
    })
});

const VALID_BUSINESS_TYPE_KEYS = Object.freeze(Object.keys(BUSINESS_TYPES));
const VALID_MODULE_KEYS = Object.freeze(Object.keys(BUSINESS_MODULES));

const isValidBusinessType = (businessType) =>
    typeof businessType === "string" && Object.prototype.hasOwnProperty.call(BUSINESS_TYPES, businessType);

const isValidModuleKey = (moduleKey) =>
    typeof moduleKey === "string" && Object.prototype.hasOwnProperty.call(BUSINESS_MODULES, moduleKey);

const normalizeBusinessType = (businessType) => {
    if (typeof businessType !== "string") {
        return DEFAULT_BUSINESS_TYPE;
    }
    const normalized = businessType.trim().toLowerCase();
    return isValidBusinessType(normalized) ? normalized : DEFAULT_BUSINESS_TYPE;
};

const getBusinessTypeConfig = (businessType) =>
    BUSINESS_TYPES[normalizeBusinessType(businessType)];

const getSupportedModulesForBusinessType = (businessType) => {
    if (!isValidBusinessType(businessType)) {
        return [];
    }
    return [...BUSINESS_TYPES[businessType].supportedModules];
};

const getDefaultModulesForBusinessType = (businessType) => {
    if (!isValidBusinessType(businessType)) {
        return [...BUSINESS_TYPES[DEFAULT_BUSINESS_TYPE].defaultModules];
    }
    return [...BUSINESS_TYPES[businessType].defaultModules];
};

const validateBusinessTypeAndModules = (rawBusinessType, rawEnabledModules, fallbackBusinessType = DEFAULT_BUSINESS_TYPE) => {
    const businessType =
        rawBusinessType === undefined || rawBusinessType === null || rawBusinessType === ""
            ? fallbackBusinessType
            : String(rawBusinessType).trim().toLowerCase();

    if (!isValidBusinessType(businessType)) {
        return {
            valid: false,
            field: "businessType",
            message: `Loại hình kinh doanh không hợp lệ. Chỉ hỗ trợ: ${VALID_BUSINESS_TYPE_KEYS.join(", ")}.`
        };
    }

    const supported = BUSINESS_TYPES[businessType].supportedModules;

    if (rawEnabledModules === undefined) {
        return {
            valid: true,
            businessType,
            enabledModules: [...BUSINESS_TYPES[businessType].defaultModules]
        };
    }

    if (!Array.isArray(rawEnabledModules)) {
        return {
            valid: false,
            field: "enabledModules",
            message: "Danh sách module kích hoạt phải là một mảng."
        };
    }

    const normalized = [];
    const seen = new Set();

    for (const item of rawEnabledModules) {
        const key = typeof item === "string" ? item.trim().toLowerCase() : "";
        if (!isValidModuleKey(key)) {
            return {
                valid: false,
                field: "enabledModules",
                message: `Module '${String(item)}' không tồn tại trong hệ thống.`
            };
        }
        if (!supported.includes(key)) {
            return {
                valid: false,
                field: "enabledModules",
                message: `Module '${key}' không được hỗ trợ cho loại hình '${BUSINESS_TYPES[businessType].label}'.`
            };
        }
        if (!seen.has(key)) {
            seen.add(key);
            normalized.push(key);
        }
    }

    return {
        valid: true,
        businessType,
        enabledModules: normalized
    };
};

const resolveEffectiveModules = (businessType, moduleRows = null) => {
    const normalizedType = normalizeBusinessType(businessType);
    const supported = BUSINESS_TYPES[normalizedType].supportedModules;

    if (!Array.isArray(moduleRows) || moduleRows.length === 0) {
        return [...BUSINESS_TYPES[normalizedType].defaultModules];
    }

    const enabled = [];
    const seen = new Set();
    for (const row of moduleRows) {
        const key = typeof row === "string" ? row : row?.ModuleKey;
        const isEnabled = typeof row === "string" ? true : Boolean(row?.IsEnabled);
        if (isEnabled && supported.includes(key) && !seen.has(key)) {
            seen.add(key);
            enabled.push(key);
        }
    }
    return enabled;
};

const getBusinessCatalogMetadata = () => ({
    businessTypes: VALID_BUSINESS_TYPE_KEYS.map((key) => ({
        ...BUSINESS_TYPES[key],
        supportedModules: [...BUSINESS_TYPES[key].supportedModules],
        defaultModules: [...BUSINESS_TYPES[key].defaultModules]
    })),
    modules: VALID_MODULE_KEYS.map((key) => ({ ...BUSINESS_MODULES[key] }))
});

module.exports = {
    DEFAULT_BUSINESS_TYPE,
    BUSINESS_MODULES,
    BUSINESS_TYPES,
    VALID_BUSINESS_TYPE_KEYS,
    VALID_MODULE_KEYS,
    isValidBusinessType,
    isValidModuleKey,
    normalizeBusinessType,
    getBusinessTypeConfig,
    getSupportedModulesForBusinessType,
    getDefaultModulesForBusinessType,
    validateBusinessTypeAndModules,
    resolveEffectiveModules,
    getBusinessCatalogMetadata
};
