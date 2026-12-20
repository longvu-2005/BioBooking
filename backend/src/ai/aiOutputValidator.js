const { sql } = require("../config/database");
const { validateWebsiteDocument } = require("../website/documentValidator");
const { SCHEMA_VERSION } = require("../website/componentRegistry");
const { validateDocumentAssetOwnership } = require("../website/assets/assetOwnershipValidator");
const { extractReferencedAssetIds } = require("../website/assets/assetReferenceScanner");
const { getAllowedComponentsForBusiness } = require("./aiPromptBuilder");
const { AI_ERROR_CODES, createAiError } = require("./aiErrors");

const collectComponentTypes = (doc) => {
    const types = new Set();
    const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (node.type) types.add(node.type);
        if (Array.isArray(node.children)) {
            for (const child of node.children) walk(child);
        }
    };
    if (Array.isArray(doc?.sections)) {
        for (const sec of doc.sections) walk(sec);
    }
    return Array.from(types);
};

const validateGeneratedWebsiteOutput = async ({
    rawOutput,
    expectedPageType,
    businessType,
    enabledModules = [],
    pool = null,
    siteId = null,
    profileId = null
}) => {
    const errors = [];

    if (!rawOutput || typeof rawOutput !== "object" || Array.isArray(rawOutput)) {
        return {
            valid: false,
            statusCode: 422,
            appCode: AI_ERROR_CODES.AI_INVALID_RESPONSE,
            errors: ["Phản hồi AI phải là JSON object chứa trường document."]
        };
    }

    const candidateDoc = rawOutput.document && typeof rawOutput.document === "object"
        ? rawOutput.document
        : rawOutput;

    if (!candidateDoc || typeof candidateDoc !== "object" || Array.isArray(candidateDoc)) {
        return {
            valid: false,
            statusCode: 422,
            appCode: AI_ERROR_CODES.AI_INVALID_RESPONSE,
            errors: ["AI output thiếu Website Document hợp lệ."]
        };
    }

    if (candidateDoc.schemaVersion !== SCHEMA_VERSION) {
        errors.push(`schemaVersion phải bằng ${SCHEMA_VERSION}.`);
    }

    if (candidateDoc.pageMeta?.pageType && candidateDoc.pageMeta.pageType !== expectedPageType) {
        errors.push(`pageMeta.pageType phải là '${expectedPageType}'.`);
    }

    const docValidation = validateWebsiteDocument(candidateDoc, expectedPageType);
    if (!docValidation.valid) {
        errors.push(...docValidation.errors);
    }

    // Enforce BusinessType + enabledModules strictly
    const allowedSet = new Set(getAllowedComponentsForBusiness(businessType, enabledModules));
    const usedTypes = collectComponentTypes(candidateDoc);
    for (const usedType of usedTypes) {
        if (!allowedSet.has(usedType)) {
            errors.push(
                `Component '${usedType}' không được phép cho loại hình '${businessType}' hoặc module tương ứng chưa được bật.`
            );
        }
    }

    // Verify F&B vs Spa BusinessType guard consistent with websiteService
    const hasFnbComponent = usedTypes.some((t) => t === "MenuCatalog" || t === "TableReservation");
    if (hasFnbComponent && !["restaurant", "cafe"].includes(businessType)) {
        errors.push("Component Thực đơn / Đặt bàn chỉ được sử dụng cho loại hình Nhà hàng hoặc Café.");
    }

    if (errors.length > 0) {
        return {
            valid: false,
            statusCode: 422,
            appCode: AI_ERROR_CODES.AI_INVALID_RESPONSE,
            errors
        };
    }

    // Verify AssetId ownership (never allow fabricated assetIds)
    const referencedAssetIds = extractReferencedAssetIds(candidateDoc);
    if (referencedAssetIds.size > 0) {
        if (!pool || !siteId) {
            return {
                valid: false,
                statusCode: 422,
                appCode: AI_ERROR_CODES.AI_INVALID_RESPONSE,
                errors: ["AI không được tạo AssetId khi cửa hàng chưa có Website Site hoặc Asset hợp lệ."]
            };
        }
        try {
            await validateDocumentAssetOwnership(pool, siteId, candidateDoc);
        } catch (assetErr) {
            return {
                valid: false,
                statusCode: 422,
                appCode: AI_ERROR_CODES.AI_INVALID_RESPONSE,
                errors: [assetErr?.message || "AssetId trong AI output không hợp lệ hoặc không thuộc cửa hàng."]
            };
        }
    }

    // Defense-in-depth check on profile BusinessType if pool/profileId provided
    if (hasFnbComponent && pool && profileId) {
        const res = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, profileId)
            .query("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id");
        const dbBt = String(res.recordset?.[0]?.BusinessType || "").toLowerCase();
        if (dbBt && !["restaurant", "cafe"].includes(dbBt)) {
            throw createAiError(
                AI_ERROR_CODES.AI_INVALID_RESPONSE,
                422,
                "Loại hình cửa hàng không khớp với component được tạo."
            );
        }
    }

    const summary =
        typeof rawOutput.summary === "string" && rawOutput.summary.trim()
            ? rawOutput.summary.trim().slice(0, 500)
            : "Đã tạo đề xuất Website Document từ mô tả của bạn.";

    const warnings = Array.isArray(rawOutput.warnings)
        ? rawOutput.warnings
              .filter((w) => typeof w === "string" && w.trim())
              .map((w) => w.trim().slice(0, 300))
              .slice(0, 10)
        : [];

    return {
        valid: true,
        document: candidateDoc,
        summary,
        warnings,
        serialized: docValidation.serialized
    };
};

module.exports = {
    validateGeneratedWebsiteOutput,
    collectComponentTypes
};
