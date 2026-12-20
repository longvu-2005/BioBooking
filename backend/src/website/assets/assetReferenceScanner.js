const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeUuid(value) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim().toLowerCase();
    return UUID_REGEX.test(trimmed) ? trimmed : null;
}

function collectFromNode(node, collectedSet) {
    if (!node || typeof node !== "object") return;

    const props = node.props;
    if (props && typeof props === "object") {
        const singleId = normalizeUuid(props.assetId);
        if (singleId) {
            collectedSet.add(singleId);
        }

        if (Array.isArray(props.assetIds)) {
            for (const item of props.assetIds) {
                const listId = normalizeUuid(item);
                if (listId) {
                    collectedSet.add(listId);
                }
            }
        }
    }

    if (Array.isArray(node.children)) {
        for (const child of node.children) {
            collectFromNode(child, collectedSet);
        }
    }

    if (Array.isArray(node.components)) {
        for (const child of node.components) {
            collectFromNode(child, collectedSet);
        }
    }
}

/**
 * Extract all normalized UUID assetIds referenced by a Website Document JSON.
 *
 * @param {object|string|null} documentOrJson
 * @returns {Set<string>}
 */
function extractReferencedAssetIds(documentOrJson) {
    const collected = new Set();
    if (!documentOrJson) return collected;

    let doc = documentOrJson;
    if (typeof documentOrJson === "string") {
        try {
            doc = JSON.parse(documentOrJson);
        } catch {
            return collected;
        }
    }

    if (!doc || typeof doc !== "object" || !Array.isArray(doc.sections)) {
        return collected;
    }

    for (const section of doc.sections) {
        collectFromNode(section, collected);
    }

    return collected;
}

/**
 * Check whether a target assetId is referenced by any document in an iterable.
 *
 * @param {string} targetAssetId
 * @param {Array<object|string|null>} documents
 * @returns {boolean}
 */
function isAssetReferencedInDocuments(targetAssetId, documents) {
    const normalizedTarget = normalizeUuid(targetAssetId);
    if (!normalizedTarget || !Array.isArray(documents)) return false;

    for (const doc of documents) {
        const refs = extractReferencedAssetIds(doc);
        if (refs.has(normalizedTarget)) {
            return true;
        }
    }

    return false;
}

module.exports = {
    extractReferencedAssetIds,
    isAssetReferencedInDocuments,
    normalizeUuid
};
