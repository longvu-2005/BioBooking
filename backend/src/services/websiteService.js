const { sql, getPool } = require("../config/database");
const { validateWebsiteDocument, createDefaultDocument } = require("../website/documentValidator");
const { TEMPLATE_CATEGORIES } = require("../website/templates/templateValidator");
const { instantiateTemplateDocument } = require("../website/templates/templateInstantiator");
const { systemTemplateRegistry } = require("../website/templates/templateRegistry");
const { validateDocumentAssetOwnership } = require("../website/assets/assetOwnershipValidator");
const { buildAssetsMapForSite } = require("./websiteAssetService");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const createHttpError = (statusCode, message, field = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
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

const getOwnerProfile = async (pool, accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được quản lý website.");
    }

    const res = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id, Slug, ShopName, Bio, AvatarUrl,
                Address, Phone, ZaloUrl, FacebookUrl, ThemeColor, IsPro
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cửa hàng. Vui lòng hoàn tất Onboarding.");
    }

    return res.recordset[0];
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

const getMySite = async (accountId, userRole) => {
    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    return formatSite(site);
};

const createMySite = async (accountId, userRole, payload = {}) => {
    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);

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

const listMyPages = async (accountId, userRole) => {
    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);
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

const createPage = async (accountId, userRole, payload = {}) => {
    const normalized = validateAndNormalizePageInput(payload);
    const { draftJson } = payload;

    const documentToValidate =
        draftJson !== undefined ? draftJson : createDefaultDocument(normalized.pageType, normalized.trimmedName);
    const validation = validateWebsiteDocument(documentToValidate, normalized.pageType);
    if (!validation.valid) {
        throw createHttpError(validation.statusCode, validation.errors[0], "draftJson");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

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

const createPageFromTemplate = async (accountId, userRole, payload = {}) => {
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
    const profile = await getOwnerProfile(pool, accountId, userRole);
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

const getPageById = async (accountId, userRole, pageId) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);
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

const savePageDraft = async (accountId, userRole, pageId, payload = {}) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const { expectedDraftVersion, draftJson } = payload;
    if (!Number.isInteger(expectedDraftVersion) || expectedDraftVersion < 1) {
        throw createHttpError(400, "expectedDraftVersion phải là số nguyên >= 1.", "expectedDraftVersion");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const existingRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, pageId)
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT Id, PageType, DraftVersion
            FROM dbo.WebsitePages
            WHERE Id = @Id AND SiteId = @SiteId
        `);

    if (existingRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const existingPage = existingRes.recordset[0];
    const validation = validateWebsiteDocument(draftJson, existingPage.PageType);
    if (!validation.valid) {
        throw createHttpError(validation.statusCode, validation.errors[0], "draftJson");
    }

    await validateDocumentAssetOwnership(pool, site.Id, draftJson);

    const updateRes = await pool
        .request()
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
            "expectedDraftVersion"
        );
    }

    return formatPageSummary(updateRes.recordset[0]);
};

const getPagePreview = async (accountId, userRole, pageId) => {
    if (!UUID_REGEX.test(String(pageId || ""))) {
        throw createHttpError(400, "ID trang không hợp lệ.");
    }

    const pool = await getPool();
    const profile = await getOwnerProfile(pool, accountId, userRole);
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

module.exports = {
    getMySite,
    createMySite,
    listMyPages,
    createPage,
    createPageFromTemplate,
    getPageById,
    savePageDraft,
    getPagePreview,
    listTemplates,
    getTemplateById,
    getTemplatePreview
};
