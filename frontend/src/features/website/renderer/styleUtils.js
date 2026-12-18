import { SAFE_LAYOUT_PROPERTIES, SAFE_STYLE_PROPERTIES } from "../registry/componentRegistry";

const NUMERIC_PIXEL_KEYS = new Set([
    "fontSize",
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

const DANGEROUS_CSS_VALUE_REGEX = /[<>{};]|expression\s*\(|javascript:|url\s*\(/i;

export const mergeResponsiveStyles = (baseStyles = {}, responsive = {}, device = "desktop") => {
    const merged = { ...(baseStyles || {}) };
    if ((device === "tablet" || device === "mobile") && responsive?.[device]?.styles) {
        Object.assign(merged, responsive[device].styles);
    }

    const safeCss = {};
    for (const [key, value] of Object.entries(merged)) {
        if (!SAFE_STYLE_PROPERTIES.has(key)) continue;
        if (typeof value === "number") {
            if (!Number.isFinite(value) || value < 0 || value > 2000) continue;
            safeCss[key] = NUMERIC_PIXEL_KEYS.has(key) ? `${value}px` : value;
        } else if (typeof value === "string") {
            if (value.length > 64 || DANGEROUS_CSS_VALUE_REGEX.test(value)) continue;
            safeCss[key] = value;
        }
    }
    return safeCss;
};

export const mergeResponsiveLayout = (baseLayout = {}, responsive = {}, device = "desktop") => {
    const merged = { ...(baseLayout || {}) };
    if ((device === "tablet" || device === "mobile") && responsive?.[device]?.layout) {
        Object.assign(merged, responsive[device].layout);
    }

    const layoutCss = {};
    const display = SAFE_LAYOUT_PROPERTIES.has("display") ? merged.display : undefined;

    if (display === "grid") {
        layoutCss.display = "grid";
        const cols = Number(merged.columns);
        if (Number.isFinite(cols) && cols >= 1 && cols <= 12) {
            const effectiveCols = device === "mobile" ? 1 : cols;
            layoutCss.gridTemplateColumns = `repeat(${effectiveCols}, minmax(0, 1fr))`;
        }
    } else if (display === "flex" || display === undefined) {
        layoutCss.display = "flex";
        layoutCss.flexDirection = merged.direction === "row" && device !== "mobile" ? "row" : "column";
    } else if (display === "block") {
        layoutCss.display = "block";
    }

    if (typeof merged.gap === "number" && Number.isFinite(merged.gap) && merged.gap >= 0 && merged.gap <= 128) {
        layoutCss.gap = `${merged.gap}px`;
    }
    if (typeof merged.align === "string" && merged.align.length <= 32 && !DANGEROUS_CSS_VALUE_REGEX.test(merged.align)) {
        layoutCss.alignItems = merged.align;
    }
    if (typeof merged.justify === "string" && merged.justify.length <= 32 && !DANGEROUS_CSS_VALUE_REGEX.test(merged.justify)) {
        layoutCss.justifyContent = merged.justify;
    }

    return layoutCss;
};

export const isNodeVisibleOnDevice = (visibility, device = "desktop") => {
    if (!visibility || typeof visibility !== "object") return true;
    if (typeof visibility[device] === "boolean") return visibility[device];
    return true;
};

export const formatCurrencyVnd = (amount) => {
    const num = Number(amount);
    if (!Number.isFinite(num)) return "0 đ";
    return `${new Intl.NumberFormat("vi-VN").format(num)} đ`;
};
