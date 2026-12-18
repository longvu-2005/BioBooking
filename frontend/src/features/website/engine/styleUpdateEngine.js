import {
    getStylePropertyDefinition,
    isPropertyApplicableToNode,
    validateStylePropertyValue
} from "../design/stylePropertyRegistry.js";
import { getComponentDefinitionPure } from "../registry/componentDefinitions.js";
import { findNodeLocation } from "./documentTreeEngine.js";

const VALID_BREAKPOINTS = ["desktop", "tablet", "mobile"];
const OVERRIDE_BREAKPOINTS = ["tablet", "mobile"];
const SECTION_RESPONSIVE_PROPERTIES = new Set([
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "gap",
    "columns",
    "direction",
    "backgroundColor"
]);

const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));

export const canUseResponsiveOverride = (nodeKind, nodeType, propKey) => {
    const propDef = getStylePropertyDefinition(propKey);
    if (!propDef || !propDef.responsiveSupported) return false;
    if (nodeKind === "section") {
        return SECTION_RESPONSIVE_PROPERTIES.has(propKey);
    }
    const compDef = getComponentDefinitionPure(nodeType);
    return Boolean(compDef && Array.isArray(compDef.responsiveProperties) && compDef.responsiveProperties.includes(propKey));
};

export const resolveInspectorPropertyState = (node, nodeKind, propKey, breakpoint = "desktop") => {
    const propDef = getStylePropertyDefinition(propKey);
    if (!propDef || !node) {
        return {
            value: undefined,
            hasExplicitValue: false,
            isInherited: false,
            isResponsiveEditable: false,
            defaultValue: undefined
        };
    }

    const nodeType = nodeKind === "section" ? "section" : node.type;
    const groupKey = propDef.targetGroup;
    const baseVal = node?.[groupKey]?.[propKey];
    const isOverrideBp = OVERRIDE_BREAKPOINTS.includes(breakpoint);
    const overrideVal = isOverrideBp ? node?.responsive?.[breakpoint]?.[groupKey]?.[propKey] : undefined;

    const hasExplicitValue = isOverrideBp ? overrideVal !== undefined : baseVal !== undefined;
    const isInherited = isOverrideBp && overrideVal === undefined && baseVal !== undefined;
    const value =
        overrideVal !== undefined
            ? overrideVal
            : baseVal !== undefined
              ? baseVal
              : propDef.defaultValue;
    const isResponsiveEditable = isOverrideBp
        ? canUseResponsiveOverride(nodeKind, nodeType, propKey)
        : true;

    return {
        value,
        hasExplicitValue,
        isInherited,
        isResponsiveEditable,
        defaultValue: propDef.defaultValue
    };
};

export const setNodeStyleProperty = (
    document,
    nodeId,
    propKey,
    value,
    breakpoint = "desktop"
) => {
    if (!VALID_BREAKPOINTS.includes(breakpoint)) {
        return { ok: false, reason: `Breakpoint '${breakpoint}' không hợp lệ.` };
    }

    const loc = findNodeLocation(document, nodeId);
    if (!loc) {
        return { ok: false, reason: "Không tìm thấy Section hoặc Component để cập nhật style." };
    }

    const nodeType = loc.kind === "section" ? "section" : loc.node.type;
    const propDef = getStylePropertyDefinition(propKey);
    if (!propDef) {
        return { ok: false, reason: `Thuộc tính '${propKey}' không nằm trong whitelist.` };
    }

    if (!isPropertyApplicableToNode(propKey, nodeType)) {
        return { ok: false, reason: `Thuộc tính '${propKey}' không áp dụng cho '${nodeType}'.` };
    }

    const valResult = validateStylePropertyValue(propKey, value);
    if (!valResult.valid) {
        return { ok: false, reason: valResult.reason };
    }

    if (OVERRIDE_BREAKPOINTS.includes(breakpoint) && !canUseResponsiveOverride(loc.kind, nodeType, propKey)) {
        return {
            ok: false,
            reason: `Thuộc tính '${propKey}' không hỗ trợ responsive override cho '${nodeType}'.`
        };
    }

    const groupKey = propDef.targetGroup; // "styles" | "layout"
    const normalized = valResult.normalized;

    const currentVal =
        breakpoint === "desktop"
            ? loc.node?.[groupKey]?.[propKey]
            : loc.node?.responsive?.[breakpoint]?.[groupKey]?.[propKey];

    if (currentVal === normalized) {
        return { ok: true, document, noOp: true };
    }

    const nextDoc = cloneJson(document);
    const nextLoc = findNodeLocation(nextDoc, nodeId);
    if (!nextLoc) {
        return { ok: false, reason: "Không tìm thấy node sau khi clone." };
    }

    if (breakpoint === "desktop") {
        if (!nextLoc.node[groupKey] || typeof nextLoc.node[groupKey] !== "object") {
            nextLoc.node[groupKey] = {};
        }
        nextLoc.node[groupKey][propKey] = normalized;
    } else {
        if (!nextLoc.node.responsive || typeof nextLoc.node.responsive !== "object") {
            nextLoc.node.responsive = {};
        }
        if (!nextLoc.node.responsive[breakpoint] || typeof nextLoc.node.responsive[breakpoint] !== "object") {
            nextLoc.node.responsive[breakpoint] = {};
        }
        if (
            !nextLoc.node.responsive[breakpoint][groupKey] ||
            typeof nextLoc.node.responsive[breakpoint][groupKey] !== "object"
        ) {
            nextLoc.node.responsive[breakpoint][groupKey] = {};
        }
        nextLoc.node.responsive[breakpoint][groupKey][propKey] = normalized;
    }

    return {
        ok: true,
        document: nextDoc
    };
};

export const removeNodeStyleProperty = (
    document,
    nodeId,
    propKey,
    breakpoint = "desktop"
) => {
    if (!VALID_BREAKPOINTS.includes(breakpoint)) {
        return { ok: false, reason: `Breakpoint '${breakpoint}' không hợp lệ.` };
    }

    const loc = findNodeLocation(document, nodeId);
    if (!loc) {
        return { ok: false, reason: "Không tìm thấy Section hoặc Component." };
    }

    const propDef = getStylePropertyDefinition(propKey);
    if (!propDef) {
        return { ok: false, reason: `Thuộc tính '${propKey}' không nằm trong whitelist.` };
    }

    const groupKey = propDef.targetGroup;
    const hasKey =
        breakpoint === "desktop"
            ? Boolean(loc.node?.[groupKey] && Object.prototype.hasOwnProperty.call(loc.node[groupKey], propKey))
            : Boolean(
                  loc.node?.responsive?.[breakpoint]?.[groupKey] &&
                      Object.prototype.hasOwnProperty.call(loc.node.responsive[breakpoint][groupKey], propKey)
              );

    if (!hasKey) {
        return { ok: true, document, noOp: true };
    }

    const nextDoc = cloneJson(document);
    const nextLoc = findNodeLocation(nextDoc, nodeId);
    if (breakpoint === "desktop") {
        delete nextLoc.node[groupKey][propKey];
    } else {
        delete nextLoc.node.responsive[breakpoint][groupKey][propKey];
    }

    return {
        ok: true,
        document: nextDoc
    };
};

export const resetNodeStyleProperty = (
    document,
    nodeId,
    propKey,
    breakpoint = "desktop"
) => {
    // Removing custom property restores renderer/component default cleanly without bloating JSON
    return removeNodeStyleProperty(document, nodeId, propKey, breakpoint);
};

export const resetNodeStyles = (
    document,
    nodeId,
    options = { includeLayout: false, breakpoint: "all" }
) => {
    const loc = findNodeLocation(document, nodeId);
    if (!loc) {
        return { ok: false, reason: "Không tìm thấy Section hoặc Component." };
    }

    const { includeLayout = false, breakpoint = "all" } = options || {};
    if (breakpoint !== "all" && !VALID_BREAKPOINTS.includes(breakpoint)) {
        return { ok: false, reason: `Breakpoint '${breakpoint}' không hợp lệ.` };
    }

    const node = loc.node;
    const hasDesktopStyles = Boolean(node.styles && Object.keys(node.styles).length > 0);
    const hasDesktopLayout = Boolean(includeLayout && node.layout && Object.keys(node.layout).length > 0);

    const checkBpHasData = (bp) => {
        const bpObj = node.responsive?.[bp];
        if (!bpObj) return false;
        const hasS = Boolean(bpObj.styles && Object.keys(bpObj.styles).length > 0);
        const hasL = Boolean(includeLayout && bpObj.layout && Object.keys(bpObj.layout).length > 0);
        return hasS || hasL;
    };

    const hasAnyTargetData =
        (breakpoint === "desktop" && (hasDesktopStyles || hasDesktopLayout)) ||
        (OVERRIDE_BREAKPOINTS.includes(breakpoint) && checkBpHasData(breakpoint)) ||
        (breakpoint === "all" &&
            (hasDesktopStyles || hasDesktopLayout || checkBpHasData("tablet") || checkBpHasData("mobile")));

    if (!hasAnyTargetData) {
        return { ok: true, document, noOp: true };
    }

    const nextDoc = cloneJson(document);
    const nextNode = findNodeLocation(nextDoc, nodeId).node;

    if (breakpoint === "desktop" || breakpoint === "all") {
        nextNode.styles = {};
        if (includeLayout) {
            nextNode.layout = {};
        }
    }

    for (const bp of OVERRIDE_BREAKPOINTS) {
        if ((breakpoint === bp || breakpoint === "all") && nextNode.responsive?.[bp]) {
            if (nextNode.responsive[bp].styles) {
                nextNode.responsive[bp].styles = {};
            }
            if (includeLayout && nextNode.responsive[bp].layout) {
                nextNode.responsive[bp].layout = {};
            }
        }
    }

    return {
        ok: true,
        document: nextDoc
    };
};

export const setNodeVisibility = (document, nodeId, breakpoint, visible) => {
    if (!VALID_BREAKPOINTS.includes(breakpoint)) {
        return { ok: false, reason: `Breakpoint '${breakpoint}' không hợp lệ.` };
    }

    if (typeof visible !== "boolean") {
        return { ok: false, reason: "Trạng thái hiển thị (visibility) phải là boolean." };
    }

    const loc = findNodeLocation(document, nodeId);
    if (!loc) {
        return { ok: false, reason: "Không tìm thấy Section hoặc Component để cập nhật hiển thị." };
    }

    const existingVis =
        loc.node?.visibility && typeof loc.node.visibility === "object" ? loc.node.visibility : {};
    const currentVisible =
        typeof existingVis[breakpoint] === "boolean" ? existingVis[breakpoint] : true;

    if (currentVisible === visible) {
        return { ok: true, document, noOp: true };
    }

    const nextDoc = cloneJson(document);
    const nextLoc = findNodeLocation(nextDoc, nodeId);
    if (!nextLoc) {
        return { ok: false, reason: "Không tìm thấy node sau khi clone." };
    }

    const nextVis =
        nextLoc.node.visibility && typeof nextLoc.node.visibility === "object"
            ? nextLoc.node.visibility
            : {};

    nextLoc.node.visibility = {
        desktop: typeof nextVis.desktop === "boolean" ? nextVis.desktop : true,
        tablet: typeof nextVis.tablet === "boolean" ? nextVis.tablet : true,
        mobile: typeof nextVis.mobile === "boolean" ? nextVis.mobile : true,
        [breakpoint]: visible
    };

    return {
        ok: true,
        document: nextDoc
    };
};

const shallowEqualRecord = (a = {}, b = {}) => {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((k) => Object.prototype.hasOwnProperty.call(b, k) && a[k] === b[k]);
};

export const countBreakpointOverrides = (node, breakpoint) => {
    if (!node || !OVERRIDE_BREAKPOINTS.includes(breakpoint)) return 0;
    const bpObj = node?.responsive?.[breakpoint];
    if (!bpObj || typeof bpObj !== "object") return 0;
    const stylesCount = bpObj.styles && typeof bpObj.styles === "object" ? Object.keys(bpObj.styles).length : 0;
    const layoutCount = bpObj.layout && typeof bpObj.layout === "object" ? Object.keys(bpObj.layout).length : 0;
    return stylesCount + layoutCount;
};

export const copyDesktopStylesToBreakpoint = (document, nodeId, breakpoint) => {
    if (!OVERRIDE_BREAKPOINTS.includes(breakpoint)) {
        return {
            ok: false,
            reason: "Chỉ hỗ trợ sao chép cấu hình Desktop sang 'tablet' hoặc 'mobile'."
        };
    }

    const loc = findNodeLocation(document, nodeId);
    if (!loc) {
        return { ok: false, reason: "Không tìm thấy Section hoặc Component để sao chép cấu hình." };
    }

    const node = loc.node;
    const nodeType = loc.kind === "section" ? "section" : node.type;

    const existingBpStyles =
        node?.responsive?.[breakpoint]?.styles && typeof node.responsive[breakpoint].styles === "object"
            ? node.responsive[breakpoint].styles
            : {};
    const existingBpLayout =
        node?.responsive?.[breakpoint]?.layout && typeof node.responsive[breakpoint].layout === "object"
            ? node.responsive[breakpoint].layout
            : {};

    // Preserve any existing responsive keys outside copy scope (where canUseResponsiveOverride is false)
    const nextBpStyles = {};
    for (const [k, v] of Object.entries(existingBpStyles)) {
        if (!canUseResponsiveOverride(loc.kind, nodeType, k)) {
            nextBpStyles[k] = v;
        }
    }
    for (const [k, v] of Object.entries(node.styles || {})) {
        if (
            isPropertyApplicableToNode(k, nodeType) &&
            canUseResponsiveOverride(loc.kind, nodeType, k)
        ) {
            const check = validateStylePropertyValue(k, v);
            if (check.valid) {
                nextBpStyles[k] = check.normalized;
            }
        }
    }

    const nextBpLayout = {};
    for (const [k, v] of Object.entries(existingBpLayout)) {
        if (!canUseResponsiveOverride(loc.kind, nodeType, k)) {
            nextBpLayout[k] = v;
        }
    }
    for (const [k, v] of Object.entries(node.layout || {})) {
        if (
            isPropertyApplicableToNode(k, nodeType) &&
            canUseResponsiveOverride(loc.kind, nodeType, k)
        ) {
            const check = validateStylePropertyValue(k, v);
            if (check.valid) {
                nextBpLayout[k] = check.normalized;
            }
        }
    }

    if (
        shallowEqualRecord(existingBpStyles, nextBpStyles) &&
        shallowEqualRecord(existingBpLayout, nextBpLayout)
    ) {
        return { ok: true, document, noOp: true };
    }

    const nextDoc = cloneJson(document);
    const nextLoc = findNodeLocation(nextDoc, nodeId);
    if (!nextLoc) {
        return { ok: false, reason: "Không tìm thấy node sau khi clone." };
    }

    if (!nextLoc.node.responsive || typeof nextLoc.node.responsive !== "object") {
        nextLoc.node.responsive = {};
    }
    if (!nextLoc.node.responsive[breakpoint] || typeof nextLoc.node.responsive[breakpoint] !== "object") {
        nextLoc.node.responsive[breakpoint] = {};
    }

    nextLoc.node.responsive[breakpoint].styles = nextBpStyles;
    nextLoc.node.responsive[breakpoint].layout = nextBpLayout;

    return {
        ok: true,
        document: nextDoc
    };
};
