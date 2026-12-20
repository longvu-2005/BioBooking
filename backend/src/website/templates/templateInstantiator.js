const crypto = require("crypto");
const { validateWebsiteDocument } = require("../documentValidator");
const { SUPPORTED_PAGE_TYPES, validateTemplateDefinition } = require("./templateValidator");

const deepCloneJson = (value) => JSON.parse(JSON.stringify(value));

const generateUniqueNodeId = (prefix, existingIds) => {
    let candidate;
    do {
        candidate = `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    } while (existingIds.has(candidate));
    existingIds.add(candidate);
    return candidate;
};

const cloneComponentWithNewIds = (node, originalIds, generatedIds) => {
    const cloned = deepCloneJson(node);
    if (typeof node.id === "string") {
        originalIds.add(node.id);
    }
    cloned.id = generateUniqueNodeId("cmp", generatedIds);

    if (Array.isArray(node.children)) {
        cloned.children = node.children.map((child) =>
            cloneComponentWithNewIds(child, originalIds, generatedIds)
        );
    }
    return cloned;
};

const instantiateTemplateDocument = (template, options = {}) => {
    const templateCheck = validateTemplateDefinition(template);
    if (!templateCheck.valid) {
        return {
            ok: false,
            errors: templateCheck.errors
        };
    }

    const targetPageType = options.pageType || template.document.pageMeta.pageType;
    if (!SUPPORTED_PAGE_TYPES.includes(targetPageType)) {
        return {
            ok: false,
            errors: [`Invalid target pageType '${targetPageType}'.`]
        };
    }

    if (!template.supportedPageTypes.includes(targetPageType)) {
        return {
            ok: false,
            errors: [`Template '${template.id}' does not support pageType '${targetPageType}'.`]
        };
    }

    const clonedDoc = deepCloneJson(template.document);
    const originalIds = new Set();
    const generatedIds = new Set();

    clonedDoc.sections = (template.document.sections || []).map((section) => {
        if (typeof section.id === "string") {
            originalIds.add(section.id);
        }
        const clonedSection = deepCloneJson(section);
        clonedSection.id = generateUniqueNodeId("sec", generatedIds);
        clonedSection.children = (section.children || []).map((child) =>
            cloneComponentWithNewIds(child, originalIds, generatedIds)
        );
        return clonedSection;
    });

    // Guarantee zero collisions with original template IDs
    for (const id of generatedIds) {
        if (originalIds.has(id)) {
            return {
                ok: false,
                errors: [`Generated node id '${id}' collided with original template id.`]
            };
        }
    }

    clonedDoc.pageMeta = {
        ...clonedDoc.pageMeta,
        pageType: targetPageType,
        title:
            typeof options.title === "string" && options.title.trim()
                ? options.title.trim().slice(0, 200)
                : clonedDoc.pageMeta.title
    };

    const docValidation = validateWebsiteDocument(clonedDoc, targetPageType);
    if (!docValidation.valid) {
        return {
            ok: false,
            errors: docValidation.errors
        };
    }

    return {
        ok: true,
        document: clonedDoc
    };
};

module.exports = {
    deepCloneJson,
    instantiateTemplateDocument
};
