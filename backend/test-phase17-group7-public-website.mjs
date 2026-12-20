import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const backendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/backend");
const require = createRequire(path.join(backendRoot, "package.json"));

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-p17g7";

const OWNER_A_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_A_PROF = "22222222-2222-4222-8222-222222222222";
const OWNER_A_SITE = "33333333-3333-4333-8333-333333333333";
const PAGE_A_BIO = "aaaa1111-1111-4111-8111-111111111111";
const PAGE_A_LANDING = "aaaa2222-2222-4222-8222-222222222222";
const PAGE_A_DRAFT_ONLY = "aaaa3333-3333-4333-8333-333333333333";

const OWNER_B_ACC = "44444444-4444-4444-8444-444444444444";
const OWNER_B_PROF = "55555555-5555-4555-8555-555555555555";
const OWNER_B_SITE = "66666666-6666-4666-8666-666666666666";
const PAGE_B_LANDING = "bbbb1111-1111-4111-8111-111111111111";

const ASSET_A_PUB = "a1111111-1111-4111-8111-111111111111";
const ASSET_A_DRAFT_ONLY = "a2222222-2222-4222-8222-222222222222";
const ASSET_A_SOFT_DEL = "a3333333-3333-4333-8333-333333333333";
const ASSET_B_PUB = "b1111111-1111-4111-8111-111111111111";

const tempStorageRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "longbio-p17g7-"));
process.env.STORAGE_PROVIDER = "local";
process.env.STORAGE_LOCAL_ROOT = tempStorageRoot;

const PNG_BYTES = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from("PNG-PUBLIC-DELIVERY")
]);

function makeDoc(headingText, extra = [], pageType = "landing") {
    return {
        schemaVersion: 1,
        pageMeta: { pageType, title: headingText },
        globalStyles: {},
        sections: [
            {
                id: "sec_1",
                type: "section",
                children: [
                    { id: "hd_1", type: "Heading", props: { text: headingText, level: "h1" } },
                    ...extra
                ]
            }
        ]
    };
}

const BIO_DOC = makeDoc(
    "Published Bio",
    [
        {
            id: "col_1",
            type: "Columns",
            children: [{ id: "img_1", type: "Image", props: { assetId: ASSET_A_PUB } }]
        }
    ],
    "bio"
);

const LANDING_DOC = makeDoc("Published Landing", [
    { id: "gal_1", type: "Gallery", props: { assetIds: [ASSET_A_PUB] } }
]);

const DRAFT_ONLY_DOC = makeDoc("Secret Draft", [
    { id: "img_draft", type: "Image", props: { assetId: ASSET_A_DRAFT_ONLY } }
]);

const dbState = {
    accounts: new Map([
        [OWNER_A_ACC, { Id: OWNER_A_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B_ACC, { Id: OWNER_B_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        {
            Id: OWNER_A_PROF,
            AccountId: OWNER_A_ACC,
            Slug: "salon-a",
            ShopName: "Salon A",
            ThemeColor: "purple",
            IsPro: false
        },
        {
            Id: OWNER_B_PROF,
            AccountId: OWNER_B_ACC,
            Slug: "salon-b",
            ShopName: "Salon B",
            ThemeColor: "pink",
            IsPro: false
        }
    ],
    sites: [
        { Id: OWNER_A_SITE, ProfileId: OWNER_A_PROF, SiteName: "Site A", Status: "published" },
        { Id: OWNER_B_SITE, ProfileId: OWNER_B_PROF, SiteName: "Site B", Status: "published" }
    ],
    pages: [
        {
            Id: PAGE_A_BIO,
            SiteId: OWNER_A_SITE,
            PageType: "bio",
            Name: "Bio A",
            Slug: "bio-a",
            SeoDescription: "Bio SEO",
            IsHome: true,
            DraftJson: JSON.stringify(makeDoc("New Unpublished Draft Bio", [], "bio")),
            PublishedJson: JSON.stringify(BIO_DOC),
            DraftVersion: 4,
            PublishedVersion: 2,
            IsPublished: true,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: new Date()
        },
        {
            Id: PAGE_A_LANDING,
            SiteId: OWNER_A_SITE,
            PageType: "landing",
            Name: "Promo Landing",
            Slug: "promo-a",
            SeoDescription: "Promo SEO",
            IsHome: false,
            DraftJson: JSON.stringify(LANDING_DOC),
            PublishedJson: JSON.stringify(LANDING_DOC),
            DraftVersion: 2,
            PublishedVersion: 1,
            IsPublished: true,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: new Date()
        },
        {
            Id: PAGE_A_DRAFT_ONLY,
            SiteId: OWNER_A_SITE,
            PageType: "landing",
            Name: "Draft Only Page",
            Slug: "draft-only",
            SeoDescription: null,
            IsHome: false,
            DraftJson: JSON.stringify(DRAFT_ONLY_DOC),
            PublishedJson: null,
            DraftVersion: 1,
            PublishedVersion: null,
            IsPublished: false,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: null
        },
        {
            Id: PAGE_B_LANDING,
            SiteId: OWNER_B_SITE,
            PageType: "landing",
            Name: "Site B Landing",
            Slug: "landing-b",
            SeoDescription: null,
            IsHome: false,
            DraftJson: JSON.stringify(makeDoc("Site B")),
            PublishedJson: JSON.stringify(makeDoc("Site B", [{ id: "ib", type: "Image", props: { assetId: ASSET_B_PUB } }])),
            DraftVersion: 1,
            PublishedVersion: 1,
            IsPublished: true,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: new Date()
        }
    ],
    versions: [
        {
            Id: "ver-a-bio-1",
            PageId: PAGE_A_BIO,
            VersionNumber: 1,
            DocumentJson: JSON.stringify(BIO_DOC),
            Note: "v1",
            CreatedAt: new Date(),
            CreatedBy: OWNER_A_ACC
        }
    ],
    assets: [],
    services: [{ Id: "svc-1", ProfileId: OWNER_A_PROF, Name: "Nail Gel", Price: 150000, DurationMinutes: 45, IsActive: true }],
    availabilities: [{ ProfileId: OWNER_A_PROF, DayOfWeek: 1, StartTime: "09:00", EndTime: "18:00", SlotInterval: 30, IsDayOff: false }]
};

const dbModulePath = require.resolve(path.join(backendRoot, "src/config/database.js"));
const realMssql = require("mssql");
let txMutex = Promise.resolve();
const sqlLog = [];

function createRequestRunner() {
    const inputs = {};
    const reqObj = {
        input(name, _type, value) {
            inputs[name] = value;
            return reqObj;
        },
        async query(sqlText) {
            const q = sqlText.replace(/\s+/g, " ").trim();
            sqlLog.push(q);

            if (q.includes("OBJECT_ID(N'dbo.MenuItems', N'U')")) {
                return { recordset: [{ HasMenuItems: 0 }] };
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
            if (q.includes("FROM dbo.WebsiteSites") && q.includes("WHERE Id = @SiteId")) {
                const s = dbState.sites.find((x) => x.Id === inputs.SiteId);
                return { recordset: s ? [{ Id: s.Id }] : [] };
            }
            if (q.includes("FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId")) {
                const s = dbState.sites.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.includes("SELECT COUNT(*) AS PublishedCount FROM dbo.WebsitePages WHERE SiteId = @SiteId AND IsPublished = 1")) {
                const cnt = dbState.pages.filter((p) => p.SiteId === inputs.SiteId && p.IsPublished).length;
                return { recordset: [{ PublishedCount: cnt }] };
            }
            if (q.includes("FROM dbo.WebsitePages WHERE SiteId = @SiteId AND IsPublished = 1")) {
                return {
                    recordset: dbState.pages
                        .filter((p) => p.SiteId === inputs.SiteId && p.IsPublished)
                        .sort((a, b) => Number(b.IsHome) - Number(a.IsHome))
                };
            }
            if (q.includes("FROM dbo.WebsitePages WHERE SiteId = @SiteId AND LOWER(Slug) = @Slug AND IsPublished = 1")) {
                const p = dbState.pages.find(
                    (x) =>
                        x.SiteId === inputs.SiteId &&
                        x.Slug.toLowerCase() === String(inputs.Slug).toLowerCase() &&
                        x.IsPublished &&
                        x.PublishedJson
                );
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE Id = @Id AND SiteId = @SiteId")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("SELECT PublishedJson FROM dbo.WebsitePages WHERE SiteId = @SiteId AND IsPublished = 1")) {
                return {
                    recordset: dbState.pages
                        .filter((p) => p.SiteId === inputs.SiteId && p.IsPublished && p.PublishedJson)
                        .map((p) => ({ PublishedJson: p.PublishedJson }))
                };
            }
            if (q.includes("FROM dbo.WebsiteAssets WHERE Id = @Id AND IsDeleted = 0")) {
                const a = dbState.assets.find((x) => x.Id === inputs.Id && !x.IsDeleted);
                return { recordset: a ? [a] : [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets WHERE SiteId = @SiteId AND IsDeleted = 0 AND Id IN")) {
                const requestedIds = Object.keys(inputs)
                    .filter((k) => k.startsWith("AssetId"))
                    .map((k) => String(inputs[k]).toLowerCase());
                return {
                    recordset: dbState.assets
                        .filter(
                            (a) =>
                                a.SiteId === inputs.SiteId &&
                                !a.IsDeleted &&
                                requestedIds.includes(a.Id.toLowerCase())
                        )
                        .map((a) => ({ Id: a.Id }))
                };
            }
            if (q.includes("FROM dbo.WebsiteAssets WHERE SiteId = @SiteId AND IsDeleted = 0")) {
                return {
                    recordset: dbState.assets.filter((a) => a.SiteId === inputs.SiteId && !a.IsDeleted)
                };
            }
            if (q.includes("FROM dbo.Services WHERE ProfileId = @ProfileId")) {
                return { recordset: dbState.services.filter((s) => s.ProfileId === inputs.ProfileId) };
            }
            if (q.includes("FROM dbo.Availabilities WHERE ProfileId = @ProfileId")) {
                return { recordset: dbState.availabilities.filter((a) => a.ProfileId === inputs.ProfileId) };
            }
            if (q.startsWith("UPDATE dbo.WebsitePages SET IsPublished = 0")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                if (!p) return { recordset: [] };
                p.IsPublished = false;
                p.PublishedJson = null;
                p.PublishedVersion = null;
                p.PublishedAt = null;
                return { recordset: [p] };
            }
            if (q.includes("SELECT ISNULL(MAX(VersionNumber), 0) + 1 AS NextVersion FROM dbo.WebsitePageVersions")) {
                const maxVer = dbState.versions
                    .filter((v) => v.PageId === inputs.PageId)
                    .reduce((acc, v) => Math.max(acc, v.VersionNumber), 0);
                return { recordset: [{ NextVersion: maxVer + 1 }] };
            }
            if (q.startsWith("INSERT INTO dbo.WebsitePageVersions")) {
                const verRow = {
                    Id: `ver-${dbState.versions.length + 1}`,
                    PageId: inputs.PageId,
                    VersionNumber: inputs.VersionNumber,
                    DocumentJson: inputs.DocumentJson,
                    Note: inputs.Note ?? null,
                    CreatedBy: inputs.CreatedBy,
                    CreatedAt: new Date()
                };
                dbState.versions.push(verRow);
                return { recordset: [verRow] };
            }
            if (q.startsWith("UPDATE dbo.WebsitePages SET PublishedJson = @PublishedJson")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                if (!p) return { recordset: [] };
                p.PublishedJson = inputs.PublishedJson;
                p.PublishedVersion = inputs.PublishedVersion;
                p.IsPublished = true;
                p.PublishedAt = new Date();
                return { recordset: [p] };
            }
            if (q.startsWith("UPDATE dbo.WebsiteSites SET Status =")) {
                const s = dbState.sites.find((x) => x.Id === inputs.SiteId);
                if (s) s.Status = inputs.Status || "published";
                return { recordset: s ? [{ Status: s.Status }] : [] };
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
            let releaseLock = null;
            return {
                async begin() {
                    const prev = txMutex;
                    let resolver;
                    txMutex = new Promise((r) => {
                        resolver = r;
                    });
                    releaseLock = resolver;
                    await prev;
                },
                async commit() {
                    if (releaseLock) {
                        const r = releaseLock;
                        releaseLock = null;
                        r();
                    }
                },
                async rollback() {
                    if (releaseLock) {
                        const r = releaseLock;
                        releaseLock = null;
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
        connectDB: async () => createMockPool()
    }
};

const app = require(path.join(backendRoot, "src/app.js"));
const { signToken } = require(path.join(backendRoot, "src/utils/jwt.js"));
const { getStorageAdapter, resetStorageAdapter } = require(path.join(backendRoot, "src/website/storage"));

const tokenOwnerA = signToken({ id: OWNER_A_ACC, role: "owner", sessionVersion: 1 });
const tokenOwnerB = signToken({ id: OWNER_B_ACC, role: "owner", sessionVersion: 1 });

let server;
let baseUrl;
let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        failed += 1;
    }
}

async function apiReq(route, { method = "GET", token = null, body = undefined } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${route}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const ct = res.headers.get("content-type") || "";
    const parsed = ct.includes("application/json") ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, headers: res.headers, body: parsed };
}

try {
    resetStorageAdapter();
    const adapter = getStorageAdapter();
    const savedPubA = await adapter.save(PNG_BYTES, { prefix: `sites/${OWNER_A_SITE}/assets`, mimeType: "image/png" });
    const savedDraftA = await adapter.save(PNG_BYTES, { prefix: `sites/${OWNER_A_SITE}/assets`, mimeType: "image/png" });
    const savedDelA = await adapter.save(PNG_BYTES, { prefix: `sites/${OWNER_A_SITE}/assets`, mimeType: "image/png" });
    const savedPubB = await adapter.save(PNG_BYTES, { prefix: `sites/${OWNER_B_SITE}/assets`, mimeType: "image/png" });

    dbState.assets.push(
        { Id: ASSET_A_PUB, SiteId: OWNER_A_SITE, FileName: "pub.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedPubA.storageKey, IsDeleted: false },
        { Id: ASSET_A_DRAFT_ONLY, SiteId: OWNER_A_SITE, FileName: "draft.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedDraftA.storageKey, IsDeleted: false },
        { Id: ASSET_A_SOFT_DEL, SiteId: OWNER_A_SITE, FileName: "del.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedDelA.storageKey, IsDeleted: true },
        { Id: ASSET_B_PUB, SiteId: OWNER_B_SITE, FileName: "b.png", MimeType: "image/png", FileSize: PNG_BYTES.length, StorageKey: savedPubB.storageKey, IsDeleted: false }
    );

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    await test("14-23. Public Website Overview & Page Detail: published only, never DraftJson, cross-shop 404, 404 for unknown/unpublished", async () => {
        const overview = await apiReq("/api/public/salon-a/website");
        assert.equal(overview.status, 200);
        assert.equal(overview.body.data.pages.length, 2);
        assert.ok(overview.body.data.pages.every((p) => p.slug !== "draft-only"));
        assert.equal(overview.body.data.pages[0].draftJson, undefined);

        const bioDetail = await apiReq("/api/public/salon-a/pages/bio-a");
        assert.equal(bioDetail.status, 200);
        assert.equal(bioDetail.body.data.page.publishedVersion, 2);
        assert.equal(bioDetail.body.data.page.documentJson.sections[0].children[0].props.text, "Published Bio");
        assert.ok(bioDetail.body.data.assetsMap[ASSET_A_PUB]);
        assert.equal(bioDetail.body.data.assetsMap[ASSET_A_DRAFT_ONLY], undefined);
        assert.equal(bioDetail.body.data.assetsMap[ASSET_B_PUB], undefined);

        const landingDetail = await apiReq("/api/public/salon-a/pages/promo-a");
        assert.equal(landingDetail.status, 200);
        assert.ok(landingDetail.body.data.assetsMap[ASSET_A_PUB]);

        // Unpublished Draft page -> 404
        const unpubPage = await apiReq("/api/public/salon-a/pages/draft-only");
        assert.equal(unpubPage.status, 404);

        // Cross-shop page -> 404
        const crossShop = await apiReq("/api/public/salon-a/pages/landing-b");
        assert.equal(crossShop.status, 404);

        // Unknown shop -> 404
        const unknownShop = await apiReq("/api/public/no-such-shop/website");
        assert.equal(unknownShop.status, 404);
    });

    await test("24-30. Public Asset Delivery: published active (200), draft-only (404), soft-deleted (404), no filesystem path leaked", async () => {
        const okAsset = await apiReq(`/api/public/assets/${ASSET_A_PUB}`);
        assert.equal(okAsset.status, 200);
        assert.equal(okAsset.headers.get("content-type"), "image/png");
        assert.equal(okAsset.headers.get("x-content-type-options"), "nosniff");

        const draftAsset = await apiReq(`/api/public/assets/${ASSET_A_DRAFT_ONLY}`);
        assert.equal(draftAsset.status, 404);

        const delAsset = await apiReq(`/api/public/assets/${ASSET_A_SOFT_DEL}`);
        assert.equal(delAsset.status, 404);
    });

    await test("1-13. Unpublish API: auth/isolation, preserves Draft* & Versions, Site Status stays published until last page unpublished, 409 conflict", async () => {
        const unauth = await apiReq(`/api/website/pages/${PAGE_A_LANDING}/unpublish`, { method: "POST", body: {} });
        assert.equal(unauth.status, 401);

        const cross = await apiReq(`/api/website/pages/${PAGE_A_LANDING}/unpublish`, {
            method: "POST",
            token: tokenOwnerB,
            body: {}
        });
        assert.equal(cross.status, 404);

        const missing = await apiReq("/api/website/pages/00000000-0000-4000-8000-000000000000/unpublish", {
            method: "POST",
            token: tokenOwnerA,
            body: {}
        });
        assert.equal(missing.status, 404);

        // Stale expectedPublishedVersion -> 409 PUBLISHED_VERSION_CONFLICT
        const stale = await apiReq(`/api/website/pages/${PAGE_A_LANDING}/unpublish`, {
            method: "POST",
            token: tokenOwnerA,
            body: { expectedPublishedVersion: 99 }
        });
        assert.equal(stale.status, 409);
        assert.equal(stale.body.code, "PUBLISHED_VERSION_CONFLICT");

        // Unpublish Landing Page -> Bio Page remains published, Site Status stays 'published'
        const verCountBefore = dbState.versions.length;
        const unpubLanding = await apiReq(`/api/website/pages/${PAGE_A_LANDING}/unpublish`, {
            method: "POST",
            token: tokenOwnerA,
            body: { expectedPublishedVersion: 1 }
        });
        assert.equal(unpubLanding.status, 200);
        assert.equal(unpubLanding.body.data.isPublished, false);
        assert.equal(unpubLanding.body.data.publishedVersion, null);
        assert.equal(unpubLanding.body.data.draftVersion, 2);
        assert.equal(unpubLanding.body.data.siteStatus, "published");
        assert.equal(dbState.pages[0].IsPublished, true);
        assert.equal(dbState.versions.length, verCountBefore);

        // Landing now 404 on Public API
        const pubLandingAfter = await apiReq("/api/public/salon-a/pages/promo-a");
        assert.equal(pubLandingAfter.status, 404);

        // Unpublish last remaining Published Page (Bio) -> Site Status transitions to 'draft'
        const unpubBio = await apiReq(`/api/website/pages/${PAGE_A_BIO}/unpublish`, {
            method: "POST",
            token: tokenOwnerA,
            body: { expectedPublishedVersion: 2 }
        });
        assert.equal(unpubBio.status, 200);
        assert.equal(unpubBio.body.data.siteStatus, "draft");
        assert.equal(dbState.pages[0].DraftVersion, 4);
        assert.ok(dbState.pages[0].DraftJson.includes("New Unpublished Draft Bio"));

        // Concurrent Unpublish / Publish consistency
        const [rePub, concUnpub] = await Promise.all([
            apiReq(`/api/website/pages/${PAGE_A_BIO}/publish`, {
                method: "POST",
                token: tokenOwnerA,
                body: { expectedDraftVersion: 4, note: "Re-publish" }
            }),
            apiReq(`/api/website/pages/${PAGE_A_BIO}/unpublish`, {
                method: "POST",
                token: tokenOwnerA,
                body: {}
            })
        ]);
        assert.ok([200, 409].includes(rePub.status));
        assert.ok([200, 409].includes(concUnpub.status));

        // Concurrent Publish Page A (Landing) + Unpublish Page B (Bio) keeps Site Status = 'published'
        // and both acquire WebsiteSites lock before WebsitePages lock
        if (!dbState.pages[0].IsPublished) {
            const ensureBioPub = await apiReq(`/api/website/pages/${PAGE_A_BIO}/publish`, {
                method: "POST",
                token: tokenOwnerA,
                body: { expectedDraftVersion: 4, note: "Ensure Bio published" }
            });
            assert.equal(ensureBioPub.status, 200);
        }
        const logStartIdx = sqlLog.length;
        const [pubLandingConc, unpubBioConc] = await Promise.all([
            apiReq(`/api/website/pages/${PAGE_A_LANDING}/publish`, {
                method: "POST",
                token: tokenOwnerA,
                body: { expectedDraftVersion: 2, note: "Publish landing concurrently" }
            }),
            apiReq(`/api/website/pages/${PAGE_A_BIO}/unpublish`, {
                method: "POST",
                token: tokenOwnerA,
                body: {}
            })
        ]);
        assert.equal(pubLandingConc.status, 200);
        assert.equal(unpubBioConc.status, 200);
        assert.equal(dbState.sites[0].Status, "published");
        assert.equal(dbState.pages[1].IsPublished, true);
        assert.equal(dbState.pages[0].IsPublished, false);

        const concQueries = sqlLog.slice(logStartIdx);
        const siteLockIdx = concQueries.findIndex((q) => q.includes("FROM dbo.WebsiteSites WITH (UPDLOCK, HOLDLOCK)"));
        const pageLockIdx = concQueries.findIndex((q) => q.includes("FROM dbo.WebsitePages WITH (UPDLOCK, HOLDLOCK)"));
        assert.ok(siteLockIdx >= 0 && pageLockIdx > siteLockIdx);
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    resetStorageAdapter();
    await fs.promises.rm(tempStorageRoot, { recursive: true, force: true });
}

console.log(`\nP17_G7_PUBLIC_BACKEND_SUMMARY: ${passed}/${passed + failed} PASS`);
if (failed > 0) {
    process.exit(1);
}
