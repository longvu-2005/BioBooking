import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
require(path.join(__dirname, "node_modules/dotenv")).config({
    path: path.join(__dirname, ".env")
});

const { signToken } = require("./src/utils/jwt");
const dbConfig = require("./src/config/database");
const {
    VALID_BUSINESS_TYPE_KEYS,
    getSupportedModulesForBusinessType,
    getDefaultModulesForBusinessType,
    validateBusinessTypeAndModules
} = require("./src/config/businessModules");
const {
    isSafeImageUrl,
    extractPublicAssetId
} = require("./src/website/assets/assetReferenceHelper");
const { LocalStorageAdapter } = require("./src/website/storage/LocalStorageAdapter");
const storageFactory = require("./src/website/storage/storageFactory");

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";

const makeToken = (id, role = "owner") => signToken({ id, role, sessionVersion: 1 });

const createTempStorageDir = () => {
    const dir = path.join(__dirname, ".tmp-test-p22-storage");
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    return dir;
};

// Minimal valid 1x1 PNG buffer (68 bytes)
const TINY_PNG = Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082",
    "hex"
);

const createState = () => ({
    hasCoreBioExtensions: true,
    hasGalleryTable: true,
    accounts: new Map([
        [OWNER_A, { Id: OWNER_A, Email: "ownera@test.local", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B, { Id: OWNER_B, Email: "ownerb@test.local", Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [],
    profileModules: [],
    websiteSites: [],
    websitePages: [],
    websitePageVersions: [],
    websiteAssets: [],
    services: [],
    availabilities: [],
    galleryItems: []
});

const createMockPool = (state) => {
    const executeQuery = async (sqlText, inputs) => {
        const q = sqlText.replace(/\s+/g, " ").trim();

        // 1. Schema capability checks
        if (q.includes("HasBusinessType") && q.includes("HasProfileModules")) {
            return {
                recordset: [
                    {
                        HasBusinessType: 1,
                        HasProfileModules: 1,
                        HasCoreBioExtensions: state.hasCoreBioExtensions ? 1 : 0,
                        HasGalleryTable: state.hasGalleryTable ? 1 : 0
                    }
                ]
            };
        }

        if (q.includes("HasGalleryTable")) {
            return {
                recordset: [{ HasGalleryTable: state.hasGalleryTable ? 1 : 0 }]
            };
        }

        // 2. Auth / Account lookup
        if (q.includes("FROM dbo.Accounts") && q.includes("WHERE Id = @Id")) {
            const acc = state.accounts.get(inputs.Id);
            return { recordset: acc ? [acc] : [] };
        }

        // 3. Profile context resolver & listMyProfiles
        if (q.includes("FROM dbo.Profiles") && q.includes("WHERE AccountId = @AccountId") && q.includes("ORDER BY CreatedAt ASC")) {
            const rows = state.profiles.filter((p) => p.AccountId === inputs.AccountId);
            return { recordset: rows };
        }

        if (q.includes("FROM dbo.Profiles") && q.includes("WHERE Id = @ProfileId AND AccountId = @AccountId")) {
            const row = state.profiles.find((p) => p.Id === inputs.ProfileId && p.AccountId === inputs.AccountId);
            return { recordset: row ? [row] : [] };
        }

        if (q.includes("FROM dbo.Profiles") && q.includes("WHERE Id = @Id AND AccountId = @AccountId")) {
            const row = state.profiles.find((p) => p.Id === inputs.Id && p.AccountId === inputs.AccountId);
            return { recordset: row ? [row] : [] };
        }

        if (q.includes("FROM dbo.Profiles") && q.includes("LOWER(Slug) = @Slug AND Id <> @ProfileId")) {
            const row = state.profiles.find(
                (p) => p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase() && p.Id !== inputs.ProfileId
            );
            return { recordset: row ? [{ Id: row.Id }] : [] };
        }

        if (q.includes("FROM dbo.Profiles") && q.includes("WHERE LOWER(Slug) = @Slug")) {
            const row = state.profiles.find((p) => p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase());
            return { recordset: row ? [{ Id: row.Id }] : [] };
        }

        if (q.includes("INSERT INTO dbo.Profiles")) {
            const newProfile = {
                Id: crypto.randomUUID(),
                AccountId: inputs.AccountId,
                Slug: inputs.Slug,
                ShopName: inputs.ShopName,
                Bio: inputs.Bio ?? null,
                AvatarUrl: inputs.AvatarUrl ?? null,
                CoverImageUrl: inputs.CoverImageUrl ?? null,
                Address: inputs.Address ?? null,
                Phone: inputs.Phone ?? null,
                PublicEmail: inputs.PublicEmail ?? null,
                ZaloUrl: inputs.ZaloUrl ?? null,
                FacebookUrl: inputs.FacebookUrl ?? null,
                InstagramUrl: inputs.InstagramUrl ?? null,
                TikTokUrl: inputs.TikTokUrl ?? null,
                WebsiteUrl: inputs.WebsiteUrl ?? null,
                ThemeColor: inputs.ThemeColor || "pink",
                IsPro: false,
                BusinessType: inputs.BusinessType || "spa_salon",
                CreatedAt: new Date()
            };
            state.profiles.push(newProfile);
            return { recordset: [newProfile] };
        }

        if (q.includes("UPDATE dbo.Profiles")) {
            const target = state.profiles.find(
                (p) =>
                    (inputs.Id ? p.Id === inputs.Id : true) &&
                    p.AccountId === inputs.AccountId
            );
            if (!target) return { recordset: [] };
            target.Slug = inputs.Slug;
            target.ShopName = inputs.ShopName;
            target.Bio = inputs.Bio ?? null;
            target.AvatarUrl = inputs.AvatarUrl ?? null;
            target.Address = inputs.Address ?? null;
            target.Phone = inputs.Phone ?? null;
            target.ZaloUrl = inputs.ZaloUrl ?? null;
            target.FacebookUrl = inputs.FacebookUrl ?? null;
            target.ThemeColor = inputs.ThemeColor || "pink";
            if (inputs.BusinessType !== undefined) {
                target.BusinessType = inputs.BusinessType;
            }
            if (state.hasCoreBioExtensions) {
                target.CoverImageUrl = inputs.CoverImageUrl ?? null;
                target.PublicEmail = inputs.PublicEmail ?? null;
                target.InstagramUrl = inputs.InstagramUrl ?? null;
                target.TikTokUrl = inputs.TikTokUrl ?? null;
                target.WebsiteUrl = inputs.WebsiteUrl ?? null;
            }
            return { recordset: [target] };
        }

        // 4. ProfileModules
        if (q.includes("FROM dbo.ProfileModules") && q.includes("WHERE ProfileId = @ProfileId")) {
            const rows = state.profileModules.filter((m) => m.ProfileId === inputs.ProfileId);
            return { recordset: rows };
        }

        if (q.includes("INTO dbo.ProfileModules") || q.includes("MERGE dbo.ProfileModules")) {
            const existing = state.profileModules.find(
                (m) => m.ProfileId === inputs.ProfileId && m.ModuleKey === inputs.ModuleKey
            );
            if (existing) {
                existing.IsEnabled = Boolean(inputs.IsEnabled);
            } else {
                state.profileModules.push({
                    ProfileId: inputs.ProfileId,
                    ModuleKey: inputs.ModuleKey,
                    IsEnabled: Boolean(inputs.IsEnabled)
                });
            }
            return { recordset: [] };
        }

        // 5. BusinessType transition checks (Menus, Tables, Bookings)
        if (q.includes("FROM dbo.MenuCategories") || q.includes("FROM dbo.MenuItems") || q.includes("FROM dbo.RestaurantTables") || q.includes("FROM dbo.TableReservations")) {
            return { recordset: [{ TotalCount: 0, cnt: 0 }] };
        }

        // 6. WebsiteSites & WebsiteAssets
        if (q.includes("FROM dbo.WebsiteSites") && q.includes("WHERE ProfileId = @ProfileId")) {
            const site = state.websiteSites.find((s) => s.ProfileId === inputs.ProfileId);
            return { recordset: site ? [site] : [] };
        }

        if (q.includes("INSERT INTO dbo.WebsiteSites")) {
            const site = {
                Id: crypto.randomUUID(),
                ProfileId: inputs.ProfileId,
                SiteName: inputs.SiteName || "Website",
                Status: "active"
            };
            state.websiteSites.push(site);
            return { recordset: [site] };
        }

        if (q.includes("FROM dbo.WebsiteAssets a") && q.includes("INNER JOIN dbo.WebsiteSites s")) {
            const asset = state.websiteAssets.find(
                (a) => a.Id === inputs.AssetId && a.IsDeleted === false
            );
            if (!asset) return { recordset: [] };
            const site = state.websiteSites.find((s) => s.Id === asset.SiteId);
            if (!site) return { recordset: [] };
            if (inputs.ProfileId && site.ProfileId !== inputs.ProfileId) {
                return { recordset: [] };
            }
            return {
                recordset: [
                    {
                        ...asset,
                        ProfileId: site.ProfileId
                    }
                ]
            };
        }

        if (q.includes("FROM dbo.WebsiteAssets") && q.includes("IsDeleted = 0")) {
            const targetId = inputs.Id || inputs.AssetId;
            const asset = state.websiteAssets.find((a) => a.Id === targetId && !a.IsDeleted);
            return { recordset: asset ? [asset] : [] };
        }

        if (q.includes("INSERT INTO dbo.WebsiteAssets")) {
            const asset = {
                Id: crypto.randomUUID(),
                SiteId: inputs.SiteId,
                FileName: inputs.FileName,
                OriginalName: inputs.OriginalName,
                MimeType: inputs.MimeType,
                FileSize: inputs.FileSize ?? inputs.FileSizeBytes,
                FileSizeBytes: inputs.FileSize ?? inputs.FileSizeBytes,
                StorageProvider: inputs.StorageProvider,
                StorageKey: inputs.StorageKey,
                PublicUrl: inputs.PublicUrl,
                AltText: inputs.AltText ?? null,
                Width: inputs.Width ?? null,
                Height: inputs.Height ?? null,
                IsDeleted: false,
                CreatedAt: new Date()
            };
            state.websiteAssets.push(asset);
            return { recordset: [asset] };
        }

        if (q.includes("UPDATE dbo.WebsiteAssets") && q.includes("PublicUrl = @PublicUrl")) {
            const asset = state.websiteAssets.find((a) => a.Id === inputs.AssetId);
            if (asset) {
                asset.PublicUrl = inputs.PublicUrl;
            }
            return { recordset: asset ? [asset] : [] };
        }

        if (q.includes("UPDATE dbo.WebsiteAssets") && q.includes("IsDeleted = 1")) {
            const targetId = inputs.Id || inputs.AssetId;
            const asset = state.websiteAssets.find(
                (a) => a.Id === targetId && a.SiteId === inputs.SiteId && !a.IsDeleted
            );
            if (!asset) return { recordset: [] };
            asset.IsDeleted = true;
            return { recordset: [{ Id: asset.Id }] };
        }

        // Reference checks for getPublicAssetFile & deleteAsset
        if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE SiteId = @SiteId")) {
            const pages = state.websitePages.filter((p) => p.SiteId === inputs.SiteId);
            return { recordset: pages };
        }

        if (q.includes("FROM dbo.WebsitePageVersions") && q.includes("WebsitePages")) {
            return { recordset: [] };
        }

        if (q.includes("UsedInAvatar") && q.includes("UsedInServices")) {
            const site = state.websiteSites.find((s) => s.Id === inputs.SiteId);
            if (!site) return { recordset: [{ UsedInAvatar: 0, HasCover: 0, UsedInServices: 0, HasGallery: 0 }] };
            const profile = state.profiles.find((p) => p.Id === site.ProfileId);
            const acc = profile ? state.accounts.get(profile.AccountId) : null;
            const assetUrl = String(inputs.AssetUrl || "").toLowerCase();
            const usedInAvatar = Boolean(
                profile && acc?.IsActive && profile.AvatarUrl && profile.AvatarUrl.toLowerCase() === assetUrl
            );
            const usedInServices = state.services.some(
                (sv) => sv.ProfileId === site.ProfileId && sv.IsActive && sv.ImageUrl && sv.ImageUrl.toLowerCase() === assetUrl
            );
            return {
                recordset: [
                    {
                        UsedInAvatar: usedInAvatar ? 1 : 0,
                        HasCover: state.hasCoreBioExtensions ? 1 : 0,
                        UsedInServices: usedInServices ? 1 : 0,
                        HasGallery: state.hasGalleryTable ? 1 : 0
                    }
                ]
            };
        }

        if (q.includes("LOWER(p.CoverImageUrl) = @AssetUrl")) {
            const site = state.websiteSites.find((s) => s.Id === inputs.SiteId);
            if (!site) return { recordset: [] };
            const profile = state.profiles.find((p) => p.Id === site.ProfileId);
            const acc = profile ? state.accounts.get(profile.AccountId) : null;
            const assetUrl = String(inputs.AssetUrl || "").toLowerCase();
            const match = Boolean(
                profile && acc?.IsActive && profile.CoverImageUrl && profile.CoverImageUrl.toLowerCase() === assetUrl
            );
            return { recordset: match ? [{ Found: 1 }] : [] };
        }

        if (q.includes("FROM dbo.ProfileGalleryItems g") && q.includes("INNER JOIN dbo.WebsiteSites s")) {
            const site = state.websiteSites.find((s) => s.Id === inputs.SiteId);
            if (!site) return { recordset: [] };
            const match = state.galleryItems.some(
                (g) => g.ProfileId === site.ProfileId && g.AssetId === inputs.AssetId && g.IsActive
            );
            return { recordset: match ? [{ Found: 1 }] : [] };
        }

        if (q.includes("UsedInAvatar") && q.includes("UsedInService") && !q.includes("UsedInServices")) {
            const profile = state.profiles.find((p) => p.Id === inputs.ProfileId);
            const assetUrl = String(inputs.AssetUrl || "").toLowerCase();
            const usedInAvatar = Boolean(profile && profile.AvatarUrl && profile.AvatarUrl.toLowerCase() === assetUrl);
            const usedInService = state.services.some(
                (sv) => sv.ProfileId === inputs.ProfileId && sv.ImageUrl && sv.ImageUrl.toLowerCase() === assetUrl
            );
            return {
                recordset: [
                    {
                        UsedInAvatar: usedInAvatar ? 1 : 0,
                        UsedInService: usedInService ? 1 : 0,
                        HasCover: state.hasCoreBioExtensions ? 1 : 0,
                        HasGallery: state.hasGalleryTable ? 1 : 0
                    }
                ]
            };
        }

        if (q.includes("FROM dbo.Profiles WHERE Id = @ProfileId AND LOWER(CoverImageUrl) = @AssetUrl")) {
            const profile = state.profiles.find((p) => p.Id === inputs.ProfileId);
            const assetUrl = String(inputs.AssetUrl || "").toLowerCase();
            const match = Boolean(profile && profile.CoverImageUrl && profile.CoverImageUrl.toLowerCase() === assetUrl);
            return { recordset: match ? [{ Found: 1 }] : [] };
        }

        if (q.includes("FROM dbo.ProfileGalleryItems") && q.includes("AssetId = @AssetId") && q.includes("@AssetUrl")) {
            if (!state.hasGalleryTable) {
                const err = new Error("Invalid object name 'dbo.ProfileGalleryItems'.");
                err.number = 208;
                throw err;
            }
            const assetUrl = String(inputs.AssetUrl || "").toLowerCase();
            const match = state.galleryItems.find(
                (g) =>
                    g.ProfileId === inputs.ProfileId &&
                    (g.AssetId === inputs.AssetId || (g.ImageUrl && g.ImageUrl.toLowerCase() === assetUrl))
            );
            return { recordset: match ? [{ Found: 1 }] : [] };
        }

        if (q.includes("FROM dbo.Profiles") && q.includes("WHERE Id = @ProfileId") && q.includes("LIKE")) {
            const profile = state.profiles.find((p) => p.Id === inputs.ProfileId);
            const pattern = String(inputs.AssetPattern || "").replace(/%/g, "").toLowerCase();
            if (
                profile &&
                ((profile.AvatarUrl && profile.AvatarUrl.toLowerCase().includes(pattern)) ||
                    (profile.CoverImageUrl && profile.CoverImageUrl.toLowerCase().includes(pattern)))
            ) {
                return { recordset: [{ Id: profile.Id }] };
            }
            return { recordset: [] };
        }

        if (q.includes("FROM dbo.Services") && q.includes("ImageUrl LIKE @AssetPattern")) {
            const pattern = String(inputs.AssetPattern || "").replace(/%/g, "").toLowerCase();
            const match = state.services.find(
                (s) => s.ProfileId === inputs.ProfileId && s.ImageUrl && s.ImageUrl.toLowerCase().includes(pattern)
            );
            return { recordset: match ? [{ Id: match.Id }] : [] };
        }

        if (q.includes("FROM dbo.ProfileGalleryItems") && q.includes("AssetId = @AssetId")) {
            if (!state.hasGalleryTable) {
                const err = new Error("Invalid object name 'dbo.ProfileGalleryItems'.");
                err.number = 208;
                throw err;
            }
            const pattern = String(inputs.AssetPattern || "").replace(/%/g, "").toLowerCase();
            const match = state.galleryItems.find(
                (g) =>
                    g.ProfileId === inputs.ProfileId &&
                    (g.AssetId === inputs.AssetId ||
                        (g.ImageUrl && g.ImageUrl.toLowerCase().includes(pattern)))
            );
            return { recordset: match ? [{ Id: match.Id }] : [] };
        }

        // 7. Services
        if (q.includes("INSERT INTO dbo.Services")) {
            const svc = {
                Id: crypto.randomUUID(),
                ProfileId: inputs.ProfileId,
                Name: inputs.Name,
                Description: inputs.Description ?? null,
                Price: inputs.Price,
                DurationMinutes: inputs.DurationMinutes,
                ImageUrl: inputs.ImageUrl ?? null,
                IsActive: true,
                CreatedAt: new Date()
            };
            state.services.push(svc);
            return { recordset: [svc] };
        }

        if (q.includes("FROM dbo.Services") && q.includes("WHERE ProfileId = @ProfileId AND IsActive = 1")) {
            return {
                recordset: state.services.filter((s) => s.ProfileId === inputs.ProfileId && s.IsActive)
            };
        }

        // 8. ProfileGalleryItems CRUD & Public
        if (q.includes("FROM dbo.ProfileGalleryItems") && !q.includes("DELETE FROM dbo.ProfileGalleryItems")) {
            if (!state.hasGalleryTable) {
                const err = new Error("Invalid object name 'dbo.ProfileGalleryItems'.");
                err.number = 208;
                throw err;
            }
            if (q.includes("ISNULL(MAX(DisplayOrder), -1) + 1")) {
                const items = state.galleryItems.filter((g) => g.ProfileId === inputs.ProfileId);
                const maxOrder = items.reduce((max, item) => Math.max(max, item.DisplayOrder), -1);
                return { recordset: [{ NextOrder: maxOrder + 1 }] };
            }
            if (q.includes("WHERE Id = @Id AND ProfileId = @ProfileId")) {
                const item = state.galleryItems.find(
                    (g) => g.Id === inputs.Id && g.ProfileId === inputs.ProfileId
                );
                return { recordset: item ? [item] : [] };
            }
            if (q.includes("WHERE ProfileId = @ProfileId AND IsActive = 1")) {
                const rows = state.galleryItems
                    .filter((g) => g.ProfileId === inputs.ProfileId && g.IsActive)
                    .sort((a, b) => a.DisplayOrder - b.DisplayOrder || a.CreatedAt - b.CreatedAt);
                return { recordset: rows };
            }
            if (q.includes("WHERE ProfileId = @ProfileId")) {
                const rows = state.galleryItems
                    .filter((g) => g.ProfileId === inputs.ProfileId)
                    .sort((a, b) => a.DisplayOrder - b.DisplayOrder || a.CreatedAt - b.CreatedAt);
                return { recordset: rows };
            }
        }

        if (q.includes("INSERT INTO dbo.ProfileGalleryItems")) {
            if (!state.hasGalleryTable) {
                const err = new Error("Invalid object name 'dbo.ProfileGalleryItems'.");
                err.number = 208;
                throw err;
            }
            const item = {
                Id: crypto.randomUUID(),
                ProfileId: inputs.ProfileId,
                AssetId: inputs.AssetId ?? null,
                ImageUrl: inputs.ImageUrl,
                Caption: inputs.Caption ?? null,
                DisplayOrder: Number(inputs.DisplayOrder ?? 0),
                IsActive: Boolean(inputs.IsActive),
                CreatedAt: new Date()
            };
            state.galleryItems.push(item);
            return { recordset: [item] };
        }

        if (q.includes("UPDATE dbo.ProfileGalleryItems")) {
            const item = state.galleryItems.find(
                (g) => g.Id === inputs.Id && g.ProfileId === inputs.ProfileId
            );
            if (!item) return { recordset: [] };
            if (inputs.DisplayOrder !== undefined && q.includes("SET DisplayOrder = @DisplayOrder")) {
                item.DisplayOrder = Number(inputs.DisplayOrder);
            }
            if (q.includes("SET AssetId = @AssetId")) {
                item.AssetId = inputs.AssetId ?? null;
                item.ImageUrl = inputs.ImageUrl;
                item.Caption = inputs.Caption ?? null;
                item.DisplayOrder = Number(inputs.DisplayOrder);
                item.IsActive = Boolean(inputs.IsActive);
            }
            return { recordset: [item] };
        }

        if (q.includes("DELETE FROM dbo.ProfileGalleryItems")) {
            const idx = state.galleryItems.findIndex(
                (g) => g.Id === inputs.Id && g.ProfileId === inputs.ProfileId
            );
            if (idx === -1) return { rowsAffected: [0] };
            state.galleryItems.splice(idx, 1);
            return { rowsAffected: [1] };
        }

        // 9. Public Bio lookup
        if (q.includes("FROM dbo.Profiles p") && q.includes("INNER JOIN dbo.Accounts a")) {
            const p = state.profiles.find((row) => row.Slug.toLowerCase() === String(inputs.Slug).toLowerCase());
            if (!p) return { recordset: [] };
            const acc = state.accounts.get(p.AccountId);
            if (!acc || !acc.IsActive) return { recordset: [] };
            if (!state.hasCoreBioExtensions) {
                return {
                    recordset: [
                        {
                            Id: p.Id,
                            Slug: p.Slug,
                            ShopName: p.ShopName,
                            Bio: p.Bio,
                            AvatarUrl: p.AvatarUrl,
                            Address: p.Address,
                            Phone: p.Phone,
                            ZaloUrl: p.ZaloUrl,
                            FacebookUrl: p.FacebookUrl,
                            ThemeColor: p.ThemeColor,
                            IsPro: p.IsPro
                        }
                    ]
                };
            }
            return { recordset: [p] };
        }

        if (q.includes("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id")) {
            const p = state.profiles.find((row) => row.Id === inputs.Id);
            return { recordset: p ? [{ BusinessType: p.BusinessType }] : [] };
        }

        if (q.includes("FROM dbo.Availabilities")) {
            return { recordset: state.availabilities.filter((a) => a.ProfileId === inputs.ProfileId) };
        }

        return { recordset: [] };
    };

    const makeRequest = () => {
        const inputs = {};
        const req = {
            input(name, _type, value) {
                inputs[name] = value;
                return req;
            },
            query(sqlText) {
                return executeQuery(sqlText, inputs);
            }
        };
        return req;
    };

    return {
        request: makeRequest,
        transaction() {
            return {
                async begin() {},
                async commit() {},
                async rollback() {},
                request: makeRequest
            };
        }
    };
};

const requestJson = (baseUrl, method, urlPath, { token, profileId, body } = {}) =>
    new Promise((resolve, reject) => {
        const url = new URL(urlPath, baseUrl);
        const payload = body !== undefined ? JSON.stringify(body) : null;
        const headers = {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(profileId ? { "X-Profile-Id": profileId } : {}),
            ...(payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {})
        };

        const req = http.request(url, { method, headers }, (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
                const buf = Buffer.concat(chunks);
                const text = buf.toString("utf8");
                let json = null;
                try {
                    json = JSON.parse(text);
                } catch {
                    json = null;
                }
                resolve({ status: res.statusCode, headers: res.headers, body: json, buffer: buf });
            });
        });
        req.on("error", reject);
        if (payload) req.write(payload);
        req.end();
    });

const uploadPngMultipart = (baseUrl, urlPath, { token, profileId, filename = "test.png" }) =>
    new Promise((resolve, reject) => {
        const url = new URL(urlPath, baseUrl);
        const boundary = "----BioBookingTestBoundary12345";
        const head = Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`
        );
        const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
        const bodyBuf = Buffer.concat([head, TINY_PNG, tail]);

        const req = http.request(
            url,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    ...(profileId ? { "X-Profile-Id": profileId } : {}),
                    "Content-Type": `multipart/form-data; boundary=${boundary}`,
                    "Content-Length": bodyBuf.length
                }
            },
            (res) => {
                const chunks = [];
                res.on("data", (c) => chunks.push(c));
                res.on("end", () => {
                    const text = Buffer.concat(chunks).toString("utf8");
                    resolve({ status: res.statusCode, body: JSON.parse(text) });
                });
            }
        );
        req.on("error", reject);
        req.write(bodyBuf);
        req.end();
    });

const run = async () => {
    // 1. Unit tests: businessModules & assetReferenceHelper
    assert.ok(VALID_BUSINESS_TYPE_KEYS.includes("personal_brand"), "personal_brand must be a valid business type");
    assert.deepEqual(getSupportedModulesForBusinessType("personal_brand"), ["service_booking"]);
    assert.deepEqual(getDefaultModulesForBusinessType("personal_brand"), ["service_booking"]);
    assert.equal(validateBusinessTypeAndModules("personal_brand", []).valid, true);
    assert.equal(validateBusinessTypeAndModules("personal_brand", ["service_booking"]).valid, true);
    assert.equal(validateBusinessTypeAndModules("personal_brand", ["menu_catalog"]).valid, false);
    assert.equal(validateBusinessTypeAndModules("personal_brand", ["table_reservation"]).valid, false);

    assert.equal(isSafeImageUrl("https://example.com/a.jpg"), true);
    assert.equal(isSafeImageUrl("http://cdn.local/a.png"), true);
    assert.equal(isSafeImageUrl("/api/public/assets/11111111-1111-4111-8111-111111111111"), true);
    assert.equal(isSafeImageUrl("javascript:alert(1)"), false);
    assert.equal(isSafeImageUrl("data:image/png;base64,abc"), false);
    assert.equal(
        extractPublicAssetId("/api/public/assets/11111111-1111-4111-8111-111111111111"),
        "11111111-1111-4111-8111-111111111111"
    );

    const state = createState();
    const mockPool = createMockPool(state);
    const originalGetPool = dbConfig.getPool;
    dbConfig.getPool = async () => mockPool;

    const tempStorageDir = createTempStorageDir();
    const originalGetStorageAdapter = storageFactory.getStorageAdapter;
    const testAdapter = new LocalStorageAdapter({ baseDir: tempStorageDir });
    storageFactory.getStorageAdapter = () => testAdapter;

    const app = require("./src/app");
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const tokenA = makeToken(OWNER_A);
    const tokenB = makeToken(OWNER_B);

    try {
        // 2. Create Store 1 (personal_brand) with core bio fields
        const createRes1 = await requestJson(baseUrl, "POST", "/api/profiles", {
            token: tokenA,
            body: {
                slug: "coach-minh",
                shopName: "Minh Nguyen Coach",
                bio: "Personal brand & wellness coach",
                businessType: "personal_brand",
                publicEmail: "minh@coach.vn",
                instagramUrl: "https://instagram.com/coachminh",
                tiktokUrl: "https://tiktok.com/@coachminh",
                websiteUrl: "https://coachminh.vn"
            }
        });
        assert.equal(createRes1.status, 201, `Expected 201, got ${createRes1.status}: ${JSON.stringify(createRes1.body)}`);
        const profile1 = createRes1.body.data.profile;
        const store1Id = profile1.id;
        assert.equal(profile1.businessType, "personal_brand");
        assert.equal(profile1.publicEmail, "minh@coach.vn");
        assert.equal(profile1.instagramUrl, "https://instagram.com/coachminh");
        assert.equal(profile1.tiktokUrl, "https://tiktok.com/@coachminh");
        assert.equal(profile1.websiteUrl, "https://coachminh.vn");

        // 3. Create Store 2 (spa_salon) for Multi-Store isolation tests
        const createRes2 = await requestJson(baseUrl, "POST", "/api/profiles", {
            token: tokenA,
            body: {
                slug: "spa-two",
                shopName: "Spa Two",
                businessType: "spa_salon"
            }
        });
        assert.equal(createRes2.status, 201);
        const store2Id = createRes2.body.data.profile.id;

        // 4. Validation checks for Core Bio fields
        const badEmail = await requestJson(baseUrl, "PUT", `/api/profiles/${store1Id}`, {
            token: tokenA,
            body: { slug: "coach-minh", shopName: "Minh Nguyen Coach", publicEmail: "not-an-email" }
        });
        assert.equal(badEmail.status, 400);

        const badCover = await requestJson(baseUrl, "PUT", `/api/profiles/${store1Id}`, {
            token: tokenA,
            body: { slug: "coach-minh", shopName: "Minh Nguyen Coach", coverImageUrl: "javascript:alert(1)" }
        });
        assert.equal(badCover.status, 400);

        // 5. Upload assets to Store 1 (auto-creates WebsiteSite!) and Store 2
        const upAvatar = await uploadPngMultipart(baseUrl, "/api/website/assets", {
            token: tokenA,
            profileId: store1Id,
            filename: "avatar.png"
        });
        assert.equal(upAvatar.status, 201, `Upload avatar failed: ${JSON.stringify(upAvatar.body)}`);
        const assetAvatarId = upAvatar.body.data.asset.id;

        const upCover = await uploadPngMultipart(baseUrl, "/api/website/assets", {
            token: tokenA,
            profileId: store1Id,
            filename: "cover.png"
        });
        assert.equal(upCover.status, 201);
        const assetCoverId = upCover.body.data.asset.id;

        const upGallery1 = await uploadPngMultipart(baseUrl, "/api/website/assets", {
            token: tokenA,
            profileId: store1Id,
            filename: "gal1.png"
        });
        assert.equal(upGallery1.status, 201);
        const assetGalleryId = upGallery1.body.data.asset.id;

        const upStore2 = await uploadPngMultipart(baseUrl, "/api/website/assets", {
            token: tokenA,
            profileId: store2Id,
            filename: "store2.png"
        });
        assert.equal(upStore2.status, 201);
        const assetStore2Id = upStore2.body.data.asset.id;

        // 6. Attach avatar & cover to Store 1
        const updateStore1 = await requestJson(baseUrl, "PUT", `/api/profiles/${store1Id}`, {
            token: tokenA,
            body: {
                slug: "coach-minh",
                shopName: "Minh Nguyen Coach",
                avatarUrl: `/api/public/assets/${assetAvatarId}`,
                coverImageUrl: `/api/public/assets/${assetCoverId}`,
                publicEmail: "minh@coach.vn",
                instagramUrl: "https://instagram.com/coachminh",
                tiktokUrl: "https://tiktok.com/@coachminh",
                websiteUrl: "https://coachminh.vn"
            }
        });
        assert.equal(updateStore1.status, 200);
        assert.equal(updateStore1.body.data.profile.avatarUrl, `/api/public/assets/${assetAvatarId}`);
        assert.equal(updateStore1.body.data.profile.coverImageUrl, `/api/public/assets/${assetCoverId}`);

        // Cross-store asset attachment on Store 2 using Store 1's asset -> rejected
        const crossStoreProfile = await requestJson(baseUrl, "PUT", `/api/profiles/${store2Id}`, {
            token: tokenA,
            body: {
                slug: "spa-two",
                shopName: "Spa Two",
                avatarUrl: `/api/public/assets/${assetAvatarId}`
            }
        });
        assert.equal(crossStoreProfile.status, 400);
        assert.equal(crossStoreProfile.body.code, "INVALID_ASSET_REFERENCE");

        // 7. Service imageUrl ownership & upload
        const upSvc = await uploadPngMultipart(baseUrl, "/api/website/assets", {
            token: tokenA,
            profileId: store2Id,
            filename: "svc.png"
        });
        assert.equal(upSvc.status, 201);
        const assetSvcId = upSvc.body.data.asset.id;

        const createSvcOk = await requestJson(baseUrl, "POST", "/api/services", {
            token: tokenA,
            profileId: store2Id,
            body: {
                name: "Facial Care",
                price: 350000,
                durationMinutes: 60,
                imageUrl: `/api/public/assets/${assetSvcId}`
            }
        });
        assert.equal(createSvcOk.status, 201);

        const createSvcCross = await requestJson(baseUrl, "POST", "/api/services", {
            token: tokenA,
            profileId: store2Id,
            body: {
                name: "Cross Asset Service",
                price: 200000,
                durationMinutes: 30,
                imageUrl: `/api/public/assets/${assetAvatarId}`
            }
        });
        assert.equal(createSvcCross.status, 400);
        assert.equal(createSvcCross.body.code, "INVALID_ASSET_REFERENCE");

        // 8. Gallery CRUD & Multi-store isolation
        const galCreate1 = await requestJson(baseUrl, "POST", "/api/gallery", {
            token: tokenA,
            profileId: store1Id,
            body: {
                assetId: assetGalleryId,
                caption: "Workshop 2026"
            }
        });
        assert.equal(galCreate1.status, 201);
        assert.equal(galCreate1.body.item.imageUrl, `/api/public/assets/${assetGalleryId}`);
        assert.equal(galCreate1.body.item.displayOrder, 0);

        const galCreate2 = await requestJson(baseUrl, "POST", "/api/gallery", {
            token: tokenA,
            profileId: store1Id,
            body: {
                imageUrl: "https://cdn.example.com/portfolio-2.jpg",
                caption: "Keynote Speaker"
            }
        });
        assert.equal(galCreate2.status, 201);
        assert.equal(galCreate2.body.item.displayOrder, 1);

        // Cross-store asset in gallery -> rejected
        const galCrossAsset = await requestJson(baseUrl, "POST", "/api/gallery", {
            token: tokenA,
            profileId: store1Id,
            body: { assetId: assetStore2Id, caption: "Should fail" }
        });
        assert.equal(galCrossAsset.status, 400);
        assert.equal(galCrossAsset.body.code, "INVALID_ASSET_REFERENCE");

        // Store 2 gallery must be empty
        const galListStore2 = await requestJson(baseUrl, "GET", "/api/gallery", {
            token: tokenA,
            profileId: store2Id
        });
        assert.equal(galListStore2.status, 200);
        assert.equal(galListStore2.body.items.length, 0);

        // Reorder Store 1 gallery
        const galReorder = await requestJson(baseUrl, "PATCH", "/api/gallery/reorder", {
            token: tokenA,
            profileId: store1Id,
            body: {
                orderedIds: [galCreate2.body.item.id, galCreate1.body.item.id]
            }
        });
        assert.equal(galReorder.status, 200);
        assert.equal(galReorder.body.items[0].id, galCreate2.body.item.id);
        assert.equal(galReorder.body.items[0].displayOrder, 0);
        assert.equal(galReorder.body.items[1].id, galCreate1.body.item.id);
        assert.equal(galReorder.body.items[1].displayOrder, 1);

        // Owner B cannot access Store 1 gallery
        const ownerBList = await requestJson(baseUrl, "GET", "/api/gallery", {
            token: tokenB,
            profileId: store1Id
        });
        assert.ok(ownerBList.status === 403 || ownerBList.status === 404);

        // 9. Public Asset Delivery for Avatar, Cover, Service, Gallery
        for (const aid of [assetAvatarId, assetCoverId, assetGalleryId, assetSvcId]) {
            const assetRes = await requestJson(baseUrl, "GET", `/api/public/assets/${aid}`);
            assert.equal(assetRes.status, 200, `Public asset ${aid} should return 200`);
            assert.equal(assetRes.headers["content-type"], "image/png");
            assert.equal(assetRes.buffer.length, TINY_PNG.length);
        }

        // Unreferenced asset (assetStore2Id) should NOT be publicly exposed -> 404
        const unrefAsset = await requestJson(baseUrl, "GET", `/api/public/assets/${assetStore2Id}`);
        assert.equal(unrefAsset.status, 404);

        // 10. Asset Delete Protection (409 ASSET_IN_USE)
        for (const [aid, pid] of [
            [assetAvatarId, store1Id],
            [assetCoverId, store1Id],
            [assetGalleryId, store1Id],
            [assetSvcId, store2Id]
        ]) {
            const delRes = await requestJson(baseUrl, "DELETE", `/api/website/assets/${aid}`, {
                token: tokenA,
                profileId: pid
            });
            assert.equal(delRes.status, 409, `Asset ${aid} in use should return 409`);
            assert.equal(delRes.body.code, "ASSET_IN_USE");
        }

        // Unreferenced asset can be deleted -> 200
        const delUnused = await requestJson(baseUrl, "DELETE", `/api/website/assets/${assetStore2Id}`, {
            token: tokenA,
            profileId: store2Id
        });
        assert.equal(delUnused.status, 200);

        // 11. Public Bio endpoint includes new fields & active gallery sorted
        // Add an inactive gallery item to verify it's excluded from public
        const galCreateHidden = await requestJson(baseUrl, "POST", "/api/gallery", {
            token: tokenA,
            profileId: store1Id,
            body: {
                imageUrl: "https://cdn.example.com/hidden.jpg",
                caption: "Hidden",
                isActive: false
            }
        });
        assert.equal(galCreateHidden.status, 201);

        const pubRes = await requestJson(baseUrl, "GET", "/api/public/coach-minh");
        assert.equal(pubRes.status, 200);
        const pubData = pubRes.body.data;
        assert.equal(pubData.businessType, "personal_brand");
        assert.equal(pubData.profile.coverImageUrl, `/api/public/assets/${assetCoverId}`);
        assert.equal(pubData.profile.publicEmail, "minh@coach.vn");
        assert.equal(pubData.profile.instagramUrl, "https://instagram.com/coachminh");
        assert.equal(pubData.profile.tiktokUrl, "https://tiktok.com/@coachminh");
        assert.equal(pubData.profile.websiteUrl, "https://coachminh.vn");
        assert.equal(pubData.gallery.length, 2);
        assert.equal(pubData.gallery[0].id, galCreate2.body.item.id);
        assert.equal(pubData.gallery[1].id, galCreate1.body.item.id);

        // Update & delete gallery item
        const galUpdate = await requestJson(baseUrl, "PUT", `/api/gallery/${galCreate2.body.item.id}`, {
            token: tokenA,
            profileId: store1Id,
            body: { caption: "Updated Keynote" }
        });
        assert.equal(galUpdate.status, 200);
        assert.equal(galUpdate.body.item.caption, "Updated Keynote");

        const galDelete = await requestJson(baseUrl, "DELETE", `/api/gallery/${galCreateHidden.body.item.id}`, {
            token: tokenA,
            profileId: store1Id
        });
        assert.equal(galDelete.status, 200);

        // 12. Backward compatibility when Phase 22 DB extensions are absent
        state.hasCoreBioExtensions = false;
        state.hasGalleryTable = false;
        const pubFallback = await requestJson(baseUrl, "GET", "/api/public/coach-minh");
        assert.equal(pubFallback.status, 200);
        assert.equal(pubFallback.body.data.profile.coverImageUrl, null);
        assert.equal(pubFallback.body.data.profile.publicEmail, null);
        assert.deepEqual(pubFallback.body.data.gallery, []);

        console.log("PHASE 22 GROUP 2 BIO FOUNDATION TESTS: ALL PASSED");
    } finally {
        server.close();
        dbConfig.getPool = originalGetPool;
        storageFactory.getStorageAdapter = originalGetStorageAdapter;
        fs.rmSync(tempStorageDir, { recursive: true, force: true });
    }
};

run().catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
