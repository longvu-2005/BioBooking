const { sql } = require("../../config/database");
const { extractReferencedAssetIds } = require("./assetReferenceScanner");

function createAssetRefError(message) {
    const error = new Error(message);
    error.statusCode = 400;
    error.isOperational = true;
    error.field = "assetIds";
    error.appCode = "INVALID_ASSET_REFERENCE";
    return error;
}

/**
 * Verify that every assetId referenced anywhere inside a Website Document
 * belongs to the target SiteId and is active (IsDeleted = 0).
 *
 * Uses parameterized SQL inputs only and never reveals cross-site ownership details.
 *
 * @param {object} poolOrTx - mssql ConnectionPool or Transaction
 * @param {string} siteId
 * @param {object|string} documentOrJson
 * @returns {Promise<{ valid: true, assetIds: string[] }>}
 */
async function validateDocumentAssetOwnership(poolOrTx, siteId, documentOrJson) {
    const referencedSet = extractReferencedAssetIds(documentOrJson);
    const assetIds = Array.from(referencedSet);

    if (assetIds.length === 0) {
        return { valid: true, assetIds: [] };
    }

    const request = poolOrTx.request().input("SiteId", sql.UniqueIdentifier, siteId);
    const paramNames = [];

    assetIds.forEach((id, index) => {
        const paramName = `AssetId${index}`;
        paramNames.push(`@${paramName}`);
        request.input(paramName, sql.UniqueIdentifier, id);
    });

    const query = `
        SELECT Id
        FROM dbo.WebsiteAssets
        WHERE SiteId = @SiteId
          AND IsDeleted = 0
          AND Id IN (${paramNames.join(", ")})
    `;

    const result = await request.query(query);
    const foundSet = new Set(
        (result.recordset || []).map((row) => String(row.Id || "").toLowerCase())
    );

    const hasInvalidRef = assetIds.some((id) => !foundSet.has(id.toLowerCase()));
    if (hasInvalidRef) {
        throw createAssetRefError(
            "Tài liệu chứa hình ảnh không tồn tại, đã bị xóa hoặc không thuộc Website này."
        );
    }

    return { valid: true, assetIds };
}

module.exports = {
    validateDocumentAssetOwnership
};
