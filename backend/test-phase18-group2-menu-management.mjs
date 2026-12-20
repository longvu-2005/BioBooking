import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = __dirname;

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase18_group2_menu_secret_123456";
const tempStorageRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "longbio-p18g2-"));
process.env.STORAGE_PROVIDER = "local";
process.env.STORAGE_LOCAL_ROOT = tempStorageRoot;

const OWNER_REST_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_OTHER_ACC = "22222222-2222-4222-8222-222222222222";
const OWNER_SPA_ACC = "33333333-3333-4333-8333-333333333333";

const PROF_REST = "aaaa1111-1111-4111-8111-111111111111";
const PROF_OTHER = "bbbb2222-2222-4222-8222-222222222222";
const PROF_SPA = "cccc3333-3333-4333-8333-333333333333";

const SITE_REST = "d1111111-1111-4111-8111-111111111111";
const SITE_OTHER = "d2222222-2222-4222-8222-222222222222";

const ASSET_REST_ACTIVE = "e1111111-1111-4111-8111-111111111111";
const ASSET_REST_HIDDEN_ONLY = "e2222222-2222-4222-8222-222222222222";
const ASSET_REST_DELETED = "e3333333-3333-4333-8333-333333333333";
const ASSET_OTHER_ACTIVE = "e4444444-4444-4444-8444-444444444444";

const CAT_OTHER = "f1111111-1111-4111-8111-111111111111";

const PNG_BYTES = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from("fake-png-content-p18g2")
]);

const dbState = {
    accounts: new Map([
        [OWNER_REST_ACC, { Id: OWNER_REST_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_OTHER_ACC, { Id: OWNER_OTHER_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_SPA_ACC, { Id: OWNER_SPA_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        {
            Id: PROF_REST,
            AccountId: OWNER_REST_ACC,
            Slug: "pho-ngon",
            ShopName: "Phở Ngon",
            ThemeColor: "orange",
            IsPro: false,
            BusinessType: "restaurant"
        },
        {
            Id: PROF_OTHER,
            AccountId: OWNER_OTHER_ACC,
            Slug: "tra-sua-b",
            ShopName: "Trà Sữa B",
            ThemeColor: "pink",
            IsPro: false,
            BusinessType: "cafe"
        },
        {
            Id: PROF_SPA,
            AccountId: OWNER_SPA_ACC,
            Slug: "spa-c",
            ShopName: "Spa C",
            ThemeColor: "purple",
            IsPro: false,
            BusinessType: "spa_salon"
        }
    ],
    sites: [
        { Id: SITE_REST, ProfileId: PROF_REST, SiteName: "Site Rest", Status: "draft" },
        { Id: SITE_OTHER, ProfileId: PROF_OTHER, SiteName: "Site Other", Status: "draft" }
    ],
    pages: [],
    assets: [],
    menuCategories: [
        {
            Id: CAT_OTHER,
            ProfileId: PROF_OTHER,
            Name: "Trà trái cây",
            Description: null,
            SortOrder: 0,
            IsActive: true,
            CreatedAt: new Date(),
            UpdatedAt: new Date()
        }
    ],
    menuItems: []
};

let idCounter = 1;
const nextUuid = (prefix) => `${prefix}0000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`;

const dbModulePath = require.resolve(path.join(backendRoot, "src/config/database.js"));
const realMssql = require("mssql");
let txMutex = Promise.resolve();

function createRequestRunner() {
    const inputs = {};
    const reqObj = {
        input(name, _type, value) {
            inputs[name] = value;
            return reqObj;
        },
        async query(sqlText) {
            const q = sqlText.replace(/\s+/g, " ").trim();

            if (q.includes("COL_LENGTH(N'dbo.Profiles', N'BusinessType')")) {
                return { recordset: [{ HasBusinessType: 1, HasProfileModules: 1 }] };
            }
            if (q.includes("OBJECT_ID(N'dbo.MenuItems', N'U')")) {
                return { recordset: [{ HasMenuItems: 1 }] };
            }
            if (q.includes("FROM dbo.Accounts WHERE Id = @Id")) {
                const acc = dbState.accounts.get(inputs.Id);
                return { recordset: acc ? [acc] : [] };
            }
            if (q.includes("FROM dbo.Profiles p INNER JOIN dbo.Accounts a")) {
                const p = dbState.profiles.find((x) => {
                    const acc = dbState.accounts.get(x.AccountId);
                    return x.Slug.toLowerCase() === String(inputs.Slug).toLowerCase() && acc?.IsActive;
                });
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("FROM dbo.Profiles WHERE AccountId = @AccountId")) {
                const p = dbState.profiles.find((x) => x.AccountId === inputs.AccountId);
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id")) {
                const p = dbState.profiles.find((x) => x.Id === inputs.Id);
                return { recordset: p ? [{ BusinessType: p.BusinessType }] : [] };
            }
            if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
                return { recordset: [] };
            }
            if (q.includes("FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId")) {
                const s = dbState.sites.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.includes("FROM dbo.WebsitePages")) {
                return { recordset: [] };
            }
            if (q.includes("FROM dbo.WebsitePageVersions")) {
                return { recordset: [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets a INNER JOIN dbo.WebsiteSites s")) {
                const found = dbState.assets.find((a) => {
                    const site = dbState.sites.find((s) => s.Id === a.SiteId);
                    return (
                        a.Id.toLowerCase() === String(inputs.AssetId).toLowerCase() &&
                        site?.ProfileId === inputs.ProfileId &&
                        !a.IsDeleted
                    );
                });
                return { recordset: found ? [{ Id: found.Id, SiteId: found.SiteId }] : [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets") && q.includes("WHERE Id = @Id AND SiteId = @SiteId AND IsDeleted = 0")) {
                const a = dbState.assets.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.SiteId === inputs.SiteId && !x.IsDeleted
                );
                return { recordset: a ? [a] : [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets WHERE Id = @Id AND IsDeleted = 0")) {
                const a = dbState.assets.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && !x.IsDeleted
                );
                return { recordset: a ? [a] : [] };
            }
            if (q.startsWith("UPDATE dbo.WebsiteAssets SET IsDeleted = 1")) {
                const a = dbState.assets.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.SiteId === inputs.SiteId && !x.IsDeleted
                );
                if (!a) return { recordset: [] };
                a.IsDeleted = true;
                return { recordset: [{ Id: a.Id }] };
            }
            if (q.includes("FROM dbo.MenuItems mi INNER JOIN dbo.WebsiteSites s")) {
                const found = dbState.menuItems.some((mi) => {
                    const site = dbState.sites.find((s) => s.ProfileId === mi.ProfileId);
                    const cat = mi.CategoryId
                        ? dbState.menuCategories.find((c) => c.Id === mi.CategoryId && c.ProfileId === mi.ProfileId)
                        : null;
                    return (
                        site?.Id === inputs.SiteId &&
                        mi.AssetId?.toLowerCase() === String(inputs.AssetId).toLowerCase() &&
                        ["available", "sold_out"].includes(mi.AvailabilityStatus) &&
                        (!mi.CategoryId || cat?.IsActive)
                    );
                });
                return { recordset: found ? [{ Found: 1 }] : [] };
            }
            if (q.includes("FROM dbo.MenuItems") && q.includes("WHERE ProfileId = @ProfileId AND AssetId = @AssetId")) {
                const found = dbState.menuItems.some(
                    (mi) => mi.ProfileId === inputs.ProfileId && mi.AssetId?.toLowerCase() === String(inputs.AssetId).toLowerCase()
                );
                return { recordset: found ? [{ Found: 1 }] : [] };
            }
            if (q.includes("FROM dbo.MenuCategories c WHERE c.ProfileId = @ProfileId")) {
                const rows = dbState.menuCategories
                    .filter((c) => c.ProfileId === inputs.ProfileId)
                    .sort((a, b) => a.SortOrder - b.SortOrder)
                    .map((c) => ({
                        ...c,
                        ItemCount: dbState.menuItems.filter((i) => i.CategoryId === c.Id && i.ProfileId === c.ProfileId).length
                    }));
                return { recordset: rows };
            }
            if (q.includes("FROM dbo.MenuCategories WHERE ProfileId = @ProfileId AND IsActive = 1")) {
                return {
                    recordset: dbState.menuCategories
                        .filter((c) => c.ProfileId === inputs.ProfileId && c.IsActive)
                        .sort((a, b) => a.SortOrder - b.SortOrder)
                };
            }
            if (q.includes("SELECT Id FROM dbo.MenuCategories") && q.includes("WHERE Id = @Id AND ProfileId = @ProfileId")) {
                const found = dbState.menuCategories.find(
                    (c) => c.Id.toLowerCase() === String(inputs.Id).toLowerCase() && c.ProfileId === inputs.ProfileId
                );
                return { recordset: found ? [{ Id: found.Id }] : [] };
            }
            if (q.includes("SELECT Id FROM dbo.MenuCategories") && q.includes("WHERE ProfileId = @ProfileId")) {
                return {
                    recordset: dbState.menuCategories
                        .filter((c) => c.ProfileId === inputs.ProfileId)
                        .map((c) => ({ Id: c.Id }))
                };
            }
            if (q.startsWith("INSERT INTO dbo.MenuCategories")) {
                const row = {
                    Id: nextUuid("c"),
                    ProfileId: inputs.ProfileId,
                    Name: inputs.Name,
                    Description: inputs.Description ?? null,
                    SortOrder: inputs.SortOrder ?? 0,
                    IsActive: Boolean(inputs.IsActive),
                    CreatedAt: new Date(),
                    UpdatedAt: new Date()
                };
                dbState.menuCategories.push(row);
                return { recordset: [row] };
            }
            if (q.startsWith("UPDATE dbo.MenuCategories SET SortOrder = @SortOrder")) {
                const c = dbState.menuCategories.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (c) c.SortOrder = inputs.SortOrder;
                return { recordset: [] };
            }
            if (q.startsWith("UPDATE dbo.MenuCategories SET IsActive = @IsActive")) {
                const c = dbState.menuCategories.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!c) return { recordset: [] };
                c.IsActive = Boolean(inputs.IsActive);
                return { recordset: [c] };
            }
            if (q.startsWith("UPDATE dbo.MenuCategories SET")) {
                const c = dbState.menuCategories.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!c) return { recordset: [] };
                c.Name = inputs.Name;
                c.Description = inputs.Description ?? null;
                c.SortOrder = inputs.SortOrder;
                c.IsActive = Boolean(inputs.IsActive);
                return { recordset: [c] };
            }
            if (q.includes("SELECT COUNT(*) AS ItemCount FROM dbo.MenuItems") && q.includes("WHERE CategoryId = @CategoryId AND ProfileId = @ProfileId")) {
                const cnt = dbState.menuItems.filter(
                    (i) => i.CategoryId?.toLowerCase() === String(inputs.CategoryId).toLowerCase() && i.ProfileId === inputs.ProfileId
                ).length;
                return { recordset: [{ ItemCount: cnt }] };
            }
            if (q.startsWith("UPDATE dbo.MenuItems SET CategoryId = NULL")) {
                for (const i of dbState.menuItems) {
                    if (i.CategoryId?.toLowerCase() === String(inputs.CategoryId).toLowerCase() && i.ProfileId === inputs.ProfileId) {
                        i.CategoryId = null;
                    }
                }
                return { recordset: [] };
            }
            if (q.startsWith("DELETE FROM dbo.MenuCategories")) {
                const idx = dbState.menuCategories.findIndex(
                    (c) => c.Id.toLowerCase() === String(inputs.Id).toLowerCase() && c.ProfileId === inputs.ProfileId
                );
                if (idx >= 0) dbState.menuCategories.splice(idx, 1);
                return { recordset: [] };
            }
            if (q.includes("SELECT Id FROM dbo.MenuItems") && q.includes("WHERE ProfileId = @ProfileId")) {
                return {
                    recordset: dbState.menuItems
                        .filter((i) => i.ProfileId === inputs.ProfileId)
                        .map((i) => ({ Id: i.Id }))
                };
            }
            if (q.startsWith("INSERT INTO dbo.MenuItems")) {
                const row = {
                    Id: nextUuid("a"),
                    ProfileId: inputs.ProfileId,
                    CategoryId: inputs.CategoryId ?? null,
                    Name: inputs.Name,
                    Description: inputs.Description ?? null,
                    Price: Number(inputs.Price),
                    AssetId: inputs.AssetId ?? null,
                    AvailabilityStatus: inputs.AvailabilityStatus || "available",
                    IsFeatured: Boolean(inputs.IsFeatured),
                    SortOrder: inputs.SortOrder ?? 0,
                    CreatedAt: new Date(),
                    UpdatedAt: new Date()
                };
                dbState.menuItems.push(row);
                return { recordset: [{ Id: row.Id }] };
            }
            if (q.startsWith("UPDATE dbo.MenuItems SET AvailabilityStatus = @AvailabilityStatus")) {
                const i = dbState.menuItems.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!i) return { recordset: [] };
                i.AvailabilityStatus = inputs.AvailabilityStatus;
                return { recordset: [{ Id: i.Id }] };
            }
            if (q.startsWith("UPDATE dbo.MenuItems SET SortOrder = @SortOrder")) {
                const i = dbState.menuItems.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (i) i.SortOrder = inputs.SortOrder;
                return { recordset: [] };
            }
            if (q.startsWith("UPDATE dbo.MenuItems SET")) {
                const i = dbState.menuItems.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!i) return { recordset: [] };
                i.CategoryId = inputs.CategoryId ?? null;
                i.Name = inputs.Name;
                i.Description = inputs.Description ?? null;
                i.Price = Number(inputs.Price);
                i.AssetId = inputs.AssetId ?? null;
                i.AvailabilityStatus = inputs.AvailabilityStatus;
                i.IsFeatured = Boolean(inputs.IsFeatured);
                i.SortOrder = inputs.SortOrder;
                return { recordset: [{ Id: i.Id }] };
            }
            if (q.startsWith("DELETE FROM dbo.MenuItems")) {
                const idx = dbState.menuItems.findIndex(
                    (i) => i.Id.toLowerCase() === String(inputs.Id).toLowerCase() && i.ProfileId === inputs.ProfileId
                );
                if (idx < 0) return { recordset: [] };
                const [removed] = dbState.menuItems.splice(idx, 1);
                return { recordset: [{ Id: removed.Id }] };
            }
            if (q.includes("FROM dbo.MenuItems mi LEFT JOIN dbo.MenuCategories c") && q.includes("WHERE mi.Id = @Id AND mi.ProfileId = @ProfileId")) {
                const mi = dbState.menuItems.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!mi) return { recordset: [] };
                const cat = mi.CategoryId
                    ? dbState.menuCategories.find((c) => c.Id === mi.CategoryId && c.ProfileId === mi.ProfileId)
                    : null;
                const asset = mi.AssetId
                    ? dbState.assets.find((a) => a.Id.toLowerCase() === mi.AssetId.toLowerCase() && !a.IsDeleted)
                    : null;
                return {
                    recordset: [
                        {
                            ...mi,
                            CategoryName: cat?.Name ?? null,
                            AssetSiteId: asset?.SiteId ?? null
                        }
                    ]
                };
            }
            if (q.includes("FROM dbo.MenuItems mi LEFT JOIN dbo.MenuCategories c") && q.includes("mi.AvailabilityStatus IN ('available', 'sold_out')")) {
                const rows = dbState.menuItems
                    .filter((mi) => {
                        if (mi.ProfileId !== inputs.ProfileId) return false;
                        if (!["available", "sold_out"].includes(mi.AvailabilityStatus)) return false;
                        if (mi.CategoryId) {
                            const cat = dbState.menuCategories.find((c) => c.Id === mi.CategoryId && c.ProfileId === mi.ProfileId);
                            if (!cat || !cat.IsActive) return false;
                        }
                        return true;
                    })
                    .sort((a, b) => a.SortOrder - b.SortOrder);
                return { recordset: rows };
            }
            if (q.includes("FROM dbo.MenuItems mi LEFT JOIN dbo.MenuCategories c")) {
                const rows = dbState.menuItems
                    .filter((mi) => {
                        if (mi.ProfileId !== inputs.ProfileId) return false;
                        if (q.includes("mi.CategoryId IS NULL") && mi.CategoryId !== null) return false;
                        if (q.includes("mi.CategoryId = @CategoryId") && mi.CategoryId?.toLowerCase() !== String(inputs.CategoryId).toLowerCase()) {
                            return false;
                        }
                        if (q.includes("mi.AvailabilityStatus = @AvailabilityStatus") && mi.AvailabilityStatus !== inputs.AvailabilityStatus) {
                            return false;
                        }
                        if (q.includes("mi.Name LIKE @Search")) {
                            const needle = String(inputs.Search).replace(/%/g, "").toLowerCase();
                            if (!mi.Name.toLowerCase().includes(needle)) return false;
                        }
                        return true;
                    })
                    .sort((a, b) => a.SortOrder - b.SortOrder)
                    .map((mi) => {
                        const cat = mi.CategoryId
                            ? dbState.menuCategories.find((c) => c.Id === mi.CategoryId && c.ProfileId === mi.ProfileId)
                            : null;
                        const asset = mi.AssetId
                            ? dbState.assets.find((a) => a.Id.toLowerCase() === mi.AssetId.toLowerCase() && !a.IsDeleted)
                            : null;
                        return {
                            ...mi,
                            CategoryName: cat?.Name ?? null,
                            AssetSiteId: asset?.SiteId ?? null
                        };
                    });
                return { recordset: rows };
            }

            throw new Error(`Unhandled mock SQL: ${q}`);
        }
    };
    return reqObj;
}

function createMockPool() {
    return {
        request: createRequestRunner,
        transaction() {
            let release = null;
            return {
                async begin() {
                    const prev = txMutex;
                    let resolver;
                    txMutex = new Promise((r) => {
                        resolver = r;
                    });
                    release = resolver;
                    await prev;
                },
                async commit() {
                    if (release) {
                        const r = release;
                        release = null;
                        r();
                    }
                },
                async rollback() {
                    if (release) {
                        const r = release;
                        release = null;
                        r();
                    }
                },
                request: createRequestRunner
            };
        }
    };
}

require.cache[dbModulePath] = {
    id: dbModulePath,
    filename: dbModulePath,
    loaded: true,
    exports: {
        sql: realMssql,
        getPool: async () => createMockPool(),
        closePool: async () => {}
    }
};

const { getStorageAdapter, resetStorageAdapter } = require(path.join(backendRoot, "src/website/storage"));
resetStorageAdapter();
const adapter = getStorageAdapter();
const savedPub = await adapter.save(PNG_BYTES, { prefix: "sites/rest/assets", mimeType: "image/png", extension: "png" });
const savedHid = await adapter.save(PNG_BYTES, { prefix: "sites/rest/assets", mimeType: "image/png", extension: "png" });
const savedDel = await adapter.save(PNG_BYTES, { prefix: "sites/rest/assets", mimeType: "image/png", extension: "png" });

dbState.assets.push(
    { Id: ASSET_REST_ACTIVE, SiteId: SITE_REST, FileName: "pho.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedPub.storageKey, IsDeleted: false },
    { Id: ASSET_REST_HIDDEN_ONLY, SiteId: SITE_REST, FileName: "secret.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedHid.storageKey, IsDeleted: false },
    { Id: ASSET_REST_DELETED, SiteId: SITE_REST, FileName: "deleted.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedDel.storageKey, IsDeleted: true },
    { Id: ASSET_OTHER_ACTIVE, SiteId: SITE_OTHER, FileName: "other.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedPub.storageKey, IsDeleted: false }
);

const app = require(path.join(backendRoot, "src/app.js"));
const { signToken } = require(path.join(backendRoot, "src/utils/jwt.js"));

const tokenRest = signToken({ id: OWNER_REST_ACC, role: "owner", sessionVersion: 1 });
const tokenOther = signToken({ id: OWNER_OTHER_ACC, role: "owner", sessionVersion: 1 });
const tokenSpa = signToken({ id: OWNER_SPA_ACC, role: "owner", sessionVersion: 1 });

let server;
let baseUrl;

async function apiReq(urlPath, { method = "GET", token, body } = {}) {
    const res = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body !== undefined ? { "Content-Type": "application/json" } : {})
        },
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = text;
    }
    return { status: res.status, body: json };
}

let passed = 0;
let total = 0;

async function test(name, fn) {
    total += 1;
    try {
        await fn();
        passed += 1;
        console.log(`PASS: ${name}`);
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

try {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;

    await test("1. Module authorization: Spa owner rejected 403 MODULE_DISABLED; unauthenticated rejected 401", async () => {
        const unauth = await apiReq("/api/menu/categories");
        assert.equal(unauth.status, 401);

        const spaCat = await apiReq("/api/menu/categories", { token: tokenSpa });
        assert.equal(spaCat.status, 403);
        assert.equal(spaCat.body.code, "MODULE_DISABLED");

        const spaPublic = await apiReq("/api/public/spa-c/menu");
        assert.equal(spaPublic.status, 404);
    });

    let catMainId;
    let catDrinkId;

    await test("2. Category CRUD, status toggle, reorder, and ownership isolation", async () => {
        const c1 = await apiReq("/api/menu/categories", {
            method: "POST",
            token: tokenRest,
            body: { name: "Món nước", description: "Phở, bún", sortOrder: 0, isActive: true }
        });
        assert.equal(c1.status, 201);
        catMainId = c1.body.data.category.id;

        const c2 = await apiReq("/api/menu/categories", {
            method: "POST",
            token: tokenRest,
            body: { name: "Đồ uống", sortOrder: 1, isActive: true }
        });
        assert.equal(c2.status, 201);
        catDrinkId = c2.body.data.category.id;

        // Owner B cannot update or delete Owner A category
        const crossUpd = await apiReq(`/api/menu/categories/${catMainId}`, {
            method: "PUT",
            token: tokenOther,
            body: { name: "Hacked" }
        });
        assert.equal(crossUpd.status, 404);

        const toggle = await apiReq(`/api/menu/categories/${catDrinkId}/status`, {
            method: "PATCH",
            token: tokenRest,
            body: { isActive: false }
        });
        assert.equal(toggle.status, 200);
        assert.equal(toggle.body.data.category.isActive, false);

        const reordered = await apiReq("/api/menu/categories/reorder", {
            method: "PATCH",
            token: tokenRest,
            body: { orderedIds: [catDrinkId, catMainId] }
        });
        assert.equal(reordered.status, 200);
        assert.equal(reordered.body.data.categories[0].id, catDrinkId);
    });

    let itemPhoId;
    let itemSoldOutId;
    let itemHiddenId;

    await test("3. MenuItem CRUD, validation (price < 0, status, cross-profile category/asset), and filtering", async () => {
        const badPrice = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: { name: "Phở", price: -1000 }
        });
        assert.equal(badPrice.status, 400);
        assert.equal(badPrice.body.field, "price");

        const badStatus = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: { name: "Phở", price: 50000, availabilityStatus: "archived" }
        });
        assert.equal(badStatus.status, 400);
        assert.equal(badStatus.body.field, "availabilityStatus");

        const crossCat = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: { name: "Phở", price: 50000, categoryId: CAT_OTHER }
        });
        assert.equal(crossCat.status, 400);
        assert.equal(crossCat.body.field, "categoryId");

        const crossAsset = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: { name: "Phở", price: 50000, assetId: ASSET_OTHER_ACTIVE }
        });
        assert.equal(crossAsset.status, 400);
        assert.equal(crossAsset.body.code, "INVALID_ASSET_REFERENCE");

        const delAssetRef = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: { name: "Phở", price: 50000, assetId: ASSET_REST_DELETED }
        });
        assert.equal(delAssetRef.status, 400);

        const i1 = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: {
                categoryId: catMainId,
                name: "Phở Bò Tái",
                description: "Thịt bò tươi",
                price: 55000,
                assetId: ASSET_REST_ACTIVE,
                availabilityStatus: "available",
                isFeatured: true
            }
        });
        assert.equal(i1.status, 201);
        itemPhoId = i1.body.data.item.id;
        assert.ok(i1.body.data.item.imageUrl.includes("/api/website/assets/"));

        const i2 = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: {
                categoryId: catMainId,
                name: "Bún Bò Huế",
                price: 60000,
                availabilityStatus: "sold_out"
            }
        });
        assert.equal(i2.status, 201);
        itemSoldOutId = i2.body.data.item.id;

        const i3 = await apiReq("/api/menu/items", {
            method: "POST",
            token: tokenRest,
            body: {
                categoryId: catMainId,
                name: "Món Bí Mật",
                price: 99000,
                assetId: ASSET_REST_HIDDEN_ONLY,
                availabilityStatus: "hidden"
            }
        });
        assert.equal(i3.status, 201);
        itemHiddenId = i3.body.data.item.id;

        const searchRes = await apiReq("/api/menu/items?search=Phở", { token: tokenRest });
        assert.equal(searchRes.status, 200);
        assert.equal(searchRes.body.data.items.length, 1);
        assert.equal(searchRes.body.data.items[0].id, itemPhoId);

        const statusRes = await apiReq("/api/menu/items?status=sold_out", { token: tokenRest });
        assert.equal(statusRes.status, 200);
        assert.equal(statusRes.body.data.items.length, 1);
        assert.equal(statusRes.body.data.items[0].id, itemSoldOutId);
    });

    await test("4. Public Menu API & Public Asset delivery: excludes hidden items & inactive categories; includes sold_out", async () => {
        const pubMenu = await apiReq("/api/public/pho-ngon/menu");
        assert.equal(pubMenu.status, 200);
        assert.equal(pubMenu.body.data.categories.length, 1);
        assert.equal(pubMenu.body.data.categories[0].id, catMainId);

        const itemIds = pubMenu.body.data.items.map((i) => i.id);
        assert.ok(itemIds.includes(itemPhoId));
        assert.ok(itemIds.includes(itemSoldOutId));
        assert.ok(!itemIds.includes(itemHiddenId));
        assert.equal(pubMenu.body.data.profile.accountId, undefined);

        const pubImg = await fetch(`${baseUrl}/api/public/assets/${ASSET_REST_ACTIVE}`);
        assert.equal(pubImg.status, 200);

        const hiddenImg = await fetch(`${baseUrl}/api/public/assets/${ASSET_REST_HIDDEN_ONLY}`);
        assert.equal(hiddenImg.status, 404);
    });

    await test("5. Delete Category with items (409 -> ?unassign=true), Asset protection (409), Delete MenuItem preserves Asset", async () => {
        const delAssetInUse = await apiReq(`/api/website/assets/${ASSET_REST_ACTIVE}`, {
            method: "DELETE",
            token: tokenRest
        });
        assert.equal(delAssetInUse.status, 409);
        assert.equal(delAssetInUse.body.code, "ASSET_IN_USE");

        const delCatBlocked = await apiReq(`/api/menu/categories/${catMainId}`, {
            method: "DELETE",
            token: tokenRest
        });
        assert.equal(delCatBlocked.status, 409);
        assert.equal(delCatBlocked.body.code, "CATEGORY_HAS_ITEMS");

        const delCatUnassign = await apiReq(`/api/menu/categories/${catMainId}?unassign=true`, {
            method: "DELETE",
            token: tokenRest
        });
        assert.equal(delCatUnassign.status, 200);
        assert.equal(delCatUnassign.body.data.unassignedItemCount, 3);

        const delItem = await apiReq(`/api/menu/items/${itemPhoId}`, {
            method: "DELETE",
            token: tokenRest
        });
        assert.equal(delItem.status, 200);

        // Asset is NOT deleted when MenuItem is deleted
        const activeAsset = dbState.assets.find((a) => a.Id === ASSET_REST_ACTIVE);
        assert.equal(activeAsset.IsDeleted, false);
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    resetStorageAdapter();
    await fs.promises.rm(tempStorageRoot, { recursive: true, force: true });
}

console.log(`\nP18_G2_MENU_BACKEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
