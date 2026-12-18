const {
    SCHEMA_VERSION,
    RESPONSIVE_OVERRIDE_BREAKPOINTS,
    SAFE_STYLE_PROPERTIES,
    SAFE_LAYOUT_PROPERTIES,
    SECTION_RESPONSIVE_PROPERTIES,
    COMPONENT_REGISTRY
} = require("./componentRegistry");

const MAX_DOCUMENT_BYTES = 512 * 1024;
const MAX_NESTING_DEPTH = 6;
const MAX_TOTAL_COMPONENTS = 200;
const MAX_SECTIONS = 30;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const DANGEROUS_TEXT_REGEX = /<\s*\/?\s*(script|iframe|object|embed|style|svg|img|link|meta)\b|javascript:|on[a-z]+\s*=/i;
const DANGEROUS_CSS_VALUE_REGEX = /[<>{};]|expression\s*\(|javascript:|url\s*\(/i;

const isPlainObject = (val) => Boolean(val) && typeof val === "object" && !Array.isArray(val);

const isSafeString = (val, maxLength) =>
    typeof val === "string" &&
    val.length <= maxLength &&
    !DANGEROUS_TEXT_REGEX.test(val);

const isSafeUrl = (val, maxLength = 500) => {
    if (typeof val !== "string" || val.length > maxLength) return false;
    const trimmed = val.trim();
    if (!trimmed) return true;
    if (DANGEROUS_TEXT_REGEX.test(trimmed)) return false;
    return (
        trimmed.startsWith("https://") ||
        trimmed.startsWith("http://") ||
        trimmed.startsWith("tel:") ||
        trimmed.startsWith("/public/")
    );
};

const validateStyleObject = (styles, allowedKeys, pathLabel, errors) => {
    if (styles === undefined) return;
    if (!isPlainObject(styles)) {
        errors.push(`${pathLabel} must be an object.`);
        return;
    }
    for (const [key, value] of Object.entries(styles)) {
        if (!allowedKeys.has(key)) {
            errors.push(`${pathLabel}.${key} is not an allowed style property.`);
            continue;
        }
        if (typeof value === "number") {
            if (!Number.isFinite(value) || value < 0 || value > 2000) {
                errors.push(`${pathLabel}.${key} numeric value out of safe range.`);
            }
        } else if (typeof value === "string") {
            if (value.length > 64 || DANGEROUS_CSS_VALUE_REGEX.test(value)) {
                errors.push(`${pathLabel}.${key} contains unsafe or invalid CSS value.`);
            }
        } else {
            errors.push(`${pathLabel}.${key} must be a string or number.`);
        }
    }
};

const validateLayoutObject = (layout, pathLabel, errors) => {
    if (layout === undefined) return;
    if (!isPlainObject(layout)) {
        errors.push(`${pathLabel} must be an object.`);
        return;
    }
    for (const [key, value] of Object.entries(layout)) {
        if (!SAFE_LAYOUT_PROPERTIES.has(key)) {
            errors.push(`${pathLabel}.${key} is not an allowed layout property.`);
            continue;
        }
        if (key === "display" && !["flex", "grid", "block"].includes(value)) {
            errors.push(`${pathLabel}.display must be flex, grid, or block.`);
        } else if (key === "direction" && !["row", "column"].includes(value)) {
            errors.push(`${pathLabel}.direction must be row or column.`);
        } else if ((key === "gap" || key === "columns") && (!Number.isFinite(value) || value < 0 || value > 128)) {
            errors.push(`${pathLabel}.${key} must be a valid number.`);
        } else if ((key === "align" || key === "justify") && (typeof value !== "string" || value.length > 32 || DANGEROUS_CSS_VALUE_REGEX.test(value))) {
            errors.push(`${pathLabel}.${key} is invalid.`);
        }
    }
};

const validateVisibility = (visibility, pathLabel, errors) => {
    if (visibility === undefined) return;
    if (!isPlainObject(visibility)) {
        errors.push(`${pathLabel} must be an object.`);
        return;
    }
    for (const [key, val] of Object.entries(visibility)) {
        if (!["desktop", "tablet", "mobile"].includes(key) || typeof val !== "boolean") {
            errors.push(`${pathLabel}.${key} must be a boolean for desktop/tablet/mobile.`);
        }
    }
};

const validateResponsiveOverrides = (responsive, allowedRespProps, pathLabel, errors) => {
    if (responsive === undefined) return;
    if (!isPlainObject(responsive)) {
        errors.push(`${pathLabel} must be an object.`);
        return;
    }
    const allowedSet = new Set(allowedRespProps);
    for (const [bp, override] of Object.entries(responsive)) {
        if (!RESPONSIVE_OVERRIDE_BREAKPOINTS.includes(bp)) {
            errors.push(`${pathLabel}.${bp} is not a valid responsive breakpoint (use tablet or mobile).`);
            continue;
        }
        if (!isPlainObject(override)) {
            errors.push(`${pathLabel}.${bp} must be an object.`);
            continue;
        }
        for (const [groupKey, groupVal] of Object.entries(override)) {
            if (!["styles", "layout"].includes(groupKey)) {
                errors.push(`${pathLabel}.${bp}.${groupKey} is not allowed in responsive overrides.`);
                continue;
            }
            if (!isPlainObject(groupVal)) {
                errors.push(`${pathLabel}.${bp}.${groupKey} must be an object.`);
                continue;
            }
            for (const propKey of Object.keys(groupVal)) {
                if (!allowedSet.has(propKey)) {
                    errors.push(`${pathLabel}.${bp}.${groupKey}.${propKey} is not a supported responsive property.`);
                }
            }
            if (groupKey === "styles") {
                validateStyleObject(groupVal, SAFE_STYLE_PROPERTIES, `${pathLabel}.${bp}.styles`, errors);
            } else {
                validateLayoutObject(groupVal, `${pathLabel}.${bp}.layout`, errors);
            }
        }
    }
};

const validateComponentProps = (props, def, pathLabel, errors) => {
    if (props === undefined) return;
    if (!isPlainObject(props)) {
        errors.push(`${pathLabel}.props must be an object.`);
        return;
    }
    if ("storageKey" in props) {
        errors.push(`${pathLabel}.props.storageKey is forbidden; reference assets by assetId only.`);
    }
    for (const [key, value] of Object.entries(props)) {
        const rule = def.allowedProps[key];
        if (!rule) {
            errors.push(`${pathLabel}.props.${key} is not allowed for component ${def.type}.`);
            continue;
        }
        if (value === null && rule.nullable) continue;
        if (value === undefined && !rule.required) continue;

        if (rule.type === "string") {
            if (!isSafeString(value, rule.maxLength || 500)) {
                errors.push(`${pathLabel}.props.${key} must be a safe string (max ${rule.maxLength || 500}).`);
            }
        } else if (rule.type === "boolean") {
            if (typeof value !== "boolean") {
                errors.push(`${pathLabel}.props.${key} must be a boolean.`);
            }
        } else if (rule.type === "number") {
            if (typeof value !== "number" || !Number.isFinite(value) || (rule.min !== undefined && value < rule.min) || (rule.max !== undefined && value > rule.max)) {
                errors.push(`${pathLabel}.props.${key} must be a number in valid range.`);
            }
        } else if (rule.type === "enum") {
            if (!rule.values.includes(value)) {
                errors.push(`${pathLabel}.props.${key} must be one of: ${rule.values.join(", ")}.`);
            }
        } else if (rule.type === "uuid") {
            if (typeof value !== "string" || !UUID_REGEX.test(value)) {
                errors.push(`${pathLabel}.props.${key} must be a valid UUID assetId.`);
            }
        } else if (rule.type === "uuidArray") {
            if (!Array.isArray(value) || value.length > (rule.maxItems || 24) || !value.every((id) => typeof id === "string" && UUID_REGEX.test(id))) {
                errors.push(`${pathLabel}.props.${key} must be an array of valid UUID assetIds.`);
            }
        } else if (rule.type === "safeUrlOrEmpty") {
            if (!isSafeUrl(value, rule.maxLength || 500)) {
                errors.push(`${pathLabel}.props.${key} must be a safe URL.`);
            }
        } else if (rule.type === "pricingItems") {
            if (!Array.isArray(value) || value.length > (rule.maxItems || 30)) {
                errors.push(`${pathLabel}.props.${key} must be an array (max ${rule.maxItems || 30}).`);
            } else {
                value.forEach((item, idx) => {
                    if (!isPlainObject(item) || !isSafeString(item.name, 150) || !isSafeString(String(item.price ?? ""), 50)) {
                        errors.push(`${pathLabel}.props.items[${idx}] must have safe name and price.`);
                    }
                });
            }
        }
    }

    for (const [key, rule] of Object.entries(def.allowedProps)) {
        if (rule.required && (props[key] === undefined || props[key] === null || props[key] === "")) {
            errors.push(`${pathLabel}.props.${key} is required for component ${def.type}.`);
        }
    }
};

const validateWebsiteDocument = (doc, expectedPageType = null) => {
    const errors = [];

    if (!isPlainObject(doc)) {
        return { valid: false, statusCode: 400, errors: ["Document must be a JSON object."] };
    }

    const rawSerialized = JSON.stringify(doc);
    const byteLength = Buffer.byteLength(rawSerialized, "utf8");
    if (byteLength > MAX_DOCUMENT_BYTES) {
        return {
            valid: false,
            statusCode: 413,
            errors: [`Document payload exceeds maximum size of ${MAX_DOCUMENT_BYTES} bytes.`]
        };
    }

    if (doc.schemaVersion !== SCHEMA_VERSION) {
        errors.push(`schemaVersion must be ${SCHEMA_VERSION}.`);
    }

    if (!isPlainObject(doc.pageMeta)) {
        errors.push("pageMeta is required.");
    } else {
        if (!["bio", "landing"].includes(doc.pageMeta.pageType)) {
            errors.push("pageMeta.pageType must be 'bio' or 'landing'.");
        } else if (expectedPageType && doc.pageMeta.pageType !== expectedPageType) {
            errors.push(`pageMeta.pageType must match page type '${expectedPageType}'.`);
        }
        if (!isSafeString(doc.pageMeta.title, 200)) {
            errors.push("pageMeta.title must be a safe string (max 200).");
        }
        if (doc.pageMeta.description !== undefined && !isSafeString(doc.pageMeta.description, 500)) {
            errors.push("pageMeta.description must be a safe string (max 500).");
        }
    }

    if (doc.theme !== undefined && !isPlainObject(doc.theme)) {
        errors.push("theme must be an object.");
    }
    if (doc.globalStyles !== undefined) {
        validateStyleObject(doc.globalStyles, SAFE_STYLE_PROPERTIES, "globalStyles", errors);
    }

    if (!Array.isArray(doc.sections)) {
        errors.push("sections must be an array.");
        return { valid: false, statusCode: 400, errors };
    }

    if (doc.sections.length > MAX_SECTIONS) {
        errors.push(`sections cannot exceed ${MAX_SECTIONS}.`);
    }

    const seenIds = new Set();
    let totalComponents = 0;

    const walkComponent = (node, parentType, depth, pathLabel) => {
        totalComponents += 1;
        if (totalComponents > MAX_TOTAL_COMPONENTS) {
            errors.push(`Total components cannot exceed ${MAX_TOTAL_COMPONENTS}.`);
            return;
        }
        if (depth > MAX_NESTING_DEPTH) {
            errors.push(`${pathLabel} exceeds maximum nesting depth of ${MAX_NESTING_DEPTH}.`);
            return;
        }
        if (!isPlainObject(node)) {
            errors.push(`${pathLabel} must be an object.`);
            return;
        }
        if (typeof node.id !== "string" || !ID_REGEX.test(node.id)) {
            errors.push(`${pathLabel}.id is invalid.`);
        } else if (seenIds.has(node.id)) {
            errors.push(`Duplicate component/section id: ${node.id}.`);
        } else {
            seenIds.add(node.id);
        }

        const def = COMPONENT_REGISTRY[node.type];
        if (!def) {
            errors.push(`${pathLabel}.type '${node.type}' is not in COMPONENT_REGISTRY.`);
            return;
        }

        if (!def.allowedParents.includes(parentType)) {
            errors.push(`${pathLabel} (${node.type}) is not allowed inside parent '${parentType}'.`);
        }

        validateComponentProps(node.props, def, pathLabel, errors);
        validateLayoutObject(node.layout, `${pathLabel}.layout`, errors);
        validateStyleObject(node.styles, SAFE_STYLE_PROPERTIES, `${pathLabel}.styles`, errors);
        validateVisibility(node.visibility, `${pathLabel}.visibility`, errors);
        validateResponsiveOverrides(node.responsive, def.responsiveProperties, `${pathLabel}.responsive`, errors);

        if (node.children !== undefined) {
            if (!Array.isArray(node.children)) {
                errors.push(`${pathLabel}.children must be an array.`);
            } else if (!def.allowChildren && node.children.length > 0) {
                errors.push(`${pathLabel} (${node.type}) does not allow children.`);
            } else if (def.allowChildren) {
                node.children.forEach((child, idx) => {
                    walkComponent(child, node.type, depth + 1, `${pathLabel}.children[${idx}]`);
                });
            }
        }
    };

    doc.sections.forEach((section, sIdx) => {
        const sPath = `sections[${sIdx}]`;
        if (!isPlainObject(section)) {
            errors.push(`${sPath} must be an object.`);
            return;
        }
        if (typeof section.id !== "string" || !ID_REGEX.test(section.id)) {
            errors.push(`${sPath}.id is invalid.`);
        } else if (seenIds.has(section.id)) {
            errors.push(`Duplicate component/section id: ${section.id}.`);
        } else {
            seenIds.add(section.id);
        }

        validateLayoutObject(section.layout, `${sPath}.layout`, errors);
        validateStyleObject(section.styles, SAFE_STYLE_PROPERTIES, `${sPath}.styles`, errors);
        validateVisibility(section.visibility, `${sPath}.visibility`, errors);
        validateResponsiveOverrides(section.responsive, SECTION_RESPONSIVE_PROPERTIES, `${sPath}.responsive`, errors);

        if (!Array.isArray(section.children)) {
            errors.push(`${sPath}.children must be an array.`);
        } else {
            section.children.forEach((child, cIdx) => {
                walkComponent(child, "section", 1, `${sPath}.children[${cIdx}]`);
            });
        }
    });

    return {
        valid: errors.length === 0,
        statusCode: errors.length === 0 ? 200 : 400,
        errors,
        serialized: rawSerialized
    };
};

const createDefaultDocument = (pageType, title) => ({
    schemaVersion: SCHEMA_VERSION,
    pageMeta: {
        pageType,
        title: String(title || (pageType === "bio" ? "Trang đặt lịch" : "Landing Page")).slice(0, 200),
        description: ""
    },
    theme: {
        palette: "purple",
        primaryColor: "#7c3aed"
    },
    globalStyles: {},
    sections:
        pageType === "bio"
            ? [
                  {
                      id: "sec_bio_hero",
                      layout: { display: "flex", direction: "column", gap: 12 },
                      styles: { paddingTop: 24, paddingBottom: 24 },
                      visibility: { desktop: true, tablet: true, mobile: true },
                      responsive: {},
                      children: [
                          {
                              id: "cmp_bio_heading",
                              type: "Heading",
                              props: { text: String(title || "Trang đặt lịch").slice(0, 200), level: "h1" },
                              layout: {},
                              styles: { textAlign: "center" },
                              visibility: { desktop: true, tablet: true, mobile: true },
                              responsive: {}
                          }
                      ]
                  },
                  {
                      id: "sec_bio_booking",
                      layout: { display: "flex", direction: "column", gap: 16 },
                      styles: { paddingTop: 16, paddingBottom: 24 },
                      visibility: { desktop: true, tablet: true, mobile: true },
                      responsive: {},
                      children: [
                          {
                              id: "cmp_bio_booking",
                              type: "Booking",
                              props: { title: "Đặt lịch ngay", showWeeklyHours: true },
                              layout: {},
                              styles: {},
                              visibility: { desktop: true, tablet: true, mobile: true },
                              responsive: {}
                          }
                      ]
                  }
              ]
            : [
                  {
                      id: "sec_landing_hero",
                      layout: { display: "flex", direction: "column", gap: 16 },
                      styles: { paddingTop: 32, paddingBottom: 32 },
                      visibility: { desktop: true, tablet: true, mobile: true },
                      responsive: {},
                      children: [
                          {
                              id: "cmp_landing_heading",
                              type: "Heading",
                              props: { text: String(title || "Landing Page").slice(0, 200), level: "h1" },
                              layout: {},
                              styles: { textAlign: "center" },
                              visibility: { desktop: true, tablet: true, mobile: true },
                              responsive: {}
                          }
                      ]
                  }
              ]
});

module.exports = {
    MAX_DOCUMENT_BYTES,
    MAX_NESTING_DEPTH,
    MAX_TOTAL_COMPONENTS,
    MAX_SECTIONS,
    validateWebsiteDocument,
    createDefaultDocument
};
