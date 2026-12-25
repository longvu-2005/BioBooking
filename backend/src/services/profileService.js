const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");
const { verifyImageUrlOwnership } = require("../website/assets/assetReferenceHelper");
const {
    DEFAULT_BUSINESS_TYPE,
    VALID_MODULE_KEYS,
    getSupportedModulesForBusinessType,
    normalizeBusinessType,
    validateBusinessTypeAndModules,
    resolveEffectiveModules,
    getBusinessCatalogMetadata
} = require("../config/businessModules");

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) {
        error.field = field;
    }
    if (appCode) {
        error.appCode = appCode;
    }
    return error;
};

const formatProfileResponse = (profile, moduleRows = null) => {
    const businessType = normalizeBusinessType(profile.BusinessType);
    return {
        id: profile.Id,
        accountId: profile.AccountId,
        slug: profile.Slug,
        shopName: profile.ShopName,
        bio: profile.Bio ?? null,
        avatarUrl: profile.AvatarUrl ?? null,
        coverImageUrl: profile.CoverImageUrl ?? null,
        address: profile.Address ?? null,
        phone: profile.Phone ?? null,
        publicEmail: profile.PublicEmail ?? null,
        zaloUrl: profile.ZaloUrl ?? null,
        facebookUrl: profile.FacebookUrl ?? null,
        instagramUrl: profile.InstagramUrl ?? null,
        tiktokUrl: profile.TikTokUrl ?? null,
        websiteUrl: profile.WebsiteUrl ?? null,
        themeColor: profile.ThemeColor,
        isPro: Boolean(profile.IsPro),
        businessType,
        enabledModules: resolveEffectiveModules(businessType, moduleRows),
        onboardingStatus: profile.OnboardingStatus || "completed",
        onboardingStep:
            profile.OnboardingStep !== undefined && profile.OnboardingStep !== null
                ? Number(profile.OnboardingStep)
                : null,
        createdAt: profile.CreatedAt
    };
};

const resolveOnboardingFields = (payload, fallbackStatus = "completed", fallbackStep = null) => {
    const status =
        payload.onboardingStatus === "in_progress" || payload.onboardingStatus === "completed"
            ? payload.onboardingStatus
            : fallbackStatus;
    let step = fallbackStep;
    if (payload.onboardingStep === null) {
        step = null;
    } else if (payload.onboardingStep !== undefined) {
        const parsed = Number(payload.onboardingStep);
        if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 6) {
            step = parsed;
        }
    }
    if (status === "completed") {
        step = null;
    }
    return { onboardingStatus: status, onboardingStep: step };
};

const getMultiBusinessSchemaCapabilities = async (runner) => {
    const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const res = await req.query(`
        SELECT
            CASE WHEN COL_LENGTH(N'dbo.Profiles', N'BusinessType') IS NOT NULL THEN 1 ELSE 0 END AS HasBusinessType,
            CASE WHEN OBJECT_ID(N'dbo.ProfileModules', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasProfileModules,
            CASE WHEN COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NOT NULL THEN 1 ELSE 0 END AS HasCoreBioExtensions,
            CASE WHEN OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasGalleryTable,
            CASE WHEN COL_LENGTH(N'dbo.Profiles', N'OnboardingStatus') IS NOT NULL THEN 1 ELSE 0 END AS HasOnboardingTracking
    `);
    const row = res.recordset[0] || {};
    return {
        hasBusinessType: Boolean(row.HasBusinessType),
        hasProfileModules: Boolean(row.HasProfileModules),
        hasCoreBioExtensions: Boolean(row.HasCoreBioExtensions),
        hasGalleryTable: Boolean(row.HasGalleryTable),
        hasOnboardingTracking: Boolean(row.HasOnboardingTracking)
    };
};

const fetchProfileModuleRows = async (runner, profileId, schema = null) => {
    const resolvedSchema = schema || (await getMultiBusinessSchemaCapabilities(runner));
    if (!resolvedSchema.hasProfileModules) {
        return null;
    }
    const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const modRes = await req
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT ModuleKey, IsEnabled
            FROM dbo.ProfileModules
            WHERE ProfileId = @ProfileId
        `);
    return modRes.recordset || [];
};

const checkBusinessTypeTransitionAllowed = async (
    runner,
    profileId,
    currentBusinessType,
    nextBusinessType
) => {
    if (currentBusinessType === nextBusinessType) {
        return;
    }

    const currentSupported = getSupportedModulesForBusinessType(currentBusinessType);
    const nextSupported = getSupportedModulesForBusinessType(nextBusinessType);
    const removedModules = currentSupported.filter((m) => !nextSupported.includes(m));

    if (removedModules.includes("service_booking")) {
        const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
        const res = await req
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT
                    CASE WHEN EXISTS (SELECT TOP 1 1 FROM dbo.Services WHERE ProfileId = @ProfileId) THEN 1 ELSE 0 END AS HasServices,
                    CASE WHEN EXISTS (SELECT TOP 1 1 FROM dbo.Bookings WHERE ProfileId = @ProfileId) THEN 1 ELSE 0 END AS HasBookings
            `);
        const row = res.recordset[0] || {};
        if (row.HasServices || row.HasBookings) {
            throw createHttpError(
                409,
                "Không thể chuyển đổi loại hình kinh doanh vì cửa hàng đã có dữ liệu Dịch vụ hoặc Lịch hẹn hiện hữu. Dữ liệu hiện tại được giữ nguyên.",
                "businessType",
                "BUSINESS_TYPE_TRANSITION_BLOCKED"
            );
        }
    }

    if (removedModules.includes("menu_catalog")) {
        const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
        const tblRes = await req.query(`
            SELECT
                CASE WHEN OBJECT_ID(N'dbo.MenuCategories', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasMenuCategories,
                CASE WHEN OBJECT_ID(N'dbo.MenuItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasMenuItems
        `);
        const tbl = tblRes.recordset[0] || {};
        if (tbl.HasMenuCategories || tbl.HasMenuItems) {
            const checkReq = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
            const parts = [];
            if (tbl.HasMenuCategories) {
                parts.push("CASE WHEN EXISTS (SELECT TOP 1 1 FROM dbo.MenuCategories WHERE ProfileId = @ProfileId) THEN 1 ELSE 0 END");
            }
            if (tbl.HasMenuItems) {
                parts.push("CASE WHEN EXISTS (SELECT TOP 1 1 FROM dbo.MenuItems WHERE ProfileId = @ProfileId) THEN 1 ELSE 0 END");
            }
            const dataRes = await checkReq
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`SELECT (${parts.join(" + ")}) AS TotalFlag`);
            if (Number(dataRes.recordset[0]?.TotalFlag || 0) > 0) {
                throw createHttpError(
                    409,
                    "Không thể chuyển đổi loại hình kinh doanh vì cửa hàng đã có dữ liệu Thực đơn hiện hữu. Dữ liệu hiện tại được giữ nguyên.",
                    "businessType",
                    "BUSINESS_TYPE_TRANSITION_BLOCKED"
                );
            }
        }
    }

    if (removedModules.includes("table_reservation")) {
        const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
        const tblRes = await req.query(`
            SELECT
                CASE WHEN OBJECT_ID(N'dbo.RestaurantTables', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasTables,
                CASE WHEN OBJECT_ID(N'dbo.TableReservations', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasReservations
        `);
        const tbl = tblRes.recordset[0] || {};
        if (tbl.HasTables || tbl.HasReservations) {
            const checkReq = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
            const parts = [];
            if (tbl.HasTables) {
                parts.push("CASE WHEN EXISTS (SELECT TOP 1 1 FROM dbo.RestaurantTables WHERE ProfileId = @ProfileId) THEN 1 ELSE 0 END");
            }
            if (tbl.HasReservations) {
                parts.push("CASE WHEN EXISTS (SELECT TOP 1 1 FROM dbo.TableReservations WHERE ProfileId = @ProfileId) THEN 1 ELSE 0 END");
            }
            const dataRes = await checkReq
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`SELECT (${parts.join(" + ")}) AS TotalFlag`);
            if (Number(dataRes.recordset[0]?.TotalFlag || 0) > 0) {
                throw createHttpError(
                    409,
                    "Không thể chuyển đổi loại hình kinh doanh vì cửa hàng đã có dữ liệu Bàn hoặc Đặt bàn hiện hữu. Dữ liệu hiện tại được giữ nguyên.",
                    "businessType",
                    "BUSINESS_TYPE_TRANSITION_BLOCKED"
                );
            }
        }
    }
};

const syncProfileModules = async (runner, profileId, enabledModules) => {
    for (const moduleKey of VALID_MODULE_KEYS) {
        const isEnabled = enabledModules.includes(moduleKey) ? 1 : 0;
        const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
        await req
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("ModuleKey", sql.VarChar(50), moduleKey)
            .input("IsEnabled", sql.Bit, isEnabled)
            .query(`
                UPDATE dbo.ProfileModules
                SET IsEnabled = @IsEnabled,
                    UpdatedAt = SYSUTCDATETIME()
                WHERE ProfileId = @ProfileId AND ModuleKey = @ModuleKey;

                IF @@ROWCOUNT = 0
                BEGIN
                    INSERT INTO dbo.ProfileModules (ProfileId, ModuleKey, IsEnabled)
                    VALUES (@ProfileId, @ModuleKey, @IsEnabled);
                END;
            `);
    }
    return enabledModules.map((key) => ({ ModuleKey: key, IsEnabled: true }));
};

const normalizeOptionalString = (value) => {
    if (typeof value !== "string") {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
};

const createProfile = async (accountId, userRole, payload) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được tạo Profile.");
    }

    const normalizedSlug = payload.slug.trim().toLowerCase();
    const trimmedShopName = payload.shopName.trim();
    const themeColor = normalizeOptionalString(payload.themeColor) || "pink";

    const btCheck = validateBusinessTypeAndModules(
        payload.businessType,
        payload.enabledModules,
        DEFAULT_BUSINESS_TYPE
    );
    if (!btCheck.valid) {
        throw createHttpError(400, btCheck.message, btCheck.field);
    }

    const pool = await getPool();
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    if ((!schema.hasBusinessType || !schema.hasProfileModules) && btCheck.businessType !== DEFAULT_BUSINESS_TYPE) {
        throw createHttpError(
            503,
            "Cơ sở dữ liệu chưa chạy migration Phase 18 Group 1 cho loại hình đa ngành.",
            "businessType",
            "SERVICE_UNAVAILABLE"
        );
    }

    const existingSlug = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query("SELECT Id FROM dbo.Profiles WHERE LOWER(Slug) = @Slug");

    if (existingSlug.recordset.length > 0) {
        throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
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

        const insertCols = [
            "AccountId", "Slug", "ShopName", "Bio", "AvatarUrl",
            "Address", "Phone", "ZaloUrl", "FacebookUrl", "ThemeColor"
        ];
        const insertVals = [
            "@AccountId", "@Slug", "@ShopName", "@Bio", "@AvatarUrl",
            "@Address", "@Phone", "@ZaloUrl", "@FacebookUrl", "@ThemeColor"
        ];
        const outputCols = [
            "INSERTED.Id", "INSERTED.AccountId", "INSERTED.Slug", "INSERTED.ShopName",
            "INSERTED.Bio", "INSERTED.AvatarUrl", "INSERTED.Address", "INSERTED.Phone",
            "INSERTED.ZaloUrl", "INSERTED.FacebookUrl", "INSERTED.ThemeColor",
            "INSERTED.IsPro", "INSERTED.CreatedAt"
        ];
        if (schema.hasBusinessType) {
            insertCols.push("BusinessType");
            insertVals.push("@BusinessType");
            outputCols.push("INSERTED.BusinessType");
        }
        const coverImageUrl = normalizeOptionalString(payload.coverImageUrl);
        const publicEmail = normalizeOptionalString(payload.publicEmail);
        const instagramUrl = normalizeOptionalString(payload.instagramUrl);
        const tiktokUrl = normalizeOptionalString(payload.tiktokUrl);
        const websiteUrl = normalizeOptionalString(payload.websiteUrl);
        const avatarUrl = normalizeOptionalString(payload.avatarUrl);

        await verifyImageUrlOwnership(pool, null, avatarUrl, "avatarUrl");
        await verifyImageUrlOwnership(pool, null, coverImageUrl, "coverImageUrl");

        if (
            !schema.hasCoreBioExtensions &&
            (coverImageUrl || publicEmail || instagramUrl || tiktokUrl || websiteUrl)
        ) {
            throw createHttpError(
                503,
                "Cơ sở dữ liệu chưa chạy migration Phase 22 Group 2 cho thông tin Bio mở rộng.",
                "coverImageUrl",
                "SERVICE_UNAVAILABLE"
            );
        }

        if (schema.hasCoreBioExtensions) {
            insertCols.push("CoverImageUrl", "PublicEmail", "InstagramUrl", "TikTokUrl", "WebsiteUrl");
            insertVals.push("@CoverImageUrl", "@PublicEmail", "@InstagramUrl", "@TikTokUrl", "@WebsiteUrl");
            outputCols.push(
                "INSERTED.CoverImageUrl",
                "INSERTED.PublicEmail",
                "INSERTED.InstagramUrl",
                "INSERTED.TikTokUrl",
                "INSERTED.WebsiteUrl"
            );
        }
        const onboardingFields = resolveOnboardingFields(payload, "completed", null);
        if (schema.hasOnboardingTracking) {
            insertCols.push("OnboardingStatus", "OnboardingStep");
            insertVals.push("@OnboardingStatus", "@OnboardingStep");
            outputCols.push("INSERTED.OnboardingStatus", "INSERTED.OnboardingStep");
        }

        const insertReq = getRequest()
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("ShopName", sql.NVarChar(200), trimmedShopName)
            .input("Bio", sql.NVarChar(1000), normalizeOptionalString(payload.bio))
            .input("AvatarUrl", sql.NVarChar(500), avatarUrl)
            .input("Address", sql.NVarChar(500), normalizeOptionalString(payload.address))
            .input("Phone", sql.VarChar(20), normalizeOptionalString(payload.phone))
            .input("ZaloUrl", sql.NVarChar(500), normalizeOptionalString(payload.zaloUrl))
            .input("FacebookUrl", sql.NVarChar(500), normalizeOptionalString(payload.facebookUrl))
            .input("ThemeColor", sql.VarChar(30), themeColor);

        if (schema.hasBusinessType) {
            insertReq.input("BusinessType", sql.VarChar(30), btCheck.businessType);
        }
        if (schema.hasCoreBioExtensions) {
            insertReq
                .input("CoverImageUrl", sql.NVarChar(500), coverImageUrl)
                .input("PublicEmail", sql.NVarChar(255), publicEmail)
                .input("InstagramUrl", sql.NVarChar(500), instagramUrl)
                .input("TikTokUrl", sql.NVarChar(500), tiktokUrl)
                .input("WebsiteUrl", sql.NVarChar(500), websiteUrl);
        }
        if (schema.hasOnboardingTracking) {
            insertReq
                .input("OnboardingStatus", sql.VarChar(20), onboardingFields.onboardingStatus)
                .input("OnboardingStep", sql.TinyInt, onboardingFields.onboardingStep);
        }

        const insertResult = await insertReq.query(`
            INSERT INTO dbo.Profiles (${insertCols.join(", ")})
            OUTPUT ${outputCols.join(", ")}
            VALUES (${insertVals.join(", ")})
        `);

        const createdProfile = insertResult.recordset[0];
        const syncedRows = schema.hasProfileModules
            ? await syncProfileModules(transaction || pool, createdProfile.Id, btCheck.enabledModules)
            : null;

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatProfileResponse(createdProfile, syncedRows);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        if (error.number === 2627 || error.number === 2601) {
            throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
        }
        throw error;
    }
};

const getMyProfile = async (accountId) => {
    const pool = await getPool();
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    const result = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id,
                AccountId,
                Slug,
                ShopName,
                Bio,
                AvatarUrl,
                Address,
                Phone,
                ZaloUrl,
                FacebookUrl,
                ThemeColor,
                IsPro,
                ${schema.hasBusinessType ? "BusinessType," : ""}
                ${schema.hasCoreBioExtensions ? "CoverImageUrl, PublicEmail, InstagramUrl, TikTokUrl, WebsiteUrl," : ""}
                CreatedAt
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cho tài khoản này.");
    }

    const profileRow = result.recordset[0];
    const moduleRows = await fetchProfileModuleRows(pool, profileRow.Id, schema);
    return formatProfileResponse(profileRow, moduleRows);
};

const updateMyProfile = async (accountId, userRole, payload) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được cập nhật Profile.");
    }

    const normalizedSlug = payload.slug.trim().toLowerCase();
    const trimmedShopName = payload.shopName.trim();
    const themeColor = normalizeOptionalString(payload.themeColor) || "pink";

    const pool = await getPool();
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    const existingAccountProfile = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`SELECT Id${schema.hasBusinessType ? ", BusinessType" : ""} FROM dbo.Profiles WHERE AccountId = @AccountId`);

    if (existingAccountProfile.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cho tài khoản này.");
    }

    const currentProfile = existingAccountProfile.recordset[0];
    const currentBusinessType = normalizeBusinessType(currentProfile.BusinessType);
    const shouldSyncModules =
        payload.businessType !== undefined || payload.enabledModules !== undefined;

    let nextBusinessType = currentBusinessType;
    let nextEnabledModules = null;

    if (shouldSyncModules) {
        const btCheck = validateBusinessTypeAndModules(
            payload.businessType,
            payload.enabledModules,
            currentBusinessType
        );
        if (!btCheck.valid) {
            throw createHttpError(400, btCheck.message, btCheck.field);
        }
        nextBusinessType = btCheck.businessType;
        nextEnabledModules = btCheck.enabledModules;

        if ((!schema.hasBusinessType || !schema.hasProfileModules) && nextBusinessType !== currentBusinessType) {
            throw createHttpError(
                503,
                "Cơ sở dữ liệu chưa chạy migration Phase 18 Group 1 cho loại hình đa ngành.",
                "businessType",
                "SERVICE_UNAVAILABLE"
            );
        }

        await checkBusinessTypeTransitionAllowed(
            pool,
            currentProfile.Id,
            currentBusinessType,
            nextBusinessType
        );
    }

    const existingSlug = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query("SELECT Id FROM dbo.Profiles WHERE LOWER(Slug) = @Slug AND AccountId <> @AccountId");

    if (existingSlug.recordset.length > 0) {
        throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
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

        const avatarUrl = normalizeOptionalString(payload.avatarUrl);
        const coverImageUrl = normalizeOptionalString(payload.coverImageUrl);
        const publicEmail = normalizeOptionalString(payload.publicEmail);
        const instagramUrl = normalizeOptionalString(payload.instagramUrl);
        const tiktokUrl = normalizeOptionalString(payload.tiktokUrl);
        const websiteUrl = normalizeOptionalString(payload.websiteUrl);

        await verifyImageUrlOwnership(pool, existingAccountProfile.recordset[0].Id, avatarUrl, "avatarUrl");
        await verifyImageUrlOwnership(pool, existingAccountProfile.recordset[0].Id, coverImageUrl, "coverImageUrl");

        if (
            !schema.hasCoreBioExtensions &&
            (coverImageUrl || publicEmail || instagramUrl || tiktokUrl || websiteUrl)
        ) {
            throw createHttpError(
                503,
                "Cơ sở dữ liệu chưa chạy migration Phase 22 Group 2 cho thông tin Bio mở rộng.",
                "coverImageUrl",
                "SERVICE_UNAVAILABLE"
            );
        }

        const updateReq = getRequest()
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("ShopName", sql.NVarChar(200), trimmedShopName)
            .input("Bio", sql.NVarChar(1000), normalizeOptionalString(payload.bio))
            .input("AvatarUrl", sql.NVarChar(500), avatarUrl)
            .input("Address", sql.NVarChar(500), normalizeOptionalString(payload.address))
            .input("Phone", sql.VarChar(20), normalizeOptionalString(payload.phone))
            .input("ZaloUrl", sql.NVarChar(500), normalizeOptionalString(payload.zaloUrl))
            .input("FacebookUrl", sql.NVarChar(500), normalizeOptionalString(payload.facebookUrl))
            .input("ThemeColor", sql.VarChar(30), themeColor);

        if (schema.hasBusinessType) {
            updateReq.input("BusinessType", sql.VarChar(30), nextBusinessType);
        }
        if (schema.hasCoreBioExtensions) {
            updateReq
                .input("CoverImageUrl", sql.NVarChar(500), coverImageUrl)
                .input("PublicEmail", sql.NVarChar(255), publicEmail)
                .input("InstagramUrl", sql.NVarChar(500), instagramUrl)
                .input("TikTokUrl", sql.NVarChar(500), tiktokUrl)
                .input("WebsiteUrl", sql.NVarChar(500), websiteUrl);
        }
        const nextOnboarding = resolveOnboardingFields(
            payload,
            currentProfile.OnboardingStatus || "completed",
            currentProfile.OnboardingStep ?? null
        );
        if (schema.hasOnboardingTracking) {
            updateReq
                .input("OnboardingStatus", sql.VarChar(20), nextOnboarding.onboardingStatus)
                .input("OnboardingStep", sql.TinyInt, nextOnboarding.onboardingStep);
        }

        const updateResult = await updateReq.query(`
                UPDATE dbo.Profiles
                SET
                    Slug = @Slug,
                    ShopName = @ShopName,
                    Bio = @Bio,
                    AvatarUrl = @AvatarUrl,
                    Address = @Address,
                    Phone = @Phone,
                    ZaloUrl = @ZaloUrl,
                    FacebookUrl = @FacebookUrl,
                    ThemeColor = @ThemeColor
                    ${schema.hasBusinessType ? ", BusinessType = @BusinessType" : ""}
                    ${schema.hasCoreBioExtensions ? ", CoverImageUrl = @CoverImageUrl, PublicEmail = @PublicEmail, InstagramUrl = @InstagramUrl, TikTokUrl = @TikTokUrl, WebsiteUrl = @WebsiteUrl" : ""}
                    ${schema.hasOnboardingTracking ? ", OnboardingStatus = @OnboardingStatus, OnboardingStep = @OnboardingStep" : ""}
                OUTPUT
                    INSERTED.Id,
                    INSERTED.AccountId,
                    INSERTED.Slug,
                    INSERTED.ShopName,
                    INSERTED.Bio,
                    INSERTED.AvatarUrl,
                    INSERTED.Address,
                    INSERTED.Phone,
                    INSERTED.ZaloUrl,
                    INSERTED.FacebookUrl,
                    INSERTED.ThemeColor,
                    INSERTED.IsPro,
                    ${schema.hasBusinessType ? "INSERTED.BusinessType," : ""}
                    ${schema.hasCoreBioExtensions ? "INSERTED.CoverImageUrl, INSERTED.PublicEmail, INSERTED.InstagramUrl, INSERTED.TikTokUrl, INSERTED.WebsiteUrl," : ""}
                    ${schema.hasOnboardingTracking ? "INSERTED.OnboardingStatus, INSERTED.OnboardingStep," : ""}
                    INSERTED.CreatedAt
                WHERE AccountId = @AccountId
            `);

        const updatedRow = updateResult.recordset[0];
        const moduleRows =
            schema.hasProfileModules && shouldSyncModules
                ? await syncProfileModules(transaction || pool, updatedRow.Id, nextEnabledModules)
                : await fetchProfileModuleRows(transaction || pool, updatedRow.Id, schema);

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatProfileResponse(updatedRow, moduleRows);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        if (error.number === 2627 || error.number === 2601) {
            throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
        }
        throw error;
    }
};

const updateMyBusinessModules = async (accountId, userRole, payload = {}) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được cấu hình module.");
    }

    const pool = await getPool();
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    if (!schema.hasBusinessType || !schema.hasProfileModules) {
        throw createHttpError(
            503,
            "Cơ sở dữ liệu chưa chạy migration Phase 18 Group 1 cho cấu hình module.",
            "businessType",
            "SERVICE_UNAVAILABLE"
        );
    }

    const existingRes = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id, AccountId, Slug, ShopName, Bio, AvatarUrl,
                Address, Phone, ZaloUrl, FacebookUrl, ThemeColor,
                IsPro, BusinessType, CreatedAt
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (existingRes.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cho tài khoản này.");
    }

    const profileRow = existingRes.recordset[0];
    const currentBusinessType = normalizeBusinessType(profileRow.BusinessType);
    const btCheck = validateBusinessTypeAndModules(
        payload.businessType,
        payload.enabledModules,
        currentBusinessType
    );
    if (!btCheck.valid) {
        throw createHttpError(400, btCheck.message, btCheck.field);
    }

    await checkBusinessTypeTransitionAllowed(
        pool,
        profileRow.Id,
        currentBusinessType,
        btCheck.businessType
    );

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const updatedRes = await getRequest()
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("BusinessType", sql.VarChar(30), btCheck.businessType)
            .query(`
                UPDATE dbo.Profiles
                SET BusinessType = @BusinessType
                OUTPUT
                    INSERTED.Id, INSERTED.AccountId, INSERTED.Slug, INSERTED.ShopName,
                    INSERTED.Bio, INSERTED.AvatarUrl, INSERTED.Address, INSERTED.Phone,
                    INSERTED.ZaloUrl, INSERTED.FacebookUrl, INSERTED.ThemeColor,
                    INSERTED.IsPro, INSERTED.BusinessType, INSERTED.CreatedAt
                WHERE AccountId = @AccountId
            `);

        const updatedRow = updatedRes.recordset[0];
        const syncedRows = await syncProfileModules(
            transaction || pool,
            updatedRow.Id,
            btCheck.enabledModules
        );

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatProfileResponse(updatedRow, syncedRows);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        throw error;
    }
};

const getBusinessMetadata = () => getBusinessCatalogMetadata();

const checkSlugAvailability = async (rawSlug, excludeAccountId = null) => {
    const normalizedSlug = rawSlug.trim().toLowerCase();
    if (!normalizedSlug || normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
        throw createHttpError(
            400,
            "Slug chỉ được chứa chữ thường, số và dấu gạch ngang (ví dụ: lan-nail-spa).",
            "slug"
        );
    }

    const pool = await getPool();
    const request = pool.request().input("Slug", sql.VarChar(100), normalizedSlug);

    let query = "SELECT TOP 1 1 AS found FROM dbo.Profiles WHERE LOWER(Slug) = @Slug";
    if (excludeAccountId) {
        request.input("ExcludeAccountId", sql.UniqueIdentifier, excludeAccountId);
        query += " AND AccountId <> @ExcludeAccountId";
    }

    const result = await request.query(query);

    return {
        available: result.recordset.length === 0,
        slug: normalizedSlug
    };
};

const listMyProfiles = async (accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(
            403,
            "Chỉ tài khoản chủ tiệm (owner) mới có quyền xem danh sách cửa hàng.",
            null,
            "PROFILE_ACCESS_DENIED"
        );
    }

    const pool = await getPool();
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    const result = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id,
                AccountId,
                Slug,
                ShopName,
                Bio,
                AvatarUrl,
                Address,
                Phone,
                ZaloUrl,
                FacebookUrl,
                ThemeColor,
                IsPro,
                ${schema.hasBusinessType ? "BusinessType," : ""}
                ${schema.hasCoreBioExtensions ? "CoverImageUrl, PublicEmail, InstagramUrl, TikTokUrl, WebsiteUrl," : ""}
                ${schema.hasOnboardingTracking ? "OnboardingStatus, OnboardingStep," : ""}
                CreatedAt
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
            ORDER BY CreatedAt ASC, Id ASC
        `);

    const profiles = [];
    for (const row of result.recordset) {
        const moduleRows = await fetchProfileModuleRows(pool, row.Id, schema);
        profiles.push(formatProfileResponse(row, moduleRows));
    }
    return profiles;
};

const fetchFullProfileRowById = async (pool, accountId, profileId, schema) => {
    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, profileId)
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id,
                AccountId,
                Slug,
                ShopName,
                Bio,
                AvatarUrl,
                Address,
                Phone,
                ZaloUrl,
                FacebookUrl,
                ThemeColor,
                IsPro,
                ${schema.hasBusinessType ? "BusinessType," : ""}
                ${schema.hasCoreBioExtensions ? "CoverImageUrl, PublicEmail, InstagramUrl, TikTokUrl, WebsiteUrl," : ""}
                ${schema.hasOnboardingTracking ? "OnboardingStatus, OnboardingStep," : ""}
                CreatedAt
            FROM dbo.Profiles
            WHERE Id = @Id AND AccountId = @AccountId
        `);
    return result.recordset[0] || null;
};

const getProfileById = async (accountId, userRole, profileId) => {
    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, profileId);
    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const profileRow = await fetchFullProfileRowById(pool, accountId, context.profileId, schema);

    if (!profileRow) {
        throw createHttpError(
            404,
            "Không tìm thấy hồ sơ cửa hàng hoặc bạn không có quyền truy cập.",
            "profileId",
            "PROFILE_NOT_FOUND"
        );
    }

    const moduleRows = await fetchProfileModuleRows(pool, profileRow.Id, schema);
    return formatProfileResponse(profileRow, moduleRows);
};

const updateProfileById = async (accountId, userRole, profileId, payload) => {
    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, profileId);
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    const currentProfile = await fetchFullProfileRowById(pool, accountId, context.profileId, schema);
    if (!currentProfile) {
        throw createHttpError(
            404,
            "Không tìm thấy hồ sơ cửa hàng hoặc bạn không có quyền truy cập.",
            "profileId",
            "PROFILE_NOT_FOUND"
        );
    }

    const normalizedSlug = payload.slug.trim().toLowerCase();
    const trimmedShopName = payload.shopName.trim();
    const themeColor = normalizeOptionalString(payload.themeColor) || "pink";
    const currentBusinessType = normalizeBusinessType(currentProfile.BusinessType);
    const shouldSyncModules =
        payload.businessType !== undefined || payload.enabledModules !== undefined;

    let nextBusinessType = currentBusinessType;
    let nextEnabledModules = null;

    if (shouldSyncModules) {
        const btCheck = validateBusinessTypeAndModules(
            payload.businessType,
            payload.enabledModules,
            currentBusinessType
        );
        if (!btCheck.valid) {
            throw createHttpError(400, btCheck.message, btCheck.field);
        }
        nextBusinessType = btCheck.businessType;
        nextEnabledModules = btCheck.enabledModules;

        if ((!schema.hasBusinessType || !schema.hasProfileModules) && nextBusinessType !== currentBusinessType) {
            throw createHttpError(
                503,
                "Cơ sở dữ liệu chưa chạy migration Phase 18 Group 1 cho loại hình đa ngành.",
                "businessType",
                "SERVICE_UNAVAILABLE"
            );
        }

        await checkBusinessTypeTransitionAllowed(
            pool,
            currentProfile.Id,
            currentBusinessType,
            nextBusinessType
        );
    }

    const existingSlug = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .input("ProfileId", sql.UniqueIdentifier, currentProfile.Id)
        .query("SELECT Id FROM dbo.Profiles WHERE LOWER(Slug) = @Slug AND Id <> @ProfileId");

    if (existingSlug.recordset.length > 0) {
        throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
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

        const avatarUrl = normalizeOptionalString(payload.avatarUrl);
        const coverImageUrl = normalizeOptionalString(payload.coverImageUrl);
        const publicEmail = normalizeOptionalString(payload.publicEmail);
        const instagramUrl = normalizeOptionalString(payload.instagramUrl);
        const tiktokUrl = normalizeOptionalString(payload.tiktokUrl);
        const websiteUrl = normalizeOptionalString(payload.websiteUrl);

        await verifyImageUrlOwnership(pool, currentProfile.Id, avatarUrl, "avatarUrl");
        await verifyImageUrlOwnership(pool, currentProfile.Id, coverImageUrl, "coverImageUrl");

        if (
            !schema.hasCoreBioExtensions &&
            (coverImageUrl || publicEmail || instagramUrl || tiktokUrl || websiteUrl)
        ) {
            throw createHttpError(
                503,
                "Cơ sở dữ liệu chưa chạy migration Phase 22 Group 2 cho thông tin Bio mở rộng.",
                "coverImageUrl",
                "SERVICE_UNAVAILABLE"
            );
        }

        const updateReq = getRequest()
            .input("Id", sql.UniqueIdentifier, currentProfile.Id)
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("ShopName", sql.NVarChar(200), trimmedShopName)
            .input("Bio", sql.NVarChar(1000), normalizeOptionalString(payload.bio))
            .input("AvatarUrl", sql.NVarChar(500), avatarUrl)
            .input("Address", sql.NVarChar(500), normalizeOptionalString(payload.address))
            .input("Phone", sql.VarChar(20), normalizeOptionalString(payload.phone))
            .input("ZaloUrl", sql.NVarChar(500), normalizeOptionalString(payload.zaloUrl))
            .input("FacebookUrl", sql.NVarChar(500), normalizeOptionalString(payload.facebookUrl))
            .input("ThemeColor", sql.VarChar(30), themeColor);

        if (schema.hasBusinessType) {
            updateReq.input("BusinessType", sql.VarChar(30), nextBusinessType);
        }
        if (schema.hasCoreBioExtensions) {
            updateReq
                .input("CoverImageUrl", sql.NVarChar(500), coverImageUrl)
                .input("PublicEmail", sql.NVarChar(255), publicEmail)
                .input("InstagramUrl", sql.NVarChar(500), instagramUrl)
                .input("TikTokUrl", sql.NVarChar(500), tiktokUrl)
                .input("WebsiteUrl", sql.NVarChar(500), websiteUrl);
        }
        const nextOnboarding = resolveOnboardingFields(
            payload,
            currentProfile.OnboardingStatus || "completed",
            currentProfile.OnboardingStep ?? null
        );
        if (schema.hasOnboardingTracking) {
            updateReq
                .input("OnboardingStatus", sql.VarChar(20), nextOnboarding.onboardingStatus)
                .input("OnboardingStep", sql.TinyInt, nextOnboarding.onboardingStep);
        }

        const updateResult = await updateReq.query(`
                UPDATE dbo.Profiles
                SET
                    Slug = @Slug,
                    ShopName = @ShopName,
                    Bio = @Bio,
                    AvatarUrl = @AvatarUrl,
                    Address = @Address,
                    Phone = @Phone,
                    ZaloUrl = @ZaloUrl,
                    FacebookUrl = @FacebookUrl,
                    ThemeColor = @ThemeColor
                    ${schema.hasBusinessType ? ", BusinessType = @BusinessType" : ""}
                    ${schema.hasCoreBioExtensions ? ", CoverImageUrl = @CoverImageUrl, PublicEmail = @PublicEmail, InstagramUrl = @InstagramUrl, TikTokUrl = @TikTokUrl, WebsiteUrl = @WebsiteUrl" : ""}
                    ${schema.hasOnboardingTracking ? ", OnboardingStatus = @OnboardingStatus, OnboardingStep = @OnboardingStep" : ""}
                OUTPUT
                    INSERTED.Id,
                    INSERTED.AccountId,
                    INSERTED.Slug,
                    INSERTED.ShopName,
                    INSERTED.Bio,
                    INSERTED.AvatarUrl,
                    INSERTED.Address,
                    INSERTED.Phone,
                    INSERTED.ZaloUrl,
                    INSERTED.FacebookUrl,
                    INSERTED.ThemeColor,
                    INSERTED.IsPro,
                    ${schema.hasBusinessType ? "INSERTED.BusinessType," : ""}
                    ${schema.hasCoreBioExtensions ? "INSERTED.CoverImageUrl, INSERTED.PublicEmail, INSERTED.InstagramUrl, INSERTED.TikTokUrl, INSERTED.WebsiteUrl," : ""}
                    ${schema.hasOnboardingTracking ? "INSERTED.OnboardingStatus, INSERTED.OnboardingStep," : ""}
                    INSERTED.CreatedAt
                WHERE Id = @Id AND AccountId = @AccountId
            `);

        const updatedRow = updateResult.recordset[0];
        const moduleRows =
            schema.hasProfileModules && shouldSyncModules
                ? await syncProfileModules(transaction || pool, updatedRow.Id, nextEnabledModules)
                : await fetchProfileModuleRows(transaction || pool, updatedRow.Id, schema);

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatProfileResponse(updatedRow, moduleRows);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        if (error.number === 2627 || error.number === 2601) {
            throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
        }
        throw error;
    }
};

const updateProfileModulesById = async (accountId, userRole, profileId, payload = {}) => {
    const pool = await getPool();
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, profileId);
    const schema = await getMultiBusinessSchemaCapabilities(pool);

    if (!schema.hasBusinessType || !schema.hasProfileModules) {
        throw createHttpError(
            503,
            "Cơ sở dữ liệu chưa chạy migration Phase 18 Group 1 cho cấu hình module.",
            "businessType",
            "SERVICE_UNAVAILABLE"
        );
    }

    const profileRow = await fetchFullProfileRowById(pool, accountId, context.profileId, schema);
    if (!profileRow) {
        throw createHttpError(
            404,
            "Không tìm thấy hồ sơ cửa hàng hoặc bạn không có quyền truy cập.",
            "profileId",
            "PROFILE_NOT_FOUND"
        );
    }

    const currentBusinessType = normalizeBusinessType(profileRow.BusinessType);
    const btCheck = validateBusinessTypeAndModules(
        payload.businessType,
        payload.enabledModules,
        currentBusinessType
    );
    if (!btCheck.valid) {
        throw createHttpError(400, btCheck.message, btCheck.field);
    }

    await checkBusinessTypeTransitionAllowed(
        pool,
        profileRow.Id,
        currentBusinessType,
        btCheck.businessType
    );

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const updatedRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, profileRow.Id)
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .input("BusinessType", sql.VarChar(30), btCheck.businessType)
            .query(`
                UPDATE dbo.Profiles
                SET BusinessType = @BusinessType
                OUTPUT
                    INSERTED.Id, INSERTED.AccountId, INSERTED.Slug, INSERTED.ShopName,
                    INSERTED.Bio, INSERTED.AvatarUrl, INSERTED.Address, INSERTED.Phone,
                    INSERTED.ZaloUrl, INSERTED.FacebookUrl, INSERTED.ThemeColor,
                    INSERTED.IsPro, INSERTED.BusinessType, INSERTED.CreatedAt
                WHERE Id = @Id AND AccountId = @AccountId
            `);

        const updatedRow = updatedRes.recordset[0];
        const syncedRows = await syncProfileModules(
            transaction || pool,
            updatedRow.Id,
            btCheck.enabledModules
        );

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatProfileResponse(updatedRow, syncedRows);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        throw error;
    }
};

module.exports = {
    createProfile,
    listMyProfiles,
    getMyProfile,
    getProfileById,
    updateMyProfile,
    updateProfileById,
    updateMyBusinessModules,
    updateProfileModulesById,
    getBusinessMetadata,
    checkSlugAvailability,
    formatProfileResponse,
    fetchProfileModuleRows,
    getMultiBusinessSchemaCapabilities,
    syncProfileModules
};
