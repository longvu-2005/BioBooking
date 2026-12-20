export const SCHEMA_VERSION = 1;

export const BREAKPOINTS = ["desktop", "tablet", "mobile"];

export const SAFE_STYLE_PROPERTIES = new Set([
    "color",
    "backgroundColor",
    "textAlign",
    "fontSize",
    "fontWeight",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "marginTop",
    "marginBottom",
    "borderRadius",
    "maxWidth",
    "gap"
]);

export const SAFE_LAYOUT_PROPERTIES = new Set([
    "display",
    "direction",
    "align",
    "justify",
    "gap",
    "columns"
]);

export const COMPONENT_DEFINITIONS = Object.freeze({
    Heading: {
        type: "Heading",
        version: 1,
        label: "Tiêu đề",
        description: "Tiêu đề chính hoặc tiêu đề mục (H1–H4).",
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
        description: "Văn bản giới thiệu hoặc mô tả dịch vụ.",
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
        description: "Hiển thị ảnh thương hiệu, không gian hoặc sản phẩm.",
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
        description: "Nút kêu gọi hành động (CTA) dẫn tới đặt lịch hoặc liên kết.",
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
        description: "Lưới hình ảnh mẫu nail, spa, salon nổi bật.",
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
        description: "Khối chia cột linh hoạt chứa các component con.",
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
        description: "Khối lưới nhiều cột đều nhau cho nội dung lồng nhau.",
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
        description: "Đồng bộ tự động các dịch vụ đang hoạt động của tiệm.",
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
        description: "Khối đặt lịch hẹn trực tuyến kết nối với dịch vụ & giờ mở cửa.",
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
        description: "Bảng giá tham khảo hoặc combo khuyến mãi.",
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
        description: "Hiển thị địa chỉ và số điện thoại từ hồ sơ cửa hàng.",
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
        description: "Các nút liên hệ nhanh qua Zalo, Facebook và Hotline.",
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
        description: "Phần chân trang thương hiệu ở cuối trang web.",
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
        description: "Hiển thị thực đơn món ăn/đồ uống công khai cho Nhà hàng và Café.",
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
        description: "Biểu mẫu đặt bàn trực tuyến cho Nhà hàng và Café.",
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

export const getComponentDefinitionPure = (type) => COMPONENT_DEFINITIONS[type] || null;
