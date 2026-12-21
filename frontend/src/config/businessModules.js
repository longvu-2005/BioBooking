export const DEFAULT_BUSINESS_TYPE = "spa_salon";

export const BUSINESS_MODULES = Object.freeze({
    service_booking: {
        key: "service_booking",
        label: "Dịch vụ & Lịch hẹn",
        description: "Quản lý dịch vụ, khung giờ hoạt động và đặt lịch theo slot.",
        implemented: true
    },
    menu_catalog: {
        key: "menu_catalog",
        label: "Thực đơn (Menu)",
        description: "Quản lý danh mục, món ăn/đồ uống, giá và trạng thái bán.",
        implemented: true
    },
    table_reservation: {
        key: "table_reservation",
        label: "Quản lý bàn & Đặt bàn",
        description: "Quản lý bàn, khu vực, sức chứa và tiếp nhận đặt bàn.",
        implemented: true
    }
});

export const BUSINESS_TYPES = Object.freeze({
    spa_salon: {
        key: "spa_salon",
        label: "Spa / Salon",
        description: "Quản lý dịch vụ và lịch hẹn theo khung giờ.",
        supportedModules: ["service_booking"],
        defaultModules: ["service_booking"]
    },
    restaurant: {
        key: "restaurant",
        label: "Nhà hàng / Quán ăn",
        description: "Quản lý thực đơn món ăn, bàn và đặt bàn.",
        supportedModules: ["menu_catalog", "table_reservation"],
        defaultModules: ["menu_catalog", "table_reservation"]
    },
    cafe: {
        key: "cafe",
        label: "Café / Trà sữa",
        description: "Quản lý thực đơn đồ uống và đặt chỗ.",
        supportedModules: ["menu_catalog", "table_reservation"],
        defaultModules: ["menu_catalog", "table_reservation"]
    },
    personal_brand: {
        key: "personal_brand",
        label: "Thương hiệu cá nhân",
        description: "Giới thiệu thương hiệu cá nhân, portfolio, liên kết và dịch vụ tư vấn.",
        supportedModules: ["service_booking"],
        defaultModules: ["service_booking"]
    }
});

export const BUSINESS_TYPE_OPTIONS = Object.values(BUSINESS_TYPES);

export const normalizeBusinessType = (businessType) => {
    if (typeof businessType !== "string") {
        return DEFAULT_BUSINESS_TYPE;
    }
    const normalized = businessType.trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(BUSINESS_TYPES, normalized)
        ? normalized
        : DEFAULT_BUSINESS_TYPE;
};

export const getBusinessTypeConfig = (businessType) =>
    BUSINESS_TYPES[normalizeBusinessType(businessType)];

export const resolveProfileModules = (profile) => {
    const businessType = normalizeBusinessType(profile?.businessType);
    const config = BUSINESS_TYPES[businessType];
    if (Array.isArray(profile?.enabledModules)) {
        return profile.enabledModules.filter((key) => config.supportedModules.includes(key));
    }
    return [...config.defaultModules];
};

export const getModuleNavDefinitions = (profile) => {
    const enabled = resolveProfileModules(profile);
    const items = [
        { key: "overview", to: "/dashboard", label: "Tổng quan", iconKey: "grid", end: true },
        { key: "profile", to: "/dashboard/profile", label: "Quản lý cửa hàng", iconKey: "shop" },
        { key: "gallery", to: "/dashboard/gallery", label: "Thư viện ảnh", iconKey: "image" }
    ];

    if (enabled.includes("service_booking")) {
        items.push(
            { key: "services", to: "/dashboard/services", label: "Dịch vụ", iconKey: "scissors" },
            { key: "bookings", to: "/dashboard/bookings", label: "Lịch hẹn", iconKey: "calendar" },
            { key: "availability", to: "/dashboard/availability", label: "Khung giờ hoạt động", iconKey: "clock" }
        );
    }

    if (enabled.includes("menu_catalog")) {
        items.push({
            key: "menu",
            to: "/dashboard/menu",
            label: "Thực đơn",
            iconKey: "book"
        });
    }

    if (enabled.includes("table_reservation")) {
        items.push(
            {
                key: "tables",
                to: "/dashboard/tables",
                label: "Quản lý bàn",
                iconKey: "layers"
            },
            {
                key: "restaurant-settings",
                to: "/dashboard/restaurant/settings",
                label: "Cài đặt nhà hàng",
                iconKey: "sliders"
            },
            {
                key: "reservations",
                to: "/dashboard/reservations",
                label: "Đặt bàn",
                iconKey: "calendar"
            }
        );
    }

    items.push(
        { key: "website", to: "/dashboard/website", label: "Website Builder", iconKey: "layout" },
        { key: "settings", to: "/dashboard/settings", label: "Cài đặt", iconKey: "settings" }
    );

    return items;
};
