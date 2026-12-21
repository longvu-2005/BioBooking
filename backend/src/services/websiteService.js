const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");
const { validateWebsiteDocument, createDefaultDocument } = require("../website/documentValidator");
const { TEMPLATE_CATEGORIES } = require("../website/templates/templateValidator");
const { instantiateTemplateDocument } = require("../website/templates/templateInstantiator");
const { systemTemplateRegistry } = require("../website/templates/templateRegistry");
const { validateDocumentAssetOwnership } = require("../website/assets/assetOwnershipValidator");
const { buildAssetsMapForSite } = require("./websiteAssetService");
const { normalizeBusinessType } = require("../config/businessModules");
const { getMultiBusinessSchemaCapabilities } = require("./profileService");

const FNB_ONLY_COMPONENT_TYPES = new Set(["MenuCatalog", "TableReservation"]);

const collectDocumentComponentTypes = (doc) => {
    const types = new Set();
    const visit = (node) => {
        if (!node || typeof node !== "object") return;
        if (node.type) types.add(node.type);
        if (Array.isArray(node.children)) {
            for (const child of node.children) visit(child);
        }
    };
    if (Array.isArray(doc?.sections)) {
        for (const sec of doc.sections) visit(sec);
    }
    return types;
};

const assertDocumentBusinessTypeAllowed = async (runner, profileId, doc) => {
    const types = collectDocumentComponentTypes(doc);
    const usesFnbComponent = Array.from(types).some((t) => FNB_ONLY_COMPONENT_TYPES.has(t));
    if (!usesFnbComponent) {
        return;
    }

    const schema = await getMultiBusinessSchemaCapabilities(runner);
    let businessType = "spa_salon";
    if (schema.hasBusinessType) {
        const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
        const res = await req
            .input("Id", sql.UniqueIdentifier, profileId)
            .query("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id");
        businessType = normalizeBusinessType(res.recordset[0]?.BusinessType);
    }

    if (!["restaurant", "cafe"].includes(businessType)) {
        throw createHttpError(
            400,
            "Component Thực đơn / Đặt bàn chỉ được sử dụng cho loại hình Nhà hàng hoặc Café.",
            "draftJson"
        );
    }
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
};

const safeJsonParse = (raw, fallback = null) => {
    if (!raw || typeof raw !== "string") return fallback;
    try {
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
};

const formatTimeOnly = (value) => {
    if (!value) return "09:00";
    if (value instanceof Date) return value.toISOString().slice(11, 16);
    return String(value).slice(0, 5);
};

const getOwnerProfile = async (pool, accountId, userRole, requestedProfileId = null) => {
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId, {
        includeDetails: true
    });
    return {
        Id: context.profileId,
        Slug: context.profile.slug,
        ShopName: context.profile.shopName,
        Bio: context.profile.bio,
        AvatarUrl: context.profile.avatarUrl,
        Address: context.profile.address,
        Phone: context.profile.phone,
        ZaloUrl: context.profile.zaloUrl,
        FacebookUrl: context.profile.facebookUrl,
        ThemeColor: context.profile.themeColor,
        IsPro: context.profile.isPro
    };
};

const getSiteByProfileId = async (pool, profileId) => {
    const res = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT Id, ProfileId, SiteName, GlobalThemeJson, Status, CreatedAt, UpdatedAt
            FROM dbo.WebsiteSites
            WHERE ProfileId = @ProfileId
        `);

    return res.recordset.length > 0 ? res.recordset[0] : null;
};

const formatSite = (row) => ({
    id: row.Id,
    profileId: row.ProfileId,
    siteName: row.SiteName,
    globalTheme: safeJsonParse(row.GlobalThemeJson, {}),
    status: row.Status,
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt
});

const formatPageSummary = (row) => ({
    id: row.Id,
    siteId: row.SiteId,
    pageType: row.PageType,
    name: row.Name,
    slug: row.Slug,
    seoDescription: row.SeoDescription ?? null,
    isHome: Boolean(row.IsHome),
    draftVersion: Number(row.DraftVersion),
    publishedVersion: row.PublishedVersion !== null && row.PublishedVersion !== undefined ? Number(row.PublishedVersion) : null,
    isPublished: Boolean(row.IsPublished),
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt,
    publishedAt: row.PublishedAt ?? null
});

const formatPageDetail = (row) => ({
    ...formatPageSummary(row),
    draftJson: safeJsonParse(row.DraftJson, null),
    publishedJson: safeJsonParse(row.PublishedJson, null)
});

const getMySite = async (accountId, userRole, requestedProfileId = null) => {
    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    return formatSite(site);
};

const createMySite = async (accountId, userRole, payload = {}, requestedProfileId = null) => {
    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);

    const existing = await getSiteByProfileId(pool, profile.Id);
    if (existing) {
        throw createHttpError(409, "Cửa hàng đã có Website Site.");
    }

    const siteName =
        typeof payload.siteName === "string" && payload.siteName.trim()
            ? payload.siteName.trim().slice(0, 200)
            : profile.ShopName;

    const themeObj =
        payload.globalTheme && typeof payload.globalTheme === "object" && !Array.isArray(payload.globalTheme)
            ? payload.globalTheme
            : { palette: profile.ThemeColor || "pink" };

    const globalThemeJson = JSON.stringify(themeObj);
    if (Buffer.byteLength(globalThemeJson, "utf8") > 32 * 1024) {
        throw createHttpError(400, "Cấu hình giao diện chung vượt quá kích thước cho phép.", "globalTheme");
    }

    try {
        const insertRes = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .input("SiteName", sql.NVarChar(200), siteName)
            .input("GlobalThemeJson", sql.NVarChar(sql.MAX), globalThemeJson)
            .query(`
                INSERT INTO dbo.WebsiteSites (ProfileId, SiteName, GlobalThemeJson, Status)
                OUTPUT
                    INSERTED.Id, INSERTED.ProfileId, INSERTED.SiteName,
                    INSERTED.GlobalThemeJson, INSERTED.Status, INSERTED.CreatedAt, INSERTED.UpdatedAt
                VALUES (@ProfileId, @SiteName, @GlobalThemeJson, 'draft')
            `);

        return formatSite(insertRes.recordset[0]);
    } catch (error) {
        if (error.number === 2627 || error.number === 2601) {
            throw createHttpError(409, "Cửa hàng đã có Website Site.");
        }
        throw error;
    }
};

const listMyPages = async (accountId, userRole, requestedProfileId = null) => {
    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const res = await pool
        .request()
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT
                Id, SiteId, PageType, Name, Slug, SeoDescription, IsHome,
                DraftVersion, PublishedVersion, IsPublished,
                CreatedAt, UpdatedAt, PublishedAt
            FROM dbo.WebsitePages
            WHERE SiteId = @SiteId
            ORDER BY IsHome DESC, CreatedAt ASC
        `);

    return res.recordset.map(formatPageSummary);
};

const validateAndNormalizePageInput = (payload = {}) => {
    const { pageType, name, slug, seoDescription, isHome = false } = payload;

    if (!["bio", "landing"].includes(pageType)) {
        throw createHttpError(400, "Loại trang phải là 'bio' hoặc 'landing'.", "pageType");
    }

    const trimmedName = typeof name === "string" ? name.trim() : "";
    if (!trimmedName || trimmedName.length > 200) {
        throw createHttpError(400, "Tên trang phải từ 1 đến 200 ký tự.", "name");
    }

    const normalizedSlug = typeof slug === "string" ? slug.trim().toLowerCase() : "";
    if (!normalizedSlug || normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
        throw createHttpError(400, "Slug trang chỉ gồm chữ thường, số và dấu gạch ngang.", "slug");
    }

    const isHomeFlag = Boolean(isHome);
    if (isHomeFlag && pageType !== "bio") {
        throw createHttpError(400, "Chỉ trang loại 'bio' mới được đặt làm trang chủ (Home Page).", "isHome");
    }

    const trimmedSeo =
        typeof seoDescription === "string" && seoDescription.trim()
            ? seoDescription.trim().slice(0, 500)
            : null;

    return {
        pageType,
        trimmedName,
        normalizedSlug,
        isHomeFlag,
        trimmedSeo
    };
};

const insertWebsitePage = async (pool, siteId, { pageType, trimmedName, normalizedSlug, isHomeFlag, trimmedSeo, serializedDraft }) => {
    try {
        const insertRes = await pool
            .request()
            .input("SiteId", sql.UniqueIdentifier, siteId)
            .input("PageType", sql.VarChar(20), pageType)
            .input("Name", sql.NVarChar(200), trimmedName)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("SeoDescription", sql.NVarChar(500), trimmedSeo)
            .input("IsHome", sql.Bit, isHomeFlag ? 1 : 0)
            .input("DraftJson", sql.NVarChar(sql.MAX), serializedDraft)
            .query(`
                INSERT INTO dbo.WebsitePages (
                    SiteId, PageType, Name, Slug, SeoDescription, IsHome,
                    DraftJson, PublishedJson, DraftVersion, PublishedVersion, IsPublished
                )
                OUTPUT
                    INSERTED.Id, INSERTED.SiteId, INSERTED.PageType, INSERTED.Name,
                    INSERTED.Slug, INSERTED.SeoDescription, INSERTED.IsHome,
                    INSERTED.DraftJson, INSERTED.PublishedJson, INSERTED.DraftVersion,
                    INSERTED.PublishedVersion, INSERTED.IsPublished,
                    INSERTED.CreatedAt, INSERTED.UpdatedAt, INSERTED.PublishedAt
                VALUES (
                    @SiteId, @PageType, @Name, @Slug, @SeoDescription, @IsHome,
                    @DraftJson, NULL, 1, NULL, 0
                )
            `);

        return formatPageDetail(insertRes.recordset[0]);
    } catch (error) {
        if (error.number === 2627 || error.number === 2601) {
            throw createHttpError(409, "Slug đã tồn tại hoặc Site đã có Bio/Home Page.", "slug");
        }
        throw error;
    }
};

const createPage = async (accountId, userRole, payload = {}, requestedProfileId = null) => {
    const normalized = validateAndNormalizePageInput(payload);
    const { draftJson } = payload;

    const documentToValidate =
        draftJson !== undefined ? draftJson : createDefaultDocument(normalized.pageType, normalized.trimmedName);
    const validation = validateWebsiteDocument(documentToValidate, normalized.pageType);
    if (!validation.valid) {
        throw createHttpError(validation.statusCode, validation.errors[0], "draftJson");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    await assertDocumentBusinessTypeAllowed(pool, profile.Id, documentToValidate);
    await validateDocumentAssetOwnership(pool, site.Id, documentToValidate);

    return insertWebsitePage(pool, site.Id, {
        ...normalized,
        serializedDraft: validation.serialized
    });
};

const formatTemplateCatalogItem = (tpl) => ({
    id: tpl.id,
    name: tpl.name,
    description: tpl.description,
    category: tpl.category,
    thumbnail: tpl.thumbnail ?? null,
    supportedPageTypes: tpl.supportedPageTypes,
    version: tpl.version,
    tags: tpl.tags
});

const listTemplates = (query = {}) => {
    const { pageType, category, search } = query;

    if (pageType !== undefined && pageType !== "" && !["bio", "landing"].includes(pageType)) {
        throw createHttpError(400, "pageType phải là 'bio' hoặc 'landing'.", "pageType");
    }

    if (category !== undefined && category !== "" && !TEMPLATE_CATEGORIES.includes(category)) {
        throw createHttpError(400, `category phải thuộc: ${TEMPLATE_CATEGORIES.join(", ")}.`, "category");
    }

    const parsedPage = query.page !== undefined ? Number(query.page) : 1;
    const parsedLimit = query.limit !== undefined ? Number(query.limit) : 20;
    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const limit = Number.isInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, 50) : 20;

    let items = systemTemplateRegistry.list({
        pageType: pageType || null,
        category: category || null
    });

    if (typeof search === "string" && search.trim()) {
        const keyword = search.trim().toLowerCase();
        items = items.filter((tpl) => {
            const haystack = [tpl.name, tpl.description, ...(tpl.tags || [])].join(" ").toLowerCase();
            return haystack.includes(keyword);
        });
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const startIdx = (page - 1) * limit;
    const paged = items.slice(startIdx, startIdx + limit).map(formatTemplateCatalogItem);

    return {
        templates: paged,
        pagination: {
            page,
            limit,
            total,
            totalPages
        }
    };
};

const getTemplateById = (templateId) => {
    const tpl = systemTemplateRegistry.getById(String(templateId || ""));
    if (!tpl || tpl.status !== "active") {
        throw createHttpError(404, "Không tìm thấy Template hoặc Template chưa được kích hoạt.");
    }
    return {
        ...formatTemplateCatalogItem(tpl),
        status: tpl.status,
        document: tpl.document
    };
};

const getTemplatePreview = (templateId) => {
    const tpl = systemTemplateRegistry.getById(String(templateId || ""));
    if (!tpl || tpl.status !== "active") {
        throw createHttpError(404, "Không tìm thấy Template hoặc Template chưa được kích hoạt.");
    }
    return {
        mode: "preview",
        template: formatTemplateCatalogItem(tpl),
        document: tpl.document
    };
};

const createPageFromTemplate = async (accountId, userRole, payload = {}, requestedProfileId = null) => {
    const { siteId, templateId } = payload;

    if (typeof templateId !== "string" || !templateId.trim()) {
        throw createHttpError(400, "Vui lòng chọn Template hợp lệ.", "templateId");
    }

    if (siteId !== undefined && siteId !== null && !UUID_REGEX.test(String(siteId))) {
        throw createHttpError(400, "siteId không hợp lệ.", "siteId");
    }

    const normalized = validateAndNormalizePageInput(payload);

    const template = systemTemplateRegistry.getById(templateId.trim());
    if (!template || template.status !== "active") {
        throw createHttpError(404, "Không tìm thấy Template hoặc Template chưa được kích hoạt.", "templateId");
    }

    if (!template.supportedPageTypes.includes(normalized.pageType)) {
        throw createHttpError(
            400,
            `Template '${template.name}' không hỗ trợ loại trang '${normalized.pageType}'.`,
            "pageType"
        );
    }

    const instantiated = instantiateTemplateDocument(template, {
        pageType: normalized.pageType,
        title: normalized.trimmedName
    });
    if (!instantiated.ok) {
        throw createHttpError(400, instantiated.errors[0] || "Template Document không hợp lệ.", "templateId");
    }

    const validation = validateWebsiteDocument(instantiated.document, normalized.pageType);
    if (!validation.valid) {
        throw createHttpError(validation.statusCode, validation.errors[0], "templateId");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    if (siteId && String(siteId).toLowerCase() !== String(site.Id).toLowerCase()) {
        throw createHttpError(404, "Không tìm thấy Website Site hoặc bạn không có quyền truy cập.", "siteId");
    }

    await validateDocumentAssetOwnership(pool, site.Id, instantiated.document);

    return insertWebsitePage(pool, site.Id, {
        ...normalized,
        serializedDraft: validation.serialized
    });
};

const getPageById = async (accountId, userRole, pageId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, pageId)
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT
                Id, SiteId, PageType, Name, Slug, SeoDescription, IsHome,
                DraftJson, PublishedJson, DraftVersion, PublishedVersion, IsPublished,
                CreatedAt, UpdatedAt, PublishedAt
            FROM dbo.WebsitePages
            WHERE Id = @Id AND SiteId = @SiteId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const assetsMap = await buildAssetsMapForSite(pool, site.Id, { mode: "owner" });

    return {
        ...formatPageDetail(res.recordset[0]),
        assetsMap
    };
};

const savePageDraft = async (accountId, userRole, pageId, payload = {}, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const { expectedDraftVersion, draftJson } = payload;
    if (!Number.isInteger(expectedDraftVersion) || expectedDraftVersion < 1) {
        throw createHttpError(400, "expectedDraftVersion phải là số nguyên >= 1.", "expectedDraftVersion");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const existingRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id, PageType, DraftVersion
                FROM dbo.WebsitePages ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND SiteId = @SiteId
            `);

        if (existingRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy trang website.");
        }

        const existingPage = existingRes.recordset[0];
        if (Number(existingPage.DraftVersion) !== expectedDraftVersion) {
            throw createHttpError(
                409,
                "Phiên bản bản nháp đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedDraftVersion",
                "DRAFT_VERSION_CONFLICT"
            );
        }

        const validation = validateWebsiteDocument(draftJson, existingPage.PageType);
        if (!validation.valid) {
            throw createHttpError(validation.statusCode, validation.errors[0], "draftJson");
        }

        await assertDocumentBusinessTypeAllowed(transaction || pool, profile.Id, draftJson);
        await validateDocumentAssetOwnership(transaction || pool, site.Id, draftJson);

        const updateRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .input("DraftJson", sql.NVarChar(sql.MAX), validation.serialized)
            .input("ExpectedDraftVersion", sql.Int, expectedDraftVersion)
            .query(`
                UPDATE dbo.WebsitePages
                SET
                    DraftJson = @DraftJson,
                    DraftVersion = DraftVersion + 1,
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT
                    INSERTED.Id, INSERTED.SiteId, INSERTED.PageType, INSERTED.Name,
                    INSERTED.Slug, INSERTED.SeoDescription, INSERTED.IsHome,
                    INSERTED.DraftVersion, INSERTED.PublishedVersion, INSERTED.IsPublished,
                    INSERTED.CreatedAt, INSERTED.UpdatedAt, INSERTED.PublishedAt
                WHERE Id = @Id
                  AND SiteId = @SiteId
                  AND DraftVersion = @ExpectedDraftVersion
            `);

        if (updateRes.recordset.length === 0) {
            throw createHttpError(
                409,
                "Phiên bản bản nháp đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedDraftVersion",
                "DRAFT_VERSION_CONFLICT"
            );
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatPageSummary(updateRes.recordset[0]);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback errors
            }
        }
        if (error?.isOperational) {
            throw error;
        }
        throw createHttpError(500, "Không thể lưu bản nháp. Dữ liệu được giữ nguyên.");
    }
};

const getPagePreview = async (accountId, userRole, pageId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const [pageRes, servicesRes, availRes, assetsMap] = await Promise.all([
        pool
            .request()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT
                    Id, SiteId, PageType, Name, Slug, SeoDescription, IsHome,
                    DraftJson, DraftVersion, PublishedVersion, IsPublished,
                    CreatedAt, UpdatedAt, PublishedAt
                FROM dbo.WebsitePages
                WHERE Id = @Id AND SiteId = @SiteId
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .query(`
                SELECT Id, Name, Description, Price, DurationMinutes, ImageUrl
                FROM dbo.Services
                WHERE ProfileId = @ProfileId AND IsActive = 1
                ORDER BY CreatedAt ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .query(`
                SELECT DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff
                FROM dbo.Availabilities
                WHERE ProfileId = @ProfileId
                ORDER BY DayOfWeek ASC
            `),
        buildAssetsMapForSite(pool, site.Id, { mode: "owner" })
    ]);

    if (pageRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const pageRow = pageRes.recordset[0];

    return {
        mode: "preview",
        page: {
            ...formatPageSummary(pageRow),
            draftJson: safeJsonParse(pageRow.DraftJson, null)
        },
        profile: {
            slug: profile.Slug,
            shopName: profile.ShopName,
            bio: profile.Bio ?? null,
            avatarUrl: profile.AvatarUrl ?? null,
            address: profile.Address ?? null,
            phone: profile.Phone ?? null,
            zaloUrl: profile.ZaloUrl ?? null,
            facebookUrl: profile.FacebookUrl ?? null,
            themeColor: profile.ThemeColor,
            isPro: Boolean(profile.IsPro)
        },
        services: servicesRes.recordset.map((s) => ({
            id: s.Id,
            name: s.Name,
            description: s.Description ?? null,
            price: Number(s.Price),
            durationMinutes: Number(s.DurationMinutes),
            imageUrl: s.ImageUrl ?? null
        })),
        availabilities: availRes.recordset.map((a) => ({
            dayOfWeek: Number(a.DayOfWeek),
            startTime: formatTimeOnly(a.StartTime),
            endTime: formatTimeOnly(a.EndTime),
            slotInterval: Number(a.SlotInterval),
            isDayOff: Boolean(a.IsDayOff)
        })),
        assetsMap: assetsMap || {}
    };
};

const publishPage = async (accountId, userRole, pageId, payload = {}, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const { expectedDraftVersion, note } = payload;
    if (!Number.isInteger(expectedDraftVersion) || expectedDraftVersion < 1) {
        throw createHttpError(400, "expectedDraftVersion phải là số nguyên >= 1.", "expectedDraftVersion");
    }

    let normalizedNote = null;
    if (note !== undefined && note !== null) {
        if (typeof note !== "string") {
            throw createHttpError(400, "Ghi chú phiên bản (note) phải là chuỗi ký tự.", "note");
        }
        const trimmed = note.trim();
        if (trimmed.length > 300) {
            throw createHttpError(400, "Ghi chú phiên bản (note) tối đa 300 ký tự.", "note");
        }
        normalizedNote = trimmed || null;
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        // Acquire site-level lock before page/version locks to keep a consistent lock order
        // (WebsiteSites -> WebsitePages) with unpublishPage and serialize site status updates.
        await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id
                FROM dbo.WebsiteSites ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @SiteId
            `);

        const pageRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id, SiteId, PageType, DraftJson, DraftVersion, PublishedVersion, IsPublished
                FROM dbo.WebsitePages ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND SiteId = @SiteId
            `);

        if (pageRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy trang website.");
        }

        const pageRow = pageRes.recordset[0];
        if (Number(pageRow.DraftVersion) !== expectedDraftVersion) {
            throw createHttpError(
                409,
                "Phiên bản bản nháp đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedDraftVersion",
                "DRAFT_VERSION_CONFLICT"
            );
        }

        const draftObj = safeJsonParse(pageRow.DraftJson, null);
        const validation = validateWebsiteDocument(draftObj, pageRow.PageType);
        if (!validation.valid) {
            throw createHttpError(validation.statusCode, validation.errors[0], "draftJson");
        }

        await assertDocumentBusinessTypeAllowed(transaction || pool, profile.Id, draftObj);
        await validateDocumentAssetOwnership(transaction || pool, site.Id, draftObj);

        const nextVerRes = await getRequest()
            .input("PageId", sql.UniqueIdentifier, pageId)
            .query(`
                SELECT ISNULL(MAX(VersionNumber), 0) + 1 AS NextVersion
                FROM dbo.WebsitePageVersions ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE PageId = @PageId
            `);

        const nextVersion = Number(nextVerRes.recordset[0]?.NextVersion || 1);

        let insertedVersion;
        try {
            const verInsertRes = await getRequest()
                .input("PageId", sql.UniqueIdentifier, pageId)
                .input("VersionNumber", sql.Int, nextVersion)
                .input("DocumentJson", sql.NVarChar(sql.MAX), validation.serialized)
                .input("Note", sql.NVarChar(300), normalizedNote)
                .input("CreatedBy", sql.UniqueIdentifier, accountId)
                .query(`
                    INSERT INTO dbo.WebsitePageVersions (
                        PageId, VersionNumber, DocumentJson, Note, CreatedBy
                    )
                    OUTPUT INSERTED.Id, INSERTED.VersionNumber, INSERTED.CreatedAt
                    VALUES (
                        @PageId, @VersionNumber, @DocumentJson, @Note, @CreatedBy
                    )
                `);
            insertedVersion = verInsertRes.recordset[0];
        } catch (verErr) {
            if (verErr?.number === 2601 || verErr?.number === 2627) {
                throw createHttpError(
                    409,
                    "Xung đột phiên bản khi xuất bản. Vui lòng thử lại.",
                    "expectedDraftVersion",
                    "DRAFT_VERSION_CONFLICT"
                );
            }
            throw verErr;
        }

        const updatePageRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .input("PublishedJson", sql.NVarChar(sql.MAX), validation.serialized)
            .input("PublishedVersion", sql.Int, nextVersion)
            .input("ExpectedDraftVersion", sql.Int, expectedDraftVersion)
            .query(`
                UPDATE dbo.WebsitePages
                SET
                    PublishedJson = @PublishedJson,
                    PublishedVersion = @PublishedVersion,
                    IsPublished = 1,
                    PublishedAt = SYSUTCDATETIME(),
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT
                    INSERTED.Id, INSERTED.IsPublished, INSERTED.PublishedVersion,
                    INSERTED.PublishedAt, INSERTED.DraftVersion
                WHERE Id = @Id
                  AND SiteId = @SiteId
                  AND DraftVersion = @ExpectedDraftVersion
            `);

        if (updatePageRes.recordset.length === 0) {
            throw createHttpError(
                409,
                "Phiên bản bản nháp đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedDraftVersion",
                "DRAFT_VERSION_CONFLICT"
            );
        }

        const siteUpdateRes = await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                UPDATE dbo.WebsiteSites
                SET Status = 'published',
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT INSERTED.Status
                WHERE Id = @SiteId
            `);

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        const updatedPage = updatePageRes.recordset[0];
        const updatedSite = siteUpdateRes.recordset[0];

        return {
            pageId: updatedPage.Id,
            isPublished: Boolean(updatedPage.IsPublished),
            publishedVersion: Number(updatedPage.PublishedVersion),
            publishedAt: updatedPage.PublishedAt,
            draftVersion: Number(updatedPage.DraftVersion),
            siteStatus: updatedSite?.Status || "published",
            versionId: insertedVersion?.Id || null,
            note: normalizedNote
        };
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback errors
            }
        }
        if (error?.isOperational) {
            throw error;
        }
        throw createHttpError(500, "Không thể xuất bản trang website. Dữ liệu được giữ nguyên.");
    }
};

const unpublishPage = async (accountId, userRole, pageId, payload = {}, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const { expectedPublishedVersion } = payload;
    if (expectedPublishedVersion !== undefined && expectedPublishedVersion !== null) {
        if (!Number.isInteger(expectedPublishedVersion) || expectedPublishedVersion < 1) {
            throw createHttpError(
                400,
                "expectedPublishedVersion phải là số nguyên >= 1.",
                "expectedPublishedVersion"
            );
        }
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        // Acquire site-level lock first (WebsiteSites -> WebsitePages) to prevent
        // race conditions and deadlocks with concurrent publishPage calls on sibling pages.
        await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id
                FROM dbo.WebsiteSites ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @SiteId
            `);

        const pageRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id, SiteId, DraftVersion, PublishedVersion, IsPublished
                FROM dbo.WebsitePages ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND SiteId = @SiteId
            `);

        if (pageRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy trang website.");
        }

        const pageRow = pageRes.recordset[0];
        if (!pageRow.IsPublished) {
            throw createHttpError(
                409,
                "Trang hiện không ở trạng thái xuất bản.",
                "expectedPublishedVersion",
                "PUBLISHED_VERSION_CONFLICT"
            );
        }

        if (
            expectedPublishedVersion !== undefined &&
            expectedPublishedVersion !== null &&
            Number(pageRow.PublishedVersion) !== expectedPublishedVersion
        ) {
            throw createHttpError(
                409,
                "Phiên bản xuất bản đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedPublishedVersion",
                "PUBLISHED_VERSION_CONFLICT"
            );
        }

        const updatePageRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                UPDATE dbo.WebsitePages
                SET
                    IsPublished = 0,
                    PublishedJson = NULL,
                    PublishedVersion = NULL,
                    PublishedAt = NULL,
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT
                    INSERTED.Id, INSERTED.IsPublished, INSERTED.PublishedVersion,
                    INSERTED.PublishedAt, INSERTED.DraftVersion
                WHERE Id = @Id AND SiteId = @SiteId
            `);

        const remainingRes = await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT COUNT(*) AS PublishedCount
                FROM dbo.WebsitePages
                WHERE SiteId = @SiteId AND IsPublished = 1
            `);

        const remainingPublished = Number(remainingRes.recordset[0]?.PublishedCount || 0);
        const nextSiteStatus = remainingPublished > 0 ? "published" : "draft";

        await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .input("Status", sql.VarChar(20), nextSiteStatus)
            .query(`
                UPDATE dbo.WebsiteSites
                SET Status = @Status,
                    UpdatedAt = SYSUTCDATETIME()
                WHERE Id = @SiteId
            `);

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        const updatedPage = updatePageRes.recordset[0];
        return {
            pageId: updatedPage.Id,
            isPublished: Boolean(updatedPage.IsPublished),
            publishedVersion: null,
            publishedAt: null,
            draftVersion: Number(updatedPage.DraftVersion),
            siteStatus: nextSiteStatus
        };
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback errors
            }
        }
        if (error?.isOperational) {
            throw error;
        }
        throw createHttpError(500, "Không thể hủy xuất bản trang website. Dữ liệu được giữ nguyên.");
    }
};

const parseStrictPositiveInt = (rawVal, defaultVal, { min = 1, max = Number.MAX_SAFE_INTEGER, fieldName }) => {
    if (rawVal === undefined || rawVal === null || rawVal === "") {
        return defaultVal;
    }
    const str = String(rawVal).trim();
    if (!/^\d+$/.test(str)) {
        throw createHttpError(400, `${fieldName} phải là số nguyên hợp lệ.`, fieldName);
    }
    const num = Number(str);
    if (!Number.isSafeInteger(num) || num < min || num > max) {
        throw createHttpError(400, `${fieldName} phải nằm trong khoảng ${min} đến ${max}.`, fieldName);
    }
    return num;
};

const listPageVersions = async (accountId, userRole, pageId, query = {}, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const page = parseStrictPositiveInt(query.page, 1, { min: 1, max: 1000000, fieldName: "page" });
    const limit = parseStrictPositiveInt(query.limit, 10, { min: 1, max: 50, fieldName: "limit" });
    const offset = (page - 1) * limit;

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const pageRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, pageId)
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query("SELECT Id FROM dbo.WebsitePages WHERE Id = @Id AND SiteId = @SiteId");

    if (pageRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const [countRes, itemsRes] = await Promise.all([
        pool
            .request()
            .input("PageId", sql.UniqueIdentifier, pageId)
            .query("SELECT COUNT(*) AS TotalItems FROM dbo.WebsitePageVersions WHERE PageId = @PageId"),
        pool
            .request()
            .input("PageId", sql.UniqueIdentifier, pageId)
            .input("Offset", sql.Int, offset)
            .input("Limit", sql.Int, limit)
            .query(`
                SELECT
                    v.Id, v.PageId, v.VersionNumber, v.Note, v.CreatedAt, v.CreatedBy,
                    a.FullName AS CreatedByName
                FROM dbo.WebsitePageVersions v
                LEFT JOIN dbo.Accounts a ON a.Id = v.CreatedBy
                WHERE v.PageId = @PageId
                ORDER BY v.VersionNumber DESC
                OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY
            `)
    ]);

    const totalItems = Number(countRes.recordset[0]?.TotalItems || 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    return {
        items: itemsRes.recordset.map((v) => ({
            id: v.Id,
            pageId: v.PageId,
            versionNumber: Number(v.VersionNumber),
            note: v.Note ?? null,
            createdAt: v.CreatedAt,
            createdBy: v.CreatedBy,
            createdByName: v.CreatedByName ?? null
        })),
        pagination: {
            page,
            limit,
            totalItems,
            totalPages
        }
    };
};

const getPageVersionById = async (accountId, userRole, pageId, versionId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }
    if (!UUID_REGEX.test(String(versionId || ""))) {
        throw createHttpError(400, "ID phiên bản không hợp lệ.");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const res = await pool
        .request()
        .input("VersionId", sql.UniqueIdentifier, versionId)
        .input("PageId", sql.UniqueIdentifier, pageId)
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT
                v.Id, v.PageId, v.VersionNumber, v.DocumentJson, v.Note, v.CreatedAt, v.CreatedBy,
                a.FullName AS CreatedByName
            FROM dbo.WebsitePageVersions v
            INNER JOIN dbo.WebsitePages p ON p.Id = v.PageId
            LEFT JOIN dbo.Accounts a ON a.Id = v.CreatedBy
            WHERE v.Id = @VersionId
              AND v.PageId = @PageId
              AND p.SiteId = @SiteId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy phiên bản trang website.");
    }

    const row = res.recordset[0];
    return {
        id: row.Id,
        pageId: row.PageId,
        versionNumber: Number(row.VersionNumber),
        documentJson: safeJsonParse(row.DocumentJson, null),
        note: row.Note ?? null,
        createdAt: row.CreatedAt,
        createdBy: row.CreatedBy,
        createdByName: row.CreatedByName ?? null
    };
};

const restorePageVersion = async (accountId, userRole, pageId, versionId, payload = {}, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }
    if (!UUID_REGEX.test(String(versionId || ""))) {
        throw createHttpError(400, "ID phiên bản không hợp lệ.");
    }

    const { expectedDraftVersion } = payload;
    if (!Number.isInteger(expectedDraftVersion) || expectedDraftVersion < 1) {
        throw createHttpError(400, "expectedDraftVersion phải là số nguyên >= 1.", "expectedDraftVersion");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole, requestedProfileId);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const pageRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id, SiteId, PageType, DraftVersion, IsPublished, PublishedVersion, PublishedAt
                FROM dbo.WebsitePages ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND SiteId = @SiteId
            `);

        if (pageRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy trang website.");
        }

        const pageRow = pageRes.recordset[0];
        if (Number(pageRow.DraftVersion) !== expectedDraftVersion) {
            throw createHttpError(
                409,
                "Phiên bản bản nháp đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedDraftVersion",
                "DRAFT_VERSION_CONFLICT"
            );
        }

        const versionRes = await getRequest()
            .input("VersionId", sql.UniqueIdentifier, versionId)
            .input("PageId", sql.UniqueIdentifier, pageId)
            .query(`
                SELECT Id, PageId, VersionNumber, DocumentJson
                FROM dbo.WebsitePageVersions
                WHERE Id = @VersionId AND PageId = @PageId
            `);

        if (versionRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy phiên bản trang website.");
        }

        const versionRow = versionRes.recordset[0];
        const snapshotObj = safeJsonParse(versionRow.DocumentJson, null);
        const validation = validateWebsiteDocument(snapshotObj, pageRow.PageType);
        if (!validation.valid) {
            throw createHttpError(validation.statusCode, validation.errors[0], "documentJson");
        }

        await validateDocumentAssetOwnership(transaction || pool, site.Id, snapshotObj);

        const updateRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, pageId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .input("DraftJson", sql.NVarChar(sql.MAX), validation.serialized)
            .input("ExpectedDraftVersion", sql.Int, expectedDraftVersion)
            .query(`
                UPDATE dbo.WebsitePages
                SET
                    DraftJson = @DraftJson,
                    DraftVersion = DraftVersion + 1,
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT
                    INSERTED.Id, INSERTED.DraftVersion, INSERTED.IsPublished,
                    INSERTED.PublishedVersion, INSERTED.PublishedAt
                WHERE Id = @Id
                  AND SiteId = @SiteId
                  AND DraftVersion = @ExpectedDraftVersion
            `);

        if (updateRes.recordset.length === 0) {
            throw createHttpError(
                409,
                "Phiên bản bản nháp đã thay đổi bởi một thao tác khác. Vui lòng tải lại.",
                "expectedDraftVersion",
                "DRAFT_VERSION_CONFLICT"
            );
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        const updated = updateRes.recordset[0];
        return {
            pageId: updated.Id,
            restoredFromVersionId: versionRow.Id,
            restoredFromVersionNumber: Number(versionRow.VersionNumber),
            draftVersion: Number(updated.DraftVersion),
            isPublished: Boolean(updated.IsPublished),
            publishedVersion:
                updated.PublishedVersion !== null && updated.PublishedVersion !== undefined
                    ? Number(updated.PublishedVersion)
                    : null,
            publishedAt: updated.PublishedAt ?? null
        };
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback errors
            }
        }
        if (error?.isOperational) {
            throw error;
        }
        throw createHttpError(500, "Không thể khôi phục phiên bản trang website. Dữ liệu được giữ nguyên.");
    }
};

module.exports = {
    getMySite,
    createMySite,
    listMyPages,
    createPage,
    createPageFromTemplate,
    getPageById,
    savePageDraft,
    getPagePreview,
    publishPage,
    unpublishPage,
    listPageVersions,
    getPageVersionById,
    restorePageVersion,
    listTemplates,
    getTemplateById,
    getTemplatePreview
};
