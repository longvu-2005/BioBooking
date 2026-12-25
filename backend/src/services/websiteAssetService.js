const crypto = require("crypto");
const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");
const { ensureWebsiteSiteForProfile } = require("../website/assets/assetReferenceHelper");
const { getStorageAdapter } = require("../website/storage");
const { validateUploadedImageFile } = require("../website/assets/assetValidation");
const { isAssetReferencedInDocuments, extractReferencedAssetIds, normalizeUuid } = require("../website/assets/assetReferenceScanner");
const { signAssetAccessToken, verifyAssetAccessToken } = require("../website/assets/assetTokenUtils");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createHttpError(statusCode, message, field = null, appCode = null) {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) error.field = field;
    if (appCode) error.appCode = appCode;
    return error;
}

async function getOwnerProfile(pool, accountId, userRole, requestedProfileId = null) {
    const context = await resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId);
    return {
        Id: context.profileId,
        ShopName: context.profile.shopName
    };
}

async function getSiteByProfileId(pool, profileId) {
    const res = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("SELECT Id, ProfileId, SiteName, Status FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId");

    return res.recordset[0] || null;
}

function buildOwnerAssetUrl(assetId, siteId) {
    const token = signAssetAccessToken({ assetId, siteId });
    return `/api/website/assets/${String(assetId).toLowerCase()}/file?token=${encodeURIComponent(token)}`;
}

function formatAssetMetadata(row) {
    const id = String(row.Id).toLowerCase();
    const siteId = String(row.SiteId).toLowerCase();
    return {
        id,
        assetId: id,
        siteId,
        fileName: row.FileName,
        mimeType: row.MimeType,
        size: Number(row.FileSize),
        url: buildOwnerAssetUrl(id, siteId),
        createdAt: row.CreatedAt
    };
}

async function uploadAsset(accountId, userRole, uploadedFile, deps = {}, requestedProfileId = null) {
    const pool = await (deps.getPool ? deps.getPool() : getPool());
    const profile = await getOwnerProfile(
        pool,
        accountId,
        userRole,
        requestedProfileId ?? deps?.profileId ?? null
    );
    let site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        site = await ensureWebsiteSiteForProfile(pool, profile.Id, profile.ShopName);
    }

    const validated = validateUploadedImageFile(uploadedFile);
    const assetId = (deps.uuidGenerator ? deps.uuidGenerator() : crypto.randomUUID()).toLowerCase();
    const adapter = deps.storageAdapter || getStorageAdapter();

    let saved = null;
    try {
        saved = await adapter.save(uploadedFile.buffer, {
            prefix: `sites/${String(site.Id).toLowerCase()}/assets`,
            mimeType: validated.mimeType,
            extension: validated.extension
        });
    } catch (storageErr) {
        if (storageErr?.isOperational) {
            throw createHttpError(storageErr.statusCode || 500, "Không thể lưu tệp ảnh vào bộ nhớ.");
        }
        throw createHttpError(500, "Lỗi hệ thống khi lưu tệp ảnh.");
    }

    try {
        const insertRes = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, assetId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .input("FileName", sql.NVarChar(255), validated.displayFileName)
            .input("MimeType", sql.VarChar(100), validated.mimeType)
            .input("FileSize", sql.Int, validated.size)
            .input("StorageKey", sql.NVarChar(255), saved.storageKey)
            .input("PublicUrl", sql.NVarChar(500), null)
            .query(`
                INSERT INTO dbo.WebsiteAssets (
                    Id, SiteId, FileName, MimeType, FileSize, StorageKey, PublicUrl, IsDeleted
                )
                OUTPUT
                    INSERTED.Id, INSERTED.SiteId, INSERTED.FileName,
                    INSERTED.MimeType, INSERTED.FileSize, INSERTED.CreatedAt
                VALUES (
                    @Id, @SiteId, @FileName, @MimeType, @FileSize, @StorageKey, @PublicUrl, 0
                )
            `);

        return formatAssetMetadata(insertRes.recordset[0]);
    } catch (dbError) {
        // Rollback orphaned storage object when DB insert fails
        try {
            await adapter.delete(saved.storageKey);
        } catch (rollbackError) {
            console.error("Asset storage rollback failed after DB insert error", {
                assetId,
                siteId: site.Id,
                storageKey: saved.storageKey,
                rollbackMessage: rollbackError?.message
            });
        }
        if (dbError?.isOperational) throw dbError;
        throw createHttpError(500, "Không thể lưu thông tin ảnh vào cơ sở dữ liệu.");
    }
}

async function listAssets(accountId, userRole, query = {}, deps = {}, requestedProfileId = null) {
    const pool = await (deps.getPool ? deps.getPool() : getPool());
    const profile = await getOwnerProfile(
        pool,
        accountId,
        userRole,
        requestedProfileId ?? deps?.profileId ?? null
    );
    const site = await getSiteByProfileId(pool, profile.Id);

    const parsedPage = query.page !== undefined ? Number(query.page) : 1;
    const parsedLimit = query.limit !== undefined ? Number(query.limit) : 20;
    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const limit = Number.isInteger(parsedLimit) && parsedLimit >= 1 ? Math.min(parsedLimit, 50) : 20;
    const offset = (page - 1) * limit;

    const mimeType =
        typeof query.mimeType === "string" && query.mimeType.trim()
            ? query.mimeType.trim().toLowerCase()
            : null;

    if (mimeType && !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
        throw createHttpError(400, "mimeType không hợp lệ.", "mimeType");
    }

    if (!site) {
        return {
            assets: [],
            pagination: {
                page,
                limit,
                total: 0,
                totalPages: 1
            }
        };
    }

    const request = pool
        .request()
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .input("MimeType", sql.VarChar(100), mimeType)
        .input("Offset", sql.Int, offset)
        .input("Limit", sql.Int, limit);

    const [countRes, itemsRes] = await Promise.all([
        pool
            .request()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .input("MimeType", sql.VarChar(100), mimeType)
            .query(`
                SELECT COUNT(*) AS Total
                FROM dbo.WebsiteAssets
                WHERE SiteId = @SiteId
                  AND IsDeleted = 0
                  AND (@MimeType IS NULL OR MimeType = @MimeType)
            `),
        request.query(`
            SELECT Id, SiteId, FileName, MimeType, FileSize, CreatedAt
            FROM dbo.WebsiteAssets
            WHERE SiteId = @SiteId
              AND IsDeleted = 0
              AND (@MimeType IS NULL OR MimeType = @MimeType)
            ORDER BY CreatedAt DESC
            OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY
        `)
    ]);

    const total = Number(countRes.recordset[0]?.Total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
        assets: itemsRes.recordset.map(formatAssetMetadata),
        pagination: {
            page,
            limit,
            total,
            totalPages
        }
    };
}

async function getAssetById(accountId, userRole, assetId, deps = {}, requestedProfileId = null) {
    if (!UUID_REGEX.test(String(assetId || ""))) {
        throw createHttpError(400, "ID ảnh không hợp lệ.");
    }

    const pool = await (deps.getPool ? deps.getPool() : getPool());
    const profile = await getOwnerProfile(
        pool,
        accountId,
        userRole,
        requestedProfileId ?? deps?.profileId ?? null
    );
    const site = await getSiteByProfileId(pool, profile.Id);

    if (!site) {
        throw createHttpError(404, "Website Site chưa được khởi tạo.");
    }

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, assetId)
        .input("SiteId", sql.UniqueIdentifier, site.Id)
        .query(`
            SELECT Id, SiteId, FileName, MimeType, FileSize, CreatedAt
            FROM dbo.WebsiteAssets
            WHERE Id = @Id AND SiteId = @SiteId AND IsDeleted = 0
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy tài nguyên ảnh.");
    }

    return formatAssetMetadata(res.recordset[0]);
}

async function getOwnerAssetFile(assetId, options = {}, deps = {}) {
    if (!UUID_REGEX.test(String(assetId || ""))) {
        throw createHttpError(400, "ID ảnh không hợp lệ.");
    }

    const pool = await (deps.getPool ? deps.getPool() : getPool());
    let siteId = null;

    if (options.token) {
        const decoded = verifyAssetAccessToken(options.token, assetId);
        if (!decoded) {
            throw createHttpError(401, "Token truy cập ảnh không hợp lệ hoặc đã hết hạn.");
        }
        siteId = decoded.siteId;
    } else if (options.accountId) {
        const profile = await getOwnerProfile(
            pool,
            options.accountId,
            options.userRole,
            options.profileId ?? null
        );
        const site = await getSiteByProfileId(pool, profile.Id);
        if (!site) {
            throw createHttpError(404, "Website Site chưa được khởi tạo.");
        }
        siteId = site.Id;
    } else {
        throw createHttpError(401, "Yêu cầu xác thực để xem tài nguyên ảnh.");
    }

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, assetId)
        .input("SiteId", sql.UniqueIdentifier, siteId)
        .query(`
            SELECT Id, SiteId, FileName, MimeType, FileSize, StorageKey
            FROM dbo.WebsiteAssets
            WHERE Id = @Id AND SiteId = @SiteId AND IsDeleted = 0
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy tài nguyên ảnh.");
    }

    const row = res.recordset[0];
    const adapter = deps.storageAdapter || getStorageAdapter();

    try {
        const loaded = await adapter.get(row.StorageKey);
        return {
            buffer: loaded.buffer,
            mimeType: row.MimeType,
            fileName: row.FileName,
            size: loaded.size
        };
    } catch (err) {
        if (err?.storageCode === "STORAGE_NOT_FOUND") {
            throw createHttpError(404, "Tệp ảnh không tồn tại trong bộ nhớ.");
        }
        throw createHttpError(500, "Không thể đọc tệp ảnh.");
    }
}

async function getPublicAssetFile(assetId, deps = {}) {
    if (!UUID_REGEX.test(String(assetId || ""))) {
        throw createHttpError(400, "ID ảnh không hợp lệ.");
    }

    const pool = await (deps.getPool ? deps.getPool() : getPool());
    const assetRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, assetId)
        .query(`
            SELECT Id, SiteId, FileName, MimeType, FileSize, StorageKey
            FROM dbo.WebsiteAssets
            WHERE Id = @Id AND IsDeleted = 0
        `);

    if (assetRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy tài nguyên ảnh.");
    }

    const assetRow = assetRes.recordset[0];

    // Only serve assets referenced in at least one Published page of the same Site
    const publishedRes = await pool
        .request()
        .input("SiteId", sql.UniqueIdentifier, assetRow.SiteId)
        .query(`
            SELECT PublishedJson
            FROM dbo.WebsitePages
            WHERE SiteId = @SiteId AND IsPublished = 1 AND PublishedJson IS NOT NULL
        `);

    const publishedDocs = publishedRes.recordset.map((r) => r.PublishedJson);
    let isAllowedPublic = isAssetReferencedInDocuments(assetId, publishedDocs);

    if (!isAllowedPublic) {
        const menuTblRes = await pool
            .request()
            .query("SELECT CASE WHEN OBJECT_ID(N'dbo.MenuItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasMenuItems");
        if (menuTblRes.recordset[0]?.HasMenuItems) {
            const menuRefRes = await pool
                .request()
                .input("AssetId", sql.UniqueIdentifier, assetId)
                .input("SiteId", sql.UniqueIdentifier, assetRow.SiteId)
                .query(`
                    SELECT TOP 1 1 AS Found
                    FROM dbo.MenuItems mi
                    INNER JOIN dbo.WebsiteSites s ON s.ProfileId = mi.ProfileId
                    LEFT JOIN dbo.MenuCategories c ON c.Id = mi.CategoryId AND c.ProfileId = mi.ProfileId
                    WHERE s.Id = @SiteId
                      AND mi.AssetId = @AssetId
                      AND mi.AvailabilityStatus IN ('available', 'sold_out')
                      AND (mi.CategoryId IS NULL OR c.IsActive = 1)
                `);
            isAllowedPublic = menuRefRes.recordset.length > 0;
        }
    }

    if (!isAllowedPublic) {
        const publicAssetPath = `/api/public/assets/${String(assetId).toLowerCase()}`;
        const profSvcRes = await pool
            .request()
            .input("SiteId", sql.UniqueIdentifier, assetRow.SiteId)
            .input("AssetUrl", sql.NVarChar(500), publicAssetPath)
            .query(`
                SELECT
                    CASE WHEN EXISTS (
                        SELECT TOP 1 1
                        FROM dbo.Profiles p
                        INNER JOIN dbo.Accounts a ON a.Id = p.AccountId
                        INNER JOIN dbo.WebsiteSites s ON s.ProfileId = p.Id
                        WHERE s.Id = @SiteId
                          AND a.IsActive = 1
                          AND LOWER(p.AvatarUrl) = @AssetUrl
                    ) THEN 1 ELSE 0 END AS UsedInAvatar,
                    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NOT NULL THEN 1 ELSE 0 END AS HasCover,
                    CASE WHEN EXISTS (
                        SELECT TOP 1 1
                        FROM dbo.Services sv
                        INNER JOIN dbo.WebsiteSites s ON s.ProfileId = sv.ProfileId
                        WHERE s.Id = @SiteId
                          AND sv.IsActive = 1
                          AND LOWER(sv.ImageUrl) = @AssetUrl
                    ) THEN 1 ELSE 0 END AS UsedInServices,
                    CASE WHEN OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasGallery
            `);
        const flags = profSvcRes.recordset[0] || {};
        if (flags.UsedInAvatar || flags.UsedInServices) {
            isAllowedPublic = true;
        }
        if (!isAllowedPublic && flags.HasCover) {
            const coverRes = await pool
                .request()
                .input("SiteId", sql.UniqueIdentifier, assetRow.SiteId)
                .input("AssetUrl", sql.NVarChar(500), publicAssetPath)
                .query(`
                    SELECT TOP 1 1 AS Found
                    FROM dbo.Profiles p
                    INNER JOIN dbo.Accounts a ON a.Id = p.AccountId
                    INNER JOIN dbo.WebsiteSites s ON s.ProfileId = p.Id
                    WHERE s.Id = @SiteId
                      AND a.IsActive = 1
                      AND LOWER(p.CoverImageUrl) = @AssetUrl
                `);
            isAllowedPublic = coverRes.recordset.length > 0;
        }
        if (!isAllowedPublic && flags.HasGallery) {
            const galRes = await pool
                .request()
                .input("SiteId", sql.UniqueIdentifier, assetRow.SiteId)
                .input("AssetId", sql.UniqueIdentifier, assetId)
                .query(`
                    SELECT TOP 1 1 AS Found
                    FROM dbo.ProfileGalleryItems g
                    INNER JOIN dbo.WebsiteSites s ON s.ProfileId = g.ProfileId
                    WHERE s.Id = @SiteId
                      AND g.AssetId = @AssetId
                      AND g.IsActive = 1
                `);
            isAllowedPublic = galRes.recordset.length > 0;
        }
    }

    if (!isAllowedPublic) {
        throw createHttpError(404, "Tài nguyên ảnh chưa được xuất bản.");
    }

    const adapter = deps.storageAdapter || getStorageAdapter();
    try {
        const loaded = await adapter.get(assetRow.StorageKey);
        return {
            buffer: loaded.buffer,
            mimeType: assetRow.MimeType,
            size: loaded.size
        };
    } catch (err) {
        if (err?.storageCode === "STORAGE_NOT_FOUND") {
            throw createHttpError(404, "Tệp ảnh không tồn tại trong bộ nhớ.");
        }
        throw createHttpError(500, "Không thể đọc tệp ảnh.");
    }
}

async function deleteAsset(accountId, userRole, assetId, deps = {}, requestedProfileId = null) {
    if (!UUID_REGEX.test(String(assetId || ""))) {
        throw createHttpError(400, "ID ảnh không hợp lệ.");
    }

    const pool = await (deps.getPool ? deps.getPool() : getPool());
    const profile = await getOwnerProfile(
        pool,
        accountId,
        userRole,
        requestedProfileId ?? deps?.profileId ?? null
    );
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

        const assetRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, assetId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT Id, SiteId, StorageKey
                FROM dbo.WebsiteAssets ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND SiteId = @SiteId AND IsDeleted = 0
            `);

        if (assetRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy tài nguyên ảnh.");
        }

        // Scan all Pages of this Site (DraftJson + PublishedJson)
        const pagesRes = await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT DraftJson, PublishedJson
                FROM dbo.WebsitePages ${transaction ? "WITH (HOLDLOCK)" : ""}
                WHERE SiteId = @SiteId
            `);

        const activeDocs = [];
        for (const p of pagesRes.recordset) {
            if (p.DraftJson) activeDocs.push(p.DraftJson);
            if (p.PublishedJson) activeDocs.push(p.PublishedJson);
        }

        if (isAssetReferencedInDocuments(assetId, activeDocs)) {
            throw createHttpError(
                409,
                "Ảnh đang được sử dụng trong nội dung trang (Draft hoặc Published) và không thể xóa.",
                null,
                "ASSET_IN_USE"
            );
        }

        const menuTblRes = await getRequest().query(
            "SELECT CASE WHEN OBJECT_ID(N'dbo.MenuItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasMenuItems"
        );
        if (menuTblRes.recordset[0]?.HasMenuItems) {
            const menuRefRes = await getRequest()
                .input("AssetId", sql.UniqueIdentifier, assetId)
                .input("ProfileId", sql.UniqueIdentifier, profile.Id)
                .query(`
                    SELECT TOP 1 1 AS Found
                    FROM dbo.MenuItems ${transaction ? "WITH (HOLDLOCK)" : ""}
                    WHERE ProfileId = @ProfileId AND AssetId = @AssetId
                `);
            if (menuRefRes.recordset.length > 0) {
                throw createHttpError(
                    409,
                    "Ảnh đang được sử dụng trong Thực đơn và không thể xóa.",
                    null,
                    "ASSET_IN_USE"
                );
            }
        }

        const publicAssetPath = `/api/public/assets/${String(assetId).toLowerCase()}`;
        const bioRefRes = await getRequest()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .input("AssetUrl", sql.NVarChar(500), publicAssetPath)
            .query(`
                SELECT
                    CASE WHEN EXISTS (
                        SELECT TOP 1 1 FROM dbo.Profiles WHERE Id = @ProfileId AND LOWER(AvatarUrl) = @AssetUrl
                    ) THEN 1 ELSE 0 END AS UsedInAvatar,
                    CASE WHEN EXISTS (
                        SELECT TOP 1 1 FROM dbo.Services WHERE ProfileId = @ProfileId AND LOWER(ImageUrl) = @AssetUrl
                    ) THEN 1 ELSE 0 END AS UsedInService,
                    CASE WHEN COL_LENGTH(N'dbo.Profiles', N'CoverImageUrl') IS NOT NULL THEN 1 ELSE 0 END AS HasCover,
                    CASE WHEN OBJECT_ID(N'dbo.ProfileGalleryItems', N'U') IS NOT NULL THEN 1 ELSE 0 END AS HasGallery
            `);
        const bioFlags = bioRefRes.recordset[0] || {};
        if (bioFlags.UsedInAvatar || bioFlags.UsedInService) {
            throw createHttpError(
                409,
                "Ảnh đang được sử dụng cho Hồ sơ cửa hàng hoặc Dịch vụ và không thể xóa.",
                null,
                "ASSET_IN_USE"
            );
        }
        if (bioFlags.HasCover) {
            const coverRef = await getRequest()
                .input("ProfileId", sql.UniqueIdentifier, profile.Id)
                .input("AssetUrl", sql.NVarChar(500), publicAssetPath)
                .query("SELECT TOP 1 1 AS Found FROM dbo.Profiles WHERE Id = @ProfileId AND LOWER(CoverImageUrl) = @AssetUrl");
            if (coverRef.recordset.length > 0) {
                throw createHttpError(
                    409,
                    "Ảnh đang được sử dụng làm ảnh bìa (Cover) và không thể xóa.",
                    null,
                    "ASSET_IN_USE"
                );
            }
        }
        if (bioFlags.HasGallery) {
            const galRef = await getRequest()
                .input("ProfileId", sql.UniqueIdentifier, profile.Id)
                .input("AssetId", sql.UniqueIdentifier, assetId)
                .query(`
                    SELECT TOP 1 1 AS Found
                    FROM dbo.ProfileGalleryItems ${transaction ? "WITH (HOLDLOCK)" : ""}
                    WHERE ProfileId = @ProfileId AND AssetId = @AssetId
                `);
            if (galRef.recordset.length > 0) {
                throw createHttpError(
                    409,
                    "Ảnh đang được sử dụng trong Thư viện ảnh (Gallery) và không thể xóa.",
                    null,
                    "ASSET_IN_USE"
                );
            }
        }

        // Check historical version snapshots for retention classification
        const versionsRes = await getRequest()
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                SELECT v.DocumentJson
                FROM dbo.WebsitePageVersions v
                INNER JOIN dbo.WebsitePages p ON p.Id = v.PageId
                WHERE p.SiteId = @SiteId
            `);

        const versionDocs = versionsRes.recordset.map((v) => v.DocumentJson);
        const hasHistoricalRefs = isAssetReferencedInDocuments(assetId, versionDocs);

        // Soft-delete metadata atomically; physical file is never deleted synchronously in Delete Asset
        // so metadata can never become active without a backing file, and version history stays intact.
        const updateRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, assetId)
            .input("SiteId", sql.UniqueIdentifier, site.Id)
            .query(`
                UPDATE dbo.WebsiteAssets
                SET IsDeleted = 1,
                    DeletedAt = SYSUTCDATETIME()
                OUTPUT INSERTED.Id
                WHERE Id = @Id AND SiteId = @SiteId AND IsDeleted = 0
            `);

        if (updateRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy tài nguyên ảnh.");
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return {
            id: normalizeUuid(assetId),
            deleted: true,
            physicalDeleted: false,
            retentionStatus: hasHistoricalRefs ? "retained_for_history" : "pending_cleanup"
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
        throw createHttpError(500, "Không thể xóa tài nguyên ảnh. Dữ liệu được giữ nguyên.");
    }
}

async function buildAssetsMapForSite(pool, siteId, options = {}) {
    const mode = options.mode === "public" ? "public" : "owner";
    let allowedPublicIds = null;

    if (mode === "public") {
        allowedPublicIds = new Set();
        const docs = Array.isArray(options.documents) ? options.documents : [options.document];
        for (const doc of docs) {
            const refs = extractReferencedAssetIds(doc);
            for (const id of refs) {
                allowedPublicIds.add(id);
            }
        }
        if (allowedPublicIds.size === 0) {
            return {};
        }
    }

    const res = await pool
        .request()
        .input("SiteId", sql.UniqueIdentifier, siteId)
        .query(`
            SELECT Id, SiteId, FileName, MimeType, FileSize, CreatedAt
            FROM dbo.WebsiteAssets
            WHERE SiteId = @SiteId AND IsDeleted = 0
        `);

    const map = {};
    for (const row of res.recordset) {
        const id = String(row.Id).toLowerCase();
        if (mode === "public" && !allowedPublicIds.has(id)) {
            continue;
        }
        map[id] = {
            id,
            fileName: row.FileName,
            mimeType: row.MimeType,
            size: Number(row.FileSize),
            url:
                mode === "public"
                    ? `/api/public/assets/${id}`
                    : buildOwnerAssetUrl(id, String(row.SiteId).toLowerCase())
        };
    }

    return map;
}

module.exports = {
    uploadAsset,
    listAssets,
    getAssetById,
    getOwnerAssetFile,
    getPublicAssetFile,
    deleteAsset,
    buildAssetsMapForSite,
    buildOwnerAssetUrl
};
