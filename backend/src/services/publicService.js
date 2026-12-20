const { sql, getPool } = require("../config/database");
const bookingService = require("./bookingService");
const { buildAssetsMapForSite } = require("./websiteAssetService");
const { normalizeBusinessType, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("./profileService");

const createHttpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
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

    const result = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query(`
            SELECT
                p.Id, p.Slug, p.ShopName, p.Bio, p.AvatarUrl,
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

const getPublicBioBySlug = async (rawSlug) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);

    const [servicesRes, availRes] = await Promise.all([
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
            `)
    ]);

    return {
        profile: {
            slug: p.Slug,
            shopName: p.ShopName,
            bio: p.Bio ?? null,
            avatarUrl: p.AvatarUrl ?? null,
            address: p.Address ?? null,
            phone: p.Phone ?? null,
            zaloUrl: p.ZaloUrl ?? null,
            facebookUrl: p.FacebookUrl ?? null,
            themeColor: p.ThemeColor,
            isPro: Boolean(p.IsPro)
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
        }))
    };
};

const getPublicSlotsBySlug = async (rawSlug, serviceId, date) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    return bookingService.getAvailableSlots(p.Id, serviceId, date);
};

const createPublicBookingBySlug = async (rawSlug, payload) => {
    const pool = await getPool();
    const p = await findActiveProfileBySlug(pool, rawSlug);
    return bookingService.createBookingForProfile(p.Id, payload);
};

const formatPublicProfile = (p) => ({
    slug: p.Slug,
    shopName: p.ShopName,
    bio: p.Bio ?? null,
    avatarUrl: p.AvatarUrl ?? null,
    address: p.Address ?? null,
    phone: p.Phone ?? null,
    zaloUrl: p.ZaloUrl ?? null,
    facebookUrl: p.FacebookUrl ?? null,
    themeColor: p.ThemeColor,
    isPro: Boolean(p.IsPro)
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

    const schema = await getMultiBusinessSchemaCapabilities(pool);
    let businessType = "spa_salon";
    if (schema.hasBusinessType) {
        const btRes = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, p.Id)
            .query("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id");
        businessType = normalizeBusinessType(btRes.recordset[0]?.BusinessType);
    }

    const moduleRows = await fetchProfileModuleRows(pool, p.Id, schema);
    const enabledModules = resolveEffectiveModules(businessType, moduleRows);

    if (!enabledModules.includes("menu_catalog")) {
        throw createHttpError(404, "Cửa hàng chưa kích hoạt thực đơn công khai.");
    }

    const [categoriesRes, itemsRes] = await Promise.all([
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
            .query(`
                SELECT Id, Name, Description, SortOrder
                FROM dbo.MenuCategories
                WHERE ProfileId = @ProfileId AND IsActive = 1
                ORDER BY SortOrder ASC, CreatedAt ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, p.Id)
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
        profile: formatPublicProfile(p),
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
};

module.exports = {
    getPublicBioBySlug,
    getPublicSlotsBySlug,
    createPublicBookingBySlug,
    getPublicWebsiteOverviewBySlug,
    getPublicPublishedPageBySlug,
    getPublicMenuBySlug
};
