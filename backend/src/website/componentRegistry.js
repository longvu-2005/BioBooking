const SCHEMA_VERSION = 1;

const BREAKPOINTS = ["desktop", "tablet", "mobile"];
const RESPONSIVE_OVERRIDE_BREAKPOINTS = ["tablet", "mobile"];

const SAFE_STYLE_PROPERTIES = new Set([
    "fontFamily",
    "fontSize",
    "fontWeight",
    "lineHeight",
    "letterSpacing",
    "textAlign",
    "textDecoration",
    "color",
    "backgroundColor",
    "backgroundGradient",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "marginTop",
    "marginBottom",
    "width",
    "height",
    "minWidth",
    "maxWidth",
    "minHeight",
    "maxHeight",
    "borderWidth",
    "borderStyle",
    "borderColor",
    "borderRadius",
    "opacity",
    "boxShadow",
    "gap"
]);

const SAFE_LAYOUT_PROPERTIES = new Set([
    "display",
    "direction",
    "align",
    "justify",
    "flexWrap",
    "gap",
    "rowGap",
    "columnGap",
    "columns",
    "gridRows"
]);

const SECTION_RESPONSIVE_PROPERTIES = [
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "gap",
    "columns",
    "direction",
    "backgroundColor"
];

const COMPONENT_REGISTRY = Object.freeze({
    Heading: {
        type: "Heading",
        version: 1,
        label: "Tiêu đề",
        category: "static",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["fontSize", "textAlign", "marginTop", "marginBottom"],
        defaultProps: { text: "Tiêu đề mới", level: "h2" },
        allowedProps: {
            text: { type: "string", required: true, maxLength: 200 },
            level: { type: "enum", values: ["h1", "h2", "h3", "h4"], required: false }
        }
    },
    Text: {
        type: "Text",
        version: 1,
        label: "Đoạn văn bản",
        category: "static",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["fontSize", "textAlign", "marginTop", "marginBottom"],
        defaultProps: { text: "Nội dung giới thiệu" },
        allowedProps: {
            text: { type: "string", required: true, maxLength: 2000 }
        }
    },
    Image: {
        type: "Image",
        version: 1,
        label: "Hình ảnh",
        category: "static",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["borderRadius", "maxWidth"],
        defaultProps: { assetId: null, alt: "", objectFit: "cover" },
        allowedProps: {
            assetId: { type: "uuid", required: false, nullable: true },
            alt: { type: "string", required: false, maxLength: 200 },
            objectFit: { type: "enum", values: ["cover", "contain"], required: false }
        }
    },
    Button: {
        type: "Button",
        version: 1,
        label: "Nút hành động",
        category: "action",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["textAlign", "borderRadius"],
        defaultProps: { label: "Đặt lịch ngay", actionType: "scroll_to_booking", target: "" },
        allowedProps: {
            label: { type: "string", required: true, maxLength: 80 },
            actionType: {
                type: "enum",
                values: ["scroll_to_booking", "navigate_page", "external_url", "tel", "zalo"],
                required: true
            },
            target: { type: "safeUrlOrEmpty", required: false, maxLength: 500 }
        }
    },
    Gallery: {
        type: "Gallery",
        version: 1,
        label: "Thư viện ảnh",
        category: "static",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["grid"],
        responsiveProperties: ["columns", "gap"],
        defaultProps: { title: "Hình ảnh tiệm", assetIds: [], columns: 3 },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 },
            assetIds: { type: "uuidArray", required: false, maxItems: 24 },
            columns: { type: "number", required: false, min: 1, max: 4 }
        }
    },
    Columns: {
        type: "Columns",
        version: 1,
        label: "Cột (Flex/Grid)",
        category: "layout",
        allowChildren: true,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["columns", "direction", "gap"],
        defaultProps: { columns: 2, gap: 16 },
        allowedProps: {
            columns: { type: "number", required: false, min: 1, max: 4 },
            gap: { type: "number", required: false, min: 0, max: 64 }
        }
    },
    Grid: {
        type: "Grid",
        version: 1,
        label: "Lưới (CSS Grid)",
        category: "layout",
        allowChildren: true,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["grid"],
        responsiveProperties: ["columns", "gap"],
        defaultProps: { columns: 2, gap: 16 },
        allowedProps: {
            columns: { type: "number", required: false, min: 1, max: 4 },
            gap: { type: "number", required: false, min: 0, max: 64 }
        }
    },
    Services: {
        type: "Services",
        version: 1,
        label: "Danh sách dịch vụ",
        category: "dynamic",
        allowChildren: false,
        allowedParents: ["section"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["columns", "gap"],
        defaultProps: { title: "Dịch vụ nổi bật", showPrices: true, showDuration: true },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 },
            showPrices: { type: "boolean", required: false },
            showDuration: { type: "boolean", required: false }
        }
    },
    Booking: {
        type: "Booking",
        version: 1,
        label: "Đặt lịch trực tuyến",
        category: "dynamic",
        allowChildren: false,
        allowedParents: ["section"],
        supportedLayout: ["flex"],
        responsiveProperties: ["paddingTop", "paddingBottom"],
        defaultProps: { title: "Đặt lịch ngay", showWeeklyHours: true },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 },
            showWeeklyHours: { type: "boolean", required: false }
        }
    },
    Pricing: {
        type: "Pricing",
        version: 1,
        label: "Bảng giá",
        category: "static",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["columns", "gap"],
        defaultProps: { title: "Bảng giá tham khảo", items: [] },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 },
            items: { type: "pricingItems", required: false, maxItems: 30 }
        }
    },
    Contact: {
        type: "Contact",
        version: 1,
        label: "Liên hệ",
        category: "dynamic",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex"],
        responsiveProperties: ["textAlign"],
        defaultProps: { title: "Thông tin liên hệ", showAddress: true, showPhone: true },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 },
            showAddress: { type: "boolean", required: false },
            showPhone: { type: "boolean", required: false }
        }
    },
    SocialLinks: {
        type: "SocialLinks",
        version: 1,
        label: "Liên kết mạng xã hội",
        category: "dynamic",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex"],
        responsiveProperties: ["textAlign", "gap"],
        defaultProps: { showZalo: true, showFacebook: true, showPhone: true },
        allowedProps: {
            showZalo: { type: "boolean", required: false },
            showFacebook: { type: "boolean", required: false },
            showPhone: { type: "boolean", required: false }
        }
    },
    Footer: {
        type: "Footer",
        version: 1,
        label: "Chân trang",
        category: "static",
        allowChildren: false,
        allowedParents: ["section"],
        supportedLayout: ["flex"],
        responsiveProperties: ["textAlign", "paddingTop", "paddingBottom"],
        defaultProps: { text: "Powered by LongBio" },
        allowedProps: {
            text: { type: "string", required: false, maxLength: 200 }
        }
    },
    MenuCatalog: {
        type: "MenuCatalog",
        version: 1,
        label: "Thực đơn (F&B)",
        category: "dynamic",
        allowChildren: false,
        allowedParents: ["section", "Columns", "Grid"],
        supportedLayout: ["flex", "grid"],
        responsiveProperties: ["paddingTop", "paddingBottom"],
        applicableBusinessTypes: ["restaurant", "cafe"],
        defaultProps: { title: "Thực đơn của quán" },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 }
        }
    },
    TableReservation: {
        type: "TableReservation",
        version: 1,
        label: "Đặt bàn trực tuyến",
        category: "dynamic",
        allowChildren: false,
        allowedParents: ["section"],
        supportedLayout: ["flex"],
        responsiveProperties: ["paddingTop", "paddingBottom"],
        applicableBusinessTypes: ["restaurant", "cafe"],
        defaultProps: { title: "Đặt bàn trực tuyến" },
        allowedProps: {
            title: { type: "string", required: false, maxLength: 150 }
        }
    }
});

const TEXT_CAPABLE_TYPES = new Set([
    "Heading",
    "Text",
    "Button",
    "Pricing",
    "Services",
    "Booking",
    "Contact",
    "SocialLinks",
    "Footer"
]);

const BOX_CAPABLE_TYPES = new Set([
    "section",
    "Columns",
    "Grid",
    "Heading",
    "Text",
    "Image",
    "Button",
    "Gallery",
    "Services",
    "Booking",
    "Pricing",
    "Contact",
    "SocialLinks",
    "Footer"
]);

const GRADIENT_CAPABLE_TYPES = new Set(["section", "Columns", "Grid", "Button", "Booking"]);
const CONTAINER_TYPES = new Set(["section", "Columns", "Grid"]);
const GRID_GAP_CAPABLE_TYPES = new Set(["section", "Columns", "Grid", "Gallery", "Services", "Pricing"]);

const PROPERTY_APPLICABILITY_GROUPS = {
    fontFamily: TEXT_CAPABLE_TYPES,
    fontSize: TEXT_CAPABLE_TYPES,
    fontWeight: TEXT_CAPABLE_TYPES,
    lineHeight: TEXT_CAPABLE_TYPES,
    letterSpacing: TEXT_CAPABLE_TYPES,
    textAlign: TEXT_CAPABLE_TYPES,
    textDecoration: TEXT_CAPABLE_TYPES,
    color: TEXT_CAPABLE_TYPES,
    backgroundColor: BOX_CAPABLE_TYPES,
    backgroundGradient: GRADIENT_CAPABLE_TYPES,
    paddingTop: BOX_CAPABLE_TYPES,
    paddingRight: BOX_CAPABLE_TYPES,
    paddingBottom: BOX_CAPABLE_TYPES,
    paddingLeft: BOX_CAPABLE_TYPES,
    marginTop: BOX_CAPABLE_TYPES,
    marginBottom: BOX_CAPABLE_TYPES,
    width: BOX_CAPABLE_TYPES,
    height: BOX_CAPABLE_TYPES,
    minWidth: BOX_CAPABLE_TYPES,
    maxWidth: BOX_CAPABLE_TYPES,
    minHeight: BOX_CAPABLE_TYPES,
    maxHeight: BOX_CAPABLE_TYPES,
    borderWidth: BOX_CAPABLE_TYPES,
    borderStyle: BOX_CAPABLE_TYPES,
    borderColor: BOX_CAPABLE_TYPES,
    borderRadius: BOX_CAPABLE_TYPES,
    opacity: BOX_CAPABLE_TYPES,
    boxShadow: BOX_CAPABLE_TYPES,
    display: CONTAINER_TYPES,
    direction: CONTAINER_TYPES,
    align: CONTAINER_TYPES,
    justify: CONTAINER_TYPES,
    flexWrap: CONTAINER_TYPES,
    columns: GRID_GAP_CAPABLE_TYPES,
    gridRows: CONTAINER_TYPES,
    gap: GRID_GAP_CAPABLE_TYPES,
    rowGap: CONTAINER_TYPES,
    columnGap: CONTAINER_TYPES
};

const isPropertyApplicableToNode = (propKey, nodeType) => {
    const allowedSet = PROPERTY_APPLICABILITY_GROUPS[propKey];
    if (!allowedSet) return false;
    return allowedSet.has(nodeType);
};

module.exports = {
    SCHEMA_VERSION,
    BREAKPOINTS,
    RESPONSIVE_OVERRIDE_BREAKPOINTS,
    SAFE_STYLE_PROPERTIES,
    SAFE_LAYOUT_PROPERTIES,
    SECTION_RESPONSIVE_PROPERTIES,
    COMPONENT_REGISTRY,
    isPropertyApplicableToNode
};
