const { sql, getPool } = require("../config/database");
const bookingService = require("./bookingService");
const { buildAssetsMapForSite } = require("./websiteAssetService");
const { normalizeBusinessType, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("./profileService");

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
};

const formatTimeOnly = (value) => {
    if (!value) return "09:00";
    if (value instanceof Date) return value.toISOString().slice(11, 16);
    return String(value).slice(0, 5);
};

const findActiveProfileBySlug = async (pool, rawSlug) => {
    const normalizedSlug = String(rawSlug || "").trim().toLowerCase();
    if (!normalizedSlug) {
        throw createHttpError(404, "Không tìm thấy trang Bio.");
    }

    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const result = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query(`
            SELECT
                p.Id, p.Slug, p.ShopName, p.Bio, p.AvatarUrl,
                ${schema.hasCoreBioExtensions ? "p.CoverImageUrl, p.PublicEmail, p.InstagramUrl, p.TikTokUrl, p.WebsiteUrl," : ""}
                p.Address, p.Phone, p.ZaloUrl, p.FacebookUrl, p.ThemeColor, p.IsPro
            FROM dbo.Profiles p
            INNER JOIN dbo.Accounts a ON p.AccountId = a.Id
            WHERE LOWER(p.Slug) = @Slug AND a.IsActive = 1
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Trang Bio không tồn tại hoặc tạm ngưng hoạt động.");
    }

    return result.recordset[0];
};

const resolvePublicBusinessContext = async (pool, profileRow) => {
    const schema = await getMultiBusinessSchemaCapabilities(pool);
    let businessType = normalizeBusinessType(profileRow.BusinessType);
    if (schema.hasBusinessType && profileRow.BusinessType === undefined) {
        const btRes = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, profileRow.Id)
            .query("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id");
        businessType = normalizeBusinessType(btRes.recordset[0]?.BusinessType);
    }

    const moduleRows = await fetchProfileModuleRows(pool, profileRow.Id, schema);
    const enabledModules = resolveEffectiveModules(businessType, moduleRows);

    return { businessType, enabledModules, schema };
};

const loadPublicMenuData = async (pool, profileId) => {
    try {
        const [categoriesRes, itemsRes] = await Promise.all([
            pool
                .request()
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`
                    SELECT Id, Name, Description, SortOrder
                    FROM dbo.MenuCategories
                    WHERE ProfileId = @ProfileId AND IsActive = 1
                    ORDER BY SortOrder ASC, CreatedAt ASC
                `),
            pool
                .request()
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`
                    SELECT
                        mi.Id, mi.CategoryId, mi.Name, mi.Description, mi.Price,
                        mi.AssetId, mi.AvailabilityStatus, mi.IsFeatured, mi.SortOrder
                    FROM dbo.MenuItems mi
                    LEFT JOIN dbo.MenuCategories c ON c.Id = mi.CategoryId AND c.ProfileId = mi.ProfileId
                    LEFT JOIN dbo.WebsiteAssets a ON a.Id = mi.AssetId AND a.IsDeleted = 0
                    LEFT JOIN dbo.WebsiteSites s ON s.Id = a.SiteId AND s.ProfileId = mi.ProfileId
                    WHERE mi.ProfileId = @ProfileId
                      AND mi.AvailabilityStatus IN ('available', 'sold_out')
                      AND (mi.CategoryId IS NULL OR c.IsActive = 1)
                    ORDER BY mi.SortOrder ASC, mi.CreatedAt ASC
                `)
        ]);

        return {
            categories: categoriesRes.recordset.map((c) => ({
                id: String(c.Id).toLowerCase(),
                name: c.Name,
                description: c.Description ?? null,
                sortOrder: Number(c.SortOrder || 0)
            })),
            items: itemsRes.recordset.map((item) => {
                const assetId = item.AssetId ? String(item.AssetId).toLowerCase() : null;
                return {
                    id: String(item.Id).toLowerCase(),
                    categoryId: item.CategoryId ? String(item.CategoryId).toLowerCase() : null,
                    name: item.Name,
                    description: item.Description ?? null,
                    price: Number(item.Price),
                    assetId,
                    imageUrl: assetId ? `/api/public/assets/${assetId}` : null,
                    availabilityStatus: item.AvailabilityStatus,
                    isFeatured: Boolean(item.IsFeatured),
                    sortOrder: Number(item.SortOrder || 0)
                };
            })
        };
    } catch (error) {
        if (error?.number === 208) {
            return { categories: [], items: [] };
        }
        throw error;
    }
};

const loadPublicReservationOptionsData = async (pool, profileId) => {
    let settings = {
        approvalMode: "MANUAL_APPROVAL",
        defaultDiningMinutes: 90,
        allowTableCombine: false,
        maxPartySize: 20
    };
    let areas = [];

    try {
        const setRes = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT ApprovalMode, DefaultDiningMinutes, AllowTableCombine, MaxPartySize
                FROM dbo.RestaurantSettings
                WHERE ProfileId = @ProfileId
            `);
        if (setRes.recordset.length > 0) {
            const row = setRes.recordset[0];
            settings = {
                approvalMode: row.ApprovalMode || "MANUAL_APPROVAL",
                defaultDiningMinutes: Number(row.DefaultDiningMinutes || 90),
                allowTableCombine: Boolean(row.AllowTableCombine),
                maxPartySize: Number(row.MaxPartySize || 20)
            };
        }
    } catch (error) {
        if (error?.number !== 208) throw error;
    }

    try {
        const tblRes = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT DISTINCT AreaName
                FROM dbo.RestaurantTables
                WHERE ProfileId = @ProfileId AND Status = 'active' AND AreaName IS NOT NULL
            `);
        areas = tblRes.recordset.map((r) => r.AreaName).filter(Boolean);
    } catch (error) {
        if (error?.number !== 208) throw error;
    }

    return { settings, areas };
};

const loadPublicGalleryData = async (pool, profileId, schema = null) => {
    const resolvedSchema = schema || (await getMultiBusinessSchemaCapabilities(pool));
    if (!resolvedSchema.hasGalleryTable) {
        return [];
    }
    try {
        const res = await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Id, AssetId, ImageUrl, Caption, DisplayOrder
                FROM dbo.ProfileGalleryItems
                WHERE ProfileId = @ProfileId AND IsActive = 1
                ORDER BY DisplayOrder ASC, CreatedAt ASC
            `);

        return res.recordset.map((item) => ({
            id: item.Id,
            assetId: item.AssetId ?? null,
            imageUrl: item.ImageUrl,
            caption: item.Caption ?? null,
            displayOrder: Number(item.DisplayOrder ?? 0)
        }));
    } catch (error) {
        if (error?.number === 208) {
            return [];
        }
        throw error;
    }
};

const getPublicBioBySlug = async (rawSlug) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    const { businessType, enabledModules, schema } = await resolvePublicBusinessContext(pool, p);

    const hasServiceBooking = enabledModules.includes("service_booking");
    const hasMenuCatalog = enabledModules.includes("menu_catalog");
    const hasTableReservation = enabledModules.includes("table_reservation");

    const [servicesRes, availRes, menuData, reservationOptions, gallery] = await Promise.all([
        hasServiceBooking
            ? pool
                .request()
                .input("ProfileId", sql.UniqueIdentifier, p.Id)
                .query(`
                    SELECT Id, Name, Description, Price, DurationMinutes, ImageUrl
                    FROM dbo.Services
                    WHERE ProfileId = @ProfileId AND IsActive = 1
                    ORDER BY CreatedAt ASC
                `)
            : Promise.resolve({ recordset: [] }),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
            .query(`
                SELECT DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff
                FROM dbo.Availabilities
                WHERE ProfileId = @ProfileId
                ORDER BY DayOfWeek ASC
            `),
        hasMenuCatalog ? loadPublicMenuData(pool, p.Id) : Promise.resolve(null),
        hasTableReservation ? loadPublicReservationOptionsData(pool, p.Id) : Promise.resolve(null),
        loadPublicGalleryData(pool, p.Id, schema)
    ]);

    return {
        profile: formatPublicProfile(p, businessType, enabledModules),
        businessType,
        enabledModules,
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
        menu: menuData,
        reservationOptions,
        gallery
    };
};

const getPublicSlotsBySlug = async (rawSlug, serviceId, date) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    const { enabledModules } = await resolvePublicBusinessContext(pool, p);
    if (!enabledModules.includes("service_booking")) {
        throw createHttpError(
            403,
            "Cửa hàng chưa kích hoạt chức năng đặt lịch dịch vụ.",
            null,
            "MODULE_DISABLED"
        );
    }
    return bookingService.getAvailableSlots(p.Id, serviceId, date);
};

const createPublicBookingBySlug = async (rawSlug, payload) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    const { enabledModules } = await resolvePublicBusinessContext(pool, p);
    if (!enabledModules.includes("service_booking")) {
        throw createHttpError(
            403,
            "Cửa hàng chưa kích hoạt chức năng đặt lịch dịch vụ.",
            null,
            "MODULE_DISABLED"
        );
    }
    return bookingService.createBookingForProfile(p.Id, payload);
};

const formatPublicProfile = (p, businessType = undefined, enabledModules = undefined) => ({
    slug: p.Slug,
    shopName: p.ShopName,
    bio: p.Bio ?? null,
    avatarUrl: p.AvatarUrl ?? null,
    coverImageUrl: p.CoverImageUrl ?? null,
    address: p.Address ?? null,
    phone: p.Phone ?? null,
    publicEmail: p.PublicEmail ?? null,
    zaloUrl: p.ZaloUrl ?? null,
    facebookUrl: p.FacebookUrl ?? null,
    instagramUrl: p.InstagramUrl ?? null,
    tiktokUrl: p.TikTokUrl ?? null,
    websiteUrl: p.WebsiteUrl ?? null,
    themeColor: p.ThemeColor,
    isPro: Boolean(p.IsPro),
    ...(businessType !== undefined ? { businessType } : {}),
    ...(enabledModules !== undefined ? { enabledModules } : {})
});

const getPublicWebsiteOverviewBySlug = async (rawSlug) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);

    const siteRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, p.Id)
        .query("SELECT Id, SiteName, Status FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId");

    if (siteRes.recordset.length === 0) {
        return {
            profile: formatPublicProfile(p),
            site: null,
            pages: []
        };
    }

    const site = siteRes.recordset[0];
    const pagesRes = await pool
        .request()
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT
                Id, PageType, Name, Slug, SeoDescription, IsHome,
                PublishedVersion, PublishedAt
            FROM dbo.WebsitePages
            WHERE SiteId = @SiteId
              AND IsPublished = 1
            ORDER BY IsHome DESC, CreatedAt ASC
        `);

    return {
        profile: formatPublicProfile(p),
        site: {
            id: site.Id,
            siteName: site.SiteName,
            status: site.Status
        },
        pages: pagesRes.recordset.map((row) => ({
            id: row.Id,
            pageType: row.PageType,
            name: row.Name,
            slug: row.Slug,
            seoDescription: row.SeoDescription ?? null,
            isHome: Boolean(row.IsHome),
            publishedVersion: Number(row.PublishedVersion),
            publishedAt: row.PublishedAt
        }))
    };
};

const getPublicPublishedPageBySlug = async (rawSlug, rawPageSlug) => {
    const normalizedPageSlug = String(rawPageSlug || "").trim().toLowerCase();
    if (!normalizedPageSlug) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);

    const siteRes = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, p.Id)
        .query("SELECT Id, SiteName, Status FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId");

    if (siteRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const site = siteRes.recordset[0];
    const pageRes = await pool
        .request()
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .input("Slug", sql.VarChar(100), normalizedPageSlug)
        .query(`
            SELECT
                Id, PageType, Name, Slug, SeoDescription, IsHome,
                PublishedJson, PublishedVersion, PublishedAt
            FROM dbo.WebsitePages
            WHERE SiteId = @SiteId
              AND LOWER(Slug) = @Slug
              AND IsPublished = 1
              AND PublishedJson IS NOT NULL
        `);

    if (pageRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy trang website.");
    }

    const pageRow = pageRes.recordset[0];
    let publishedDoc = null;
    try {
        publishedDoc = JSON.parse(pageRow.PublishedJson);
    } catch {
        publishedDoc = null;
    }

    if (!publishedDoc || typeof publishedDoc !== "object") {
        throw createHttpError(500, "Dữ liệu trang đã xuất bản không hợp lệ.");
    }

    const [servicesRes, availRes, assetsMap] = await Promise.all([
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
            .query(`
                SELECT Id, Name, Description, Price, DurationMinutes, ImageUrl
                FROM dbo.Services
                WHERE ProfileId = @ProfileId AND IsActive = 1
                ORDER BY CreatedAt ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
            .query(`
                SELECT DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff
                FROM dbo.Availabilities
                WHERE ProfileId = @ProfileId
                ORDER BY DayOfWeek ASC
            `),
        buildAssetsMapForSite(pool, site.Id, { mode: "public", documents: [publishedDoc] })
    ]);

    return {
        profile: formatPublicProfile(p),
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
        page: {
            id: pageRow.Id,
            pageType: pageRow.PageType,
            name: pageRow.Name,
            pageSlug: pageRow.Slug,
            slug: pageRow.Slug,
            seoDescription: pageRow.SeoDescription ?? null,
            isHome: Boolean(pageRow.IsHome),
            publishedVersion: Number(pageRow.PublishedVersion),
            publishedAt: pageRow.PublishedAt,
            documentJson: publishedDoc
        },
        assetsMap: assetsMap || {}
    };
};

const getPublicMenuBySlug = async (rawSlug) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    const { businessType, enabledModules, schema } = await resolvePublicBusinessContext(pool, p);

    if (!enabledModules.includes("menu_catalog")) {
        throw createHttpError(404, "Cửa hàng chưa kích hoạt thực đơn công khai.");
    }

    const menuData = await loadPublicMenuData(pool, p.Id);

    return {
        profile: formatPublicProfile(p, businessType, enabledModules),
        ...menuData
    };
};

module.exports = {
    getPublicBioBySlug,
    getPublicSlotsBySlug,
    createPublicBookingBySlug,
    getPublicWebsiteOverviewBySlug,
    getPublicPublishedPageBySlug,
    getPublicMenuBySlug
};
