const crypto = require("crypto");
const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");
const { BUSINESS_TYPES, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("./profileService");
const { systemTemplateRegistry } = require("../website/templates/templateRegistry");
const { createAIProvider, AI_ERROR_CODES, createAiError } = require("../ai");
const {
    buildWebsiteGenerationPrompt,
    buildChatEditingPrompt
} = require("../ai/aiPromptBuilder");
const { validateGeneratedWebsiteOutput } = require("../ai/aiOutputValidator");
const { applyPatchOperations } = require("../ai/aiPatchApplier");
const {
    getOrCreateConversation,
    appendConversationTurn
} = require("../ai/aiConversationStore");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_PAGE_TYPES = Object.freeze(["bio", "landing"]);
const MAX_PROMPT_LENGTH = 2000;
const MAX_REPAIR_ATTEMPTS = 1;

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
};

const loadOwnerAiContext = async (pool, accountId, userRole, requestedProfileId = null) => {
    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId, {
        hasBusinessType: schema.hasBusinessType,
        includeDetails: true
    });

    const profile = {
        Id: context.profileId,
        ShopName: context.profile.shopName,
        Bio: context.profile.bio,
        BusinessType: context.profile.businessType
    };
    const rawBt = schema.hasBusinessType
        ? String(profile.BusinessType || "").trim().toLowerCase()
        : "spa_salon";

    if (!Object.prototype.hasOwnProperty.call(BUSINESS_TYPES, rawBt)) {
        throw createHttpError(400, `Loại hình kinh doanh '${rawBt}' không hợp lệ.`, "businessType");
    }

    const moduleRows = await fetchProfileModuleRows(pool, profile.Id, schema);
    const enabledModules = resolveEffectiveModules(rawBt, moduleRows);

    const siteRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profile.Id)
        .query(`
            SELECT Id, SiteName
            FROM dbo.WebsiteSites
            WHERE ProfileId = @ProfileId
        `);

    const site = siteRes.recordset.length > 0 ? siteRes.recordset[0] : null;

    return {
        profile,
        businessType: rawBt,
        enabledModules,
        site
    };
};

const generateWebsiteProposal = async (
    accountId,
    userRole,
    payload = {},
    deps = {},
    requestedProfileId = null
) => {
    const rawPageType = typeof payload.pageType === "string" ? payload.pageType.trim().toLowerCase() : "";
    if (!ALLOWED_PAGE_TYPES.includes(rawPageType)) {
        throw createHttpError(400, "pageType chỉ hỗ trợ 'bio' hoặc 'landing'.", "pageType");
    }

    const rawPrompt = typeof payload.prompt === "string" ? payload.prompt.trim() : "";
    if (!rawPrompt) {
        throw createHttpError(400, "Vui lòng nhập mô tả website mong muốn.", "prompt");
    }
    if (rawPrompt.length > MAX_PROMPT_LENGTH) {
        throw createHttpError(
            400,
            `Mô tả website không được vượt quá ${MAX_PROMPT_LENGTH} ký tự.`,
            "prompt"
        );
    }

    let template = null;
    if (payload.templateId !== undefined && payload.templateId !== null && String(payload.templateId).trim()) {
        const tplId = String(payload.templateId).trim();
        const found = systemTemplateRegistry.getById(tplId);
        if (!found || found.status !== "active") {
            throw createHttpError(404, "Không tìm thấy Template tham khảo.", "templateId");
        }
        if (!found.supportedPageTypes.includes(rawPageType)) {
            throw createHttpError(
                400,
                `Template '${found.name}' không hỗ trợ loại trang '${rawPageType}'.`,
                "templateId"
            );
        }
        template = found;
    }

    const designPreferences =
        payload.designPreferences !== undefined && payload.designPreferences !== null
            ? typeof payload.designPreferences === "string"
                ? payload.designPreferences.trim().slice(0, 500)
                : JSON.stringify(payload.designPreferences).slice(0, 500)
            : null;

    const pool = await getPool();
    const { profile, businessType, enabledModules, site } = await loadOwnerAiContext(
        pool,
        accountId,
        userRole,
        requestedProfileId ?? deps?.profileId ?? null
    );

    const { systemInstruction, userPrompt } = buildWebsiteGenerationPrompt({
        businessType,
        enabledModules,
        profileName: profile.ShopName || "",
        profileBio: profile.Bio || "",
        pageType: rawPageType,
        prompt: rawPrompt,
        template,
        designPreferences
    });

    const provider = deps.aiProvider || createAIProvider();

    let aiResult = await provider.generateJson({
        systemInstruction,
        prompt: userPrompt
    });

    let validation = await validateGeneratedWebsiteOutput({
        rawOutput: aiResult?.json,
        expectedPageType: rawPageType,
        businessType,
        enabledModules,
        pool,
        siteId: site?.Id || null,
        profileId: profile.Id
    });

    let repairAttempt = 0;
    while (!validation.valid && repairAttempt < MAX_REPAIR_ATTEMPTS) {
        repairAttempt += 1;
        const repairPrompt = [
            userPrompt,
            "<validation_errors>",
            validation.errors.slice(0, 10).join("\n"),
            "</validation_errors>",
            "Hãy sửa lại JSON Website Document để khắc phục toàn bộ lỗi trên và tuân thủ nghiêm ngặt schema + allowedComponents."
        ].join("\n");

        aiResult = await provider.generateJson({
            systemInstruction,
            prompt: repairPrompt
        });

        validation = await validateGeneratedWebsiteOutput({
            rawOutput: aiResult?.json,
            expectedPageType: rawPageType,
            businessType,
            enabledModules,
            pool,
            siteId: site?.Id || null,
            profileId: profile.Id
        });
    }

    if (!validation.valid) {
        throw createAiError(
            AI_ERROR_CODES.AI_INVALID_RESPONSE,
            422,
            `AI chưa tạo được Website Document hợp lệ: ${validation.errors[0] || "Dữ liệu không đạt chuẩn."}`
        );
    }

    return {
        generationId: crypto.randomUUID(),
        pageType: rawPageType,
        businessType,
        enabledModules,
        document: validation.document,
        summary: validation.summary,
        warnings: validation.warnings
    };
};

const chatEditWebsiteProposal = async (
    accountId,
    userRole,
    payload = {},
    deps = {},
    requestedProfileId = null
) => {
    const rawPageId = typeof payload.pageId === "string" ? payload.pageId.trim() : "";
    if (!UUID_REGEX.test(rawPageId)) {
        throw createHttpError(400, "pageId không hợp lệ.", "pageId");
    }

    const rawMessage = typeof payload.message === "string" ? payload.message.trim() : "";
    if (!rawMessage) {
        throw createHttpError(400, "Vui lòng nhập yêu cầu chỉnh sửa website.", "message");
    }
    if (rawMessage.length > MAX_PROMPT_LENGTH) {
        throw createHttpError(
            400,
            `Nội dung tin nhắn không được vượt quá ${MAX_PROMPT_LENGTH} ký tự.`,
            "message"
        );
    }

    const pool = await getPool();
    const { profile, businessType, enabledModules, site } = await loadOwnerAiContext(
        pool,
        accountId,
        userRole,
        requestedProfileId ?? deps?.profileId ?? null
    );

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const pageRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, rawPageId)
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT Id, SiteId, PageType, Name, DraftJson, DraftVersion, IsPublished
            FROM dbo.WebsitePages
            WHERE Id = @Id AND SiteId = @SiteId
        `);

    if (pageRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website hoặc bạn không có quyền truy cập.");
    }

    const pageRow = pageRes.recordset[0];
    const baseDraftVersion = Number(pageRow.DraftVersion);

    if (
        payload.expectedDraftVersion !== undefined &&
        payload.expectedDraftVersion !== null &&
        Number(payload.expectedDraftVersion) !== baseDraftVersion
    ) {
        throw createHttpError(
            409,
            "Phiên bản Draft hiện tại đã thay đổi. Vui lòng tải lại trang trước khi chỉnh sửa bằng AI.",
            "expectedDraftVersion",
            "DRAFT_VERSION_CONFLICT"
        );
    }

    let baseDocument = null;
    try {
        baseDocument =
            typeof pageRow.DraftJson === "string"
                ? JSON.parse(pageRow.DraftJson)
                : pageRow.DraftJson;
    } catch {
        baseDocument = null;
    }

    if (!baseDocument || typeof baseDocument !== "object" || !Array.isArray(baseDocument.sections)) {
        throw createHttpError(400, "Trang chưa có Draft Document hợp lệ để chỉnh sửa.");
    }

    const convRes = getOrCreateConversation({
        conversationId: payload.conversationId,
        accountId,
        profileId: profile.Id,
        pageId: pageRow.Id
    });
    if (convRes.error) {
        throw createHttpError(convRes.error.statusCode, convRes.error.message, "conversationId");
    }
    const session = convRes.session;

    const { systemInstruction, userPrompt } = buildChatEditingPrompt({
        businessType,
        enabledModules,
        pageType: pageRow.PageType,
        draftDocument: baseDocument,
        message: rawMessage,
        conversationHistory: session.messages
    });

    const provider = deps.aiProvider || createAIProvider();

    const applyAndValidate = async (rawAiJson) => {
        if (!rawAiJson || typeof rawAiJson !== "object" || !Array.isArray(rawAiJson.operations)) {
            return {
                valid: false,
                errors: ["Phản hồi AI thiếu mảng operations hợp lệ."]
            };
        }
        const patchResult = applyPatchOperations(baseDocument, rawAiJson.operations);
        if (!patchResult.ok) {
            return { valid: false, errors: patchResult.errors };
        }

        const docCheck = await validateGeneratedWebsiteOutput({
            rawOutput: {
                document: patchResult.document,
                summary: rawAiJson.assistantMessage,
                warnings: [
                    ...(Array.isArray(rawAiJson.warnings) ? rawAiJson.warnings : []),
                    ...patchResult.warnings
                ]
            },
            expectedPageType: pageRow.PageType,
            businessType,
            enabledModules,
            pool,
            siteId: site.Id,
            profileId: profile.Id
        });

        if (!docCheck.valid) {
            return { valid: false, errors: docCheck.errors };
        }

        const assistantMessage =
            typeof rawAiJson.assistantMessage === "string" && rawAiJson.assistantMessage.trim()
                ? rawAiJson.assistantMessage.trim().slice(0, 1000)
                : "Đã tạo đề xuất chỉnh sửa theo yêu cầu của bạn.";

        return {
            valid: true,
            assistantMessage,
            operations: rawAiJson.operations,
            warnings: docCheck.warnings,
            previewDocument: docCheck.document
        };
    };

    let aiResult = await provider.generateJson({
        systemInstruction,
        prompt: userPrompt
    });
    let evaluated = await applyAndValidate(aiResult?.json);

    let repairAttempt = 0;
    while (!evaluated.valid && repairAttempt < MAX_REPAIR_ATTEMPTS) {
        repairAttempt += 1;
        const repairPrompt = [
            userPrompt,
            "<validation_errors>",
            evaluated.errors.slice(0, 10).join("\n"),
            "</validation_errors>",
            "Hãy sửa lại danh sách operations để khắc phục toàn bộ lỗi trên."
        ].join("\n");

        aiResult = await provider.generateJson({
            systemInstruction,
            prompt: repairPrompt
        });
        evaluated = await applyAndValidate(aiResult?.json);
    }

    if (!evaluated.valid) {
        throw createAiError(
            AI_ERROR_CODES.AI_INVALID_RESPONSE,
            422,
            `AI chưa tạo được đề xuất chỉnh sửa hợp lệ: ${evaluated.errors[0] || "Dữ liệu không đạt chuẩn."}`
        );
    }

    appendConversationTurn(session.id, rawMessage, evaluated.assistantMessage);

    return {
        conversationId: session.id,
        assistantMessage: evaluated.assistantMessage,
        proposal: {
            proposalId: crypto.randomUUID(),
            operations: evaluated.operations,
            warnings: evaluated.warnings,
            previewDocument: evaluated.previewDocument,
            baseDraftVersion
        }
    };
};

module.exports = {
    generateWebsiteProposal,
    chatEditWebsiteProposal
};
