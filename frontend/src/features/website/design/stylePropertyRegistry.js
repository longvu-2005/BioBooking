export const DESIGN_CATEGORIES = Object.freeze([
    "typography",
    "colors",
    "background",
    "spacing",
    "dimensions",
    "border",
    "effects",
    "layout"
]);

export const SHADOW_PRESETS = Object.freeze({
    none: "none",
    sm: "0 1px 3px rgba(17, 24, 39, 0.08)",
    md: "0 8px 20px -6px rgba(17, 24, 39, 0.14)",
    lg: "0 18px 36px -12px rgba(17, 24, 39, 0.2)",
    "soft-purple": "0 12px 28px -8px rgba(124, 58, 237, 0.25)"
});

export const GRADIENT_PRESETS = Object.freeze({
    none: "none",
    "lavender-soft": "linear-gradient(135deg, #faf5ff 0%, #ede9fe 100%)",
    "purple-vibrant": "linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)",
    "rose-pastel": "linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)",
    "warm-cream": "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)"
});

export const FONT_FAMILY_OPTIONS = Object.freeze([
    "inherit",
    "Inter",
    "Be Vietnam Pro",
    "Playfair Display",
    "Roboto",
    "Montserrat"
]);

const TEXT_CAPABLE_TYPES = [
    "Heading",
    "Text",
    "Button",
    "Pricing",
    "Services",
    "Booking",
    "Contact",
    "SocialLinks",
    "Footer"
];

const BOX_CAPABLE_TYPES = [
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
];

const CONTAINER_TYPES = ["section", "Columns", "Grid"];

export const STYLE_PROPERTY_REGISTRY = Object.freeze({
    // ---------------- TYPOGRAPHY ----------------
    fontFamily: {
        key: "fontFamily",
        label: "Phông chữ",
        category: "typography",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "inherit",
        allowedValues: FONT_FAMILY_OPTIONS,
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: false
    },
    fontSize: {
        key: "fontSize",
        label: "Cỡ chữ",
        category: "typography",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 16,
        min: 10,
        max: 96,
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: true
    },
    fontWeight: {
        key: "fontWeight",
        label: "Độ đậm chữ",
        category: "typography",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "400",
        allowedValues: ["300", "400", "500", "600", "700", "800"],
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: false
    },
    lineHeight: {
        key: "lineHeight",
        label: "Chiều cao dòng",
        category: "typography",
        targetGroup: "styles",
        valueType: "number",
        unit: "",
        defaultValue: 1.5,
        min: 1,
        max: 3,
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: false
    },
    letterSpacing: {
        key: "letterSpacing",
        label: "Giãn cách chữ",
        category: "typography",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: -2,
        max: 20,
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: false
    },
    textAlign: {
        key: "textAlign",
        label: "Căn lề chữ",
        category: "typography",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "left",
        allowedValues: ["left", "center", "right", "justify"],
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: true
    },
    textDecoration: {
        key: "textDecoration",
        label: "Trang trí chữ",
        category: "typography",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "none",
        allowedValues: ["none", "underline", "line-through"],
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: false
    },

    // ---------------- COLORS & BACKGROUND ----------------
    color: {
        key: "color",
        label: "Màu chữ",
        category: "colors",
        targetGroup: "styles",
        valueType: "color",
        defaultValue: "#111827",
        applicableTypes: TEXT_CAPABLE_TYPES,
        responsiveSupported: false
    },
    backgroundColor: {
        key: "backgroundColor",
        label: "Màu nền",
        category: "background",
        targetGroup: "styles",
        valueType: "color",
        defaultValue: "transparent",
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    backgroundGradient: {
        key: "backgroundGradient",
        label: "Gradient nền",
        category: "background",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "none",
        allowedValues: Object.keys(GRADIENT_PRESETS),
        applicableTypes: ["section", "Columns", "Grid", "Button", "Booking"],
        responsiveSupported: false
    },

    // ---------------- SPACING ----------------
    paddingTop: {
        key: "paddingTop",
        label: "Đệm trên",
        category: "spacing",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 240,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    paddingRight: {
        key: "paddingRight",
        label: "Đệm phải",
        category: "spacing",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 240,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    paddingBottom: {
        key: "paddingBottom",
        label: "Đệm dưới",
        category: "spacing",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 240,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    paddingLeft: {
        key: "paddingLeft",
        label: "Đệm trái",
        category: "spacing",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 240,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    marginTop: {
        key: "marginTop",
        label: "Lề trên",
        category: "spacing",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 240,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    marginBottom: {
        key: "marginBottom",
        label: "Lề dưới",
        category: "spacing",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 240,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },

    // ---------------- DIMENSIONS ----------------
    width: {
        key: "width",
        label: "Chiều rộng",
        category: "dimensions",
        targetGroup: "styles",
        valueType: "dimension",
        unit: "px",
        defaultValue: "auto",
        allowedKeywords: ["auto", "100%"],
        min: 20,
        max: 2000,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    height: {
        key: "height",
        label: "Chiều cao",
        category: "dimensions",
        targetGroup: "styles",
        valueType: "dimension",
        unit: "px",
        defaultValue: "auto",
        allowedKeywords: ["auto", "100%"],
        min: 20,
        max: 2000,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    minWidth: {
        key: "minWidth",
        label: "Rộng tối thiểu",
        category: "dimensions",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 2000,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    maxWidth: {
        key: "maxWidth",
        label: "Rộng tối đa",
        category: "dimensions",
        targetGroup: "styles",
        valueType: "dimension",
        unit: "px",
        defaultValue: "none",
        allowedKeywords: ["100%", "none"],
        min: 80,
        max: 2000,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    minHeight: {
        key: "minHeight",
        label: "Cao tối thiểu",
        category: "dimensions",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 2000,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    maxHeight: {
        key: "maxHeight",
        label: "Cao tối đa",
        category: "dimensions",
        targetGroup: "styles",
        valueType: "dimension",
        unit: "px",
        defaultValue: "none",
        allowedKeywords: ["none"],
        min: 20,
        max: 2000,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },

    // ---------------- BORDER & EFFECTS ----------------
    borderWidth: {
        key: "borderWidth",
        label: "Độ dày viền",
        category: "border",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 0,
        min: 0,
        max: 20,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    borderStyle: {
        key: "borderStyle",
        label: "Kiểu viền",
        category: "border",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "solid",
        allowedValues: ["none", "solid", "dashed", "dotted"],
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    borderColor: {
        key: "borderColor",
        label: "Màu viền",
        category: "border",
        targetGroup: "styles",
        valueType: "color",
        defaultValue: "#e5e7eb",
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    borderRadius: {
        key: "borderRadius",
        label: "Bo góc",
        category: "border",
        targetGroup: "styles",
        valueType: "number",
        unit: "px",
        defaultValue: 8,
        min: 0,
        max: 200,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: true
    },
    opacity: {
        key: "opacity",
        label: "Độ mờ (Opacity)",
        category: "effects",
        targetGroup: "styles",
        valueType: "number",
        unit: "",
        defaultValue: 1,
        min: 0,
        max: 1,
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },
    boxShadow: {
        key: "boxShadow",
        label: "Đổ bóng",
        category: "effects",
        targetGroup: "styles",
        valueType: "enum",
        defaultValue: "none",
        allowedValues: Object.keys(SHADOW_PRESETS),
        applicableTypes: BOX_CAPABLE_TYPES,
        responsiveSupported: false
    },

    // ---------------- LAYOUT ----------------
    display: {
        key: "display",
        label: "Hiển thị (Display)",
        category: "layout",
        targetGroup: "layout",
        valueType: "enum",
        defaultValue: "flex",
        allowedValues: ["flex", "grid", "block"],
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    },
    direction: {
        key: "direction",
        label: "Hướng xếp",
        category: "layout",
        targetGroup: "layout",
        valueType: "enum",
        defaultValue: "column",
        allowedValues: ["row", "column"],
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: true
    },
    align: {
        key: "align",
        label: "Căn trục phụ (Align)",
        category: "layout",
        targetGroup: "layout",
        valueType: "enum",
        defaultValue: "stretch",
        allowedValues: ["stretch", "flex-start", "center", "flex-end", "baseline"],
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    },
    justify: {
        key: "justify",
        label: "Căn trục chính (Justify)",
        category: "layout",
        targetGroup: "layout",
        valueType: "enum",
        defaultValue: "flex-start",
        allowedValues: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"],
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    },
    flexWrap: {
        key: "flexWrap",
        label: "Xuống dòng (Wrap)",
        category: "layout",
        targetGroup: "layout",
        valueType: "enum",
        defaultValue: "nowrap",
        allowedValues: ["nowrap", "wrap"],
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    },
    columns: {
        key: "columns",
        label: "Số cột Grid",
        category: "layout",
        targetGroup: "layout",
        valueType: "number",
        unit: "",
        defaultValue: 2,
        min: 1,
        max: 12,
        applicableTypes: ["section", "Columns", "Grid", "Gallery", "Services", "Pricing"],
        responsiveSupported: true
    },
    gridRows: {
        key: "gridRows",
        label: "Số hàng Grid",
        category: "layout",
        targetGroup: "layout",
        valueType: "number",
        unit: "",
        defaultValue: 1,
        min: 1,
        max: 12,
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    },
    gap: {
        key: "gap",
        label: "Khoảng cách (Gap)",
        category: "layout",
        targetGroup: "layout",
        valueType: "number",
        unit: "px",
        defaultValue: 16,
        min: 0,
        max: 128,
        applicableTypes: ["section", "Columns", "Grid", "Gallery", "Services", "Pricing"],
        responsiveSupported: true
    },
    rowGap: {
        key: "rowGap",
        label: "Khoảng cách hàng",
        category: "layout",
        targetGroup: "layout",
        valueType: "number",
        unit: "px",
        defaultValue: 16,
        min: 0,
        max: 128,
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    },
    columnGap: {
        key: "columnGap",
        label: "Khoảng cách cột",
        category: "layout",
        targetGroup: "layout",
        valueType: "number",
        unit: "px",
        defaultValue: 16,
        min: 0,
        max: 128,
        applicableTypes: CONTAINER_TYPES,
        responsiveSupported: false
    }
});

const HEX_COLOR_REGEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COLOR_REGEX = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i;
const DANGEROUS_VALUE_REGEX = /[<>{};]|expression\s*\(|javascript:|url\s*\(|@import/i;

export const isSafeColorValue = (value) => {
    if (typeof value !== "string") return false;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 64 || DANGEROUS_VALUE_REGEX.test(trimmed)) return false;
    if (trimmed.toLowerCase() === "transparent") return true;
    return HEX_COLOR_REGEX.test(trimmed) || RGB_COLOR_REGEX.test(trimmed);
};

export const getStylePropertyDefinition = (propKey) => STYLE_PROPERTY_REGISTRY[propKey] || null;

export const isPropertyApplicableToNode = (propKey, nodeType) => {
    const def = getStylePropertyDefinition(propKey);
    if (!def) return false;
    return def.applicableTypes.includes("*") || def.applicableTypes.includes(nodeType);
};

export const getApplicablePropertiesForNode = (nodeType, category = null) =>
    Object.values(STYLE_PROPERTY_REGISTRY).filter(
        (prop) =>
            (prop.applicableTypes.includes("*") || prop.applicableTypes.includes(nodeType)) &&
            (!category || prop.category === category)
    );

export const validateStylePropertyValue = (propKey, value) => {
    const def = getStylePropertyDefinition(propKey);
    if (!def) {
        return { valid: false, reason: `Thuộc tính '${propKey}' không nằm trong whitelist.` };
    }

    if (typeof value === "string" && DANGEROUS_VALUE_REGEX.test(value)) {
        return { valid: false, reason: `Giá trị của '${propKey}' chứa ký tự hoặc biểu thức không an toàn.` };
    }

    switch (def.valueType) {
        case "color": {
            if (!isSafeColorValue(value)) {
                return { valid: false, reason: `'${propKey}' phải là mã màu HEX, RGB/RGBA hoặc transparent.` };
            }
            return { valid: true, normalized: value.trim() };
        }

        case "enum": {
            if (typeof value !== "string" || !def.allowedValues.includes(value)) {
                return {
                    valid: false,
                    reason: `'${propKey}' phải thuộc danh sách: ${def.allowedValues.join(", ")}.`
                };
            }
            return { valid: true, normalized: value };
        }

        case "number": {
            if (typeof value !== "number" || !Number.isFinite(value) || value < def.min || value > def.max) {
                return {
                    valid: false,
                    reason: `'${propKey}' phải là số hợp lệ trong khoảng ${def.min}..${def.max}.`
                };
            }
            return { valid: true, normalized: value };
        }

        case "dimension": {
            if (typeof value === "string") {
                if (!def.allowedKeywords?.includes(value)) {
                    return {
                        valid: false,
                        reason: `'${propKey}' chỉ hỗ trợ số (${def.min}..${def.max}) hoặc từ khóa: ${(def.allowedKeywords || []).join(", ")}.`
                    };
                }
                return { valid: true, normalized: value };
            }
            if (typeof value === "number" && Number.isFinite(value) && value >= def.min && value <= def.max) {
                return { valid: true, normalized: value };
            }
            return {
                valid: false,
                reason: `'${propKey}' có giá trị kích thước không hợp lệ.`
            };
        }

        default:
            return { valid: false, reason: `Kiểu giá trị của '${propKey}' chưa được hỗ trợ.` };
    }
};

export const SAFE_STYLE_PROPERTY_KEYS = Object.freeze(
    Object.values(STYLE_PROPERTY_REGISTRY)
        .filter((p) => p.targetGroup === "styles")
        .map((p) => p.key)
);

export const SAFE_LAYOUT_PROPERTY_KEYS = Object.freeze(
    Object.values(STYLE_PROPERTY_REGISTRY)
        .filter((p) => p.targetGroup === "layout")
        .map((p) => p.key)
);
