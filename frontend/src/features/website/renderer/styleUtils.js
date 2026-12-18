import {
    GRADIENT_PRESETS,
    SAFE_LAYOUT_PROPERTY_KEYS,
    SAFE_STYLE_PROPERTY_KEYS,
    SHADOW_PRESETS,
    validateStylePropertyValue
} from "../design/stylePropertyRegistry.js";

const SAFE_STYLE_SET = new Set(SAFE_STYLE_PROPERTY_KEYS);
const SAFE_LAYOUT_SET = new Set(SAFE_LAYOUT_PROPERTY_KEYS);

const NUMERIC_PIXEL_KEYS = new Set([
    "fontSize",
    "letterSpacing",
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
    "borderRadius",
    "gap"
]);

export const mergeResponsiveStyles = (baseStyles = {}, responsive = {}, device = "desktop") => {
    const merged = { ...(baseStyles || {}) };
    if ((device === "tablet" || device === "mobile") && responsive?.[device]?.styles) {
        Object.assign(merged, responsive[device].styles);
    }

    const safeCss = {};
    for (const [key, rawValue] of Object.entries(merged)) {
        if (!SAFE_STYLE_SET.has(key)) continue;

        const check = validateStylePropertyValue(key, rawValue);
        if (!check.valid) continue;

        const val = check.normalized;

        if (key === "boxShadow") {
            safeCss.boxShadow = SHADOW_PRESETS[val] || "none";
            continue;
        }
        if (key === "backgroundGradient") {
            if (val !== "none" && GRADIENT_PRESETS[val]) {
                safeCss.backgroundImage = GRADIENT_PRESETS[val];
            }
            continue;
        }
        if (key === "fontFamily") {
            safeCss.fontFamily = val === "inherit" ? "inherit" : `"${val}", sans-serif`;
            continue;
        }
        if (typeof val === "number") {
            safeCss[key] = NUMERIC_PIXEL_KEYS.has(key) ? `${val}px` : val;
        } else {
            safeCss[key] = val;
        }
    }

    if (safeCss.borderWidth && !safeCss.borderStyle) {
        safeCss.borderStyle = "solid";
    }

    return safeCss;
};

export const mergeResponsiveLayout = (baseLayout = {}, responsive = {}, device = "desktop") => {
    const merged = { ...(baseLayout || {}) };
    if ((device === "tablet" || device === "mobile") && responsive?.[device]?.layout) {
        Object.assign(merged, responsive[device].layout);
    }

    const layoutCss = {};
    const display = SAFE_LAYOUT_SET.has("display") ? merged.display : undefined;

    if (display === "grid") {
        layoutCss.display = "grid";
        const colsCheck = validateStylePropertyValue("columns", merged.columns);
        if (colsCheck.valid) {
            const mobileOverrideCols =
                device === "mobile"
                    ? validateStylePropertyValue("columns", responsive?.mobile?.layout?.columns)
                    : null;
            const effectiveCols =
                device === "mobile"
                    ? mobileOverrideCols?.valid
                        ? mobileOverrideCols.normalized
                        : 1
                    : colsCheck.normalized;
            layoutCss.gridTemplateColumns = `repeat(${effectiveCols}, minmax(0, 1fr))`;
        }
        const rowsCheck = validateStylePropertyValue("gridRows", merged.gridRows);
        if (rowsCheck.valid) {
            layoutCss.gridTemplateRows = `repeat(${rowsCheck.normalized}, minmax(0, 1fr))`;
        }
    } else if (display === "flex" || display === undefined) {
        layoutCss.display = "flex";
        const mobileOverrideDir =
            device === "mobile"
                ? validateStylePropertyValue("direction", responsive?.mobile?.layout?.direction)
                : null;
        layoutCss.flexDirection =
            device === "mobile"
                ? mobileOverrideDir?.valid
                    ? mobileOverrideDir.normalized
                    : "column"
                : merged.direction === "row"
                  ? "row"
                  : "column";
        const wrapCheck = validateStylePropertyValue("flexWrap", merged.flexWrap);
        if (wrapCheck.valid) {
            layoutCss.flexWrap = wrapCheck.normalized;
        }
    } else if (display === "block") {
        layoutCss.display = "block";
    }

    const gapCheck = validateStylePropertyValue("gap", merged.gap);
    if (gapCheck.valid) {
        layoutCss.gap = `${gapCheck.normalized}px`;
    }
    const rowGapCheck = validateStylePropertyValue("rowGap", merged.rowGap);
    if (rowGapCheck.valid) {
        layoutCss.rowGap = `${rowGapCheck.normalized}px`;
    }
    const colGapCheck = validateStylePropertyValue("columnGap", merged.columnGap);
    if (colGapCheck.valid) {
        layoutCss.columnGap = `${colGapCheck.normalized}px`;
    }

    const alignCheck = validateStylePropertyValue("align", merged.align);
    if (alignCheck.valid) {
        layoutCss.alignItems = alignCheck.normalized;
    }

    const justifyCheck = validateStylePropertyValue("justify", merged.justify);
    if (justifyCheck.valid) {
        layoutCss.justifyContent = justifyCheck.normalized;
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

export const resolveGridAndGapStyles = (
    node,
    props = {},
    device = "desktop",
    { defaultColumns = null, defaultGap = null } = {}
) => {
    const baseLayout = node?.layout && typeof node.layout === "object" ? node.layout : {};
    const respLayout =
        (device === "tablet" || device === "mobile") &&
        node?.responsive?.[device]?.layout &&
        typeof node.responsive[device].layout === "object"
            ? node.responsive[device].layout
            : {};

    // 1. Resolve columns: responsive[device].layout -> baseLayout -> props -> defaultColumns
    let resolvedColumns = null;
    const respCols = validateStylePropertyValue("columns", respLayout.columns);
    if (respCols.valid) {
        resolvedColumns = respCols.normalized;
    } else {
        const baseCols = validateStylePropertyValue("columns", baseLayout.columns);
        if (baseCols.valid) {
            resolvedColumns = device === "mobile" ? 1 : baseCols.normalized;
        } else {
            const propCols = validateStylePropertyValue("columns", props?.columns);
            if (propCols.valid) {
                resolvedColumns = device === "mobile" ? 1 : propCols.normalized;
            } else if (defaultColumns !== null) {
                resolvedColumns = device === "mobile" ? 1 : defaultColumns;
            }
        }
    }

    // 2. Resolve gap: responsive[device].layout -> baseLayout -> props -> defaultGap
    let resolvedGap = null;
    const respGap = validateStylePropertyValue("gap", respLayout.gap);
    if (respGap.valid) {
        resolvedGap = respGap.normalized;
    } else {
        const baseGap = validateStylePropertyValue("gap", baseLayout.gap);
        if (baseGap.valid) {
            resolvedGap = baseGap.normalized;
        } else {
            const propGap = validateStylePropertyValue("gap", props?.gap);
            if (propGap.valid) {
                resolvedGap = propGap.normalized;
            } else if (defaultGap !== null) {
                resolvedGap = defaultGap;
            }
        }
    }

    const style = {};
    if (resolvedColumns !== null) {
        style.display = "grid";
        style.gridTemplateColumns = `repeat(${resolvedColumns}, minmax(0, 1fr))`;
    }
    if (resolvedGap !== null) {
        style.gap = `${resolvedGap}px`;
    }

    return {
        columns: resolvedColumns,
        gap: resolvedGap,
        style
    };
};
