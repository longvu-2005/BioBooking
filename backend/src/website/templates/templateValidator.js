const { validateWebsiteDocument } = require("../documentValidator");

const TEMPLATE_CATEGORIES = Object.freeze([
    "personal",
    "beauty",
    "spa",
    "restaurant",
    "photography",
    "portfolio",
    "business"
]);

const SUPPORTED_PAGE_TYPES = Object.freeze(["bio", "landing"]);
const TEMPLATE_STATUSES = Object.freeze(["active", "inactive"]);
const TEMPLATE_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DANGEROUS_TEXT_REGEX = /<\s*\/?\s*(script|iframe|object|embed|style|svg|img|link|meta)\b|javascript:|on[a-z]+\s*=/i;

const isPlainObject = (val) => Boolean(val) && typeof val === "object" && !Array.isArray(val);

const isSafeText = (val, maxLength) =>
    typeof val === "string" && val.trim().length > 0 && val.length <= maxLength && !DANGEROUS_TEXT_REGEX.test(val);

const isSafeThumbnail = (val) => {
    if (val === null || val === undefined) return true;
    if (typeof val !== "string" || val.length > 500 || DANGEROUS_TEXT_REGEX.test(val)) return false;
    const trimmed = val.trim();
    if (!trimmed) return true;
    return trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("/");
};

const validateTemplateDefinition = (template) => {
    const errors = [];

    if (!isPlainObject(template)) {
        return { valid: false, errors: ["Template definition must be an object."] };
    }

    if (typeof template.id !== "string" || template.id.length > 80 || !TEMPLATE_ID_REGEX.test(template.id)) {
        errors.push("Template.id must be a lowercase kebab-case identifier (1..80 chars).");
    }

    if (!isSafeText(template.name, 150)) {
        errors.push("Template.name is required and must be a safe string (max 150 chars).");
    }

    if (typeof template.description !== "string" || template.description.length > 500 || DANGEROUS_TEXT_REGEX.test(template.description)) {
        errors.push("Template.description must be a safe string (max 500 chars).");
    }

    if (!TEMPLATE_CATEGORIES.includes(template.category)) {
        errors.push(`Template.category must be one of: ${TEMPLATE_CATEGORIES.join(", ")}.`);
    }

    if (!isSafeThumbnail(template.thumbnail)) {
        errors.push("Template.thumbnail must be null or a safe URL/path.");
    }

    if (!Array.isArray(template.supportedPageTypes) || template.supportedPageTypes.length === 0) {
        errors.push("Template.supportedPageTypes must be a non-empty array.");
    } else {
        const seenTypes = new Set();
        for (const pt of template.supportedPageTypes) {
            if (!SUPPORTED_PAGE_TYPES.includes(pt)) {
                errors.push(`Unsupported pageType '${pt}' in Template.supportedPageTypes.`);
            } else if (seenTypes.has(pt)) {
                errors.push(`Duplicate pageType '${pt}' in Template.supportedPageTypes.`);
            } else {
                seenTypes.add(pt);
            }
        }
    }

    if (typeof template.version !== "number" || !Number.isInteger(template.version) || template.version < 1) {
        errors.push("Template.version must be an integer >= 1.");
    }

    if (!TEMPLATE_STATUSES.includes(template.status)) {
        errors.push(`Template.status must be one of: ${TEMPLATE_STATUSES.join(", ")}.`);
    }

    if (!Array.isArray(template.tags) || template.tags.length > 10) {
        errors.push("Template.tags must be an array (max 10 tags).");
    } else {
        template.tags.forEach((tag, idx) => {
            if (!isSafeText(tag, 50)) {
                errors.push(`Template.tags[${idx}] must be a non-empty safe string (max 50 chars).`);
            }
        });
    }

    if (!isPlainObject(template.document)) {
        errors.push("Template.document must be a JSON object.");
    } else {
        const docCheck = validateWebsiteDocument(template.document);
        if (!docCheck.valid) {
            errors.push(...docCheck.errors);
        } else if (
            Array.isArray(template.supportedPageTypes) &&
            !template.supportedPageTypes.includes(template.document.pageMeta?.pageType)
        ) {
            errors.push("Template.document.pageMeta.pageType must be included in Template.supportedPageTypes.");
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
};

module.exports = {
    TEMPLATE_CATEGORIES,
    SUPPORTED_PAGE_TYPES,
    TEMPLATE_STATUSES,
    validateTemplateDefinition
};
