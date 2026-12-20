import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const backendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/backend");
const require = createRequire(path.join(backendRoot, "package.json"));

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-p17g5";

const OWNER_A_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_A_PROF = "22222222-2222-4222-8222-222222222222";
const OWNER_A_SITE = "33333333-3333-4333-8333-333333333333";
const PAGE_A1_ID = "aaaa1111-1111-4111-8111-111111111111";
const PAGE_A2_ID = "aaaa2222-2222-4222-8222-222222222222";

const OWNER_B_ACC = "44444444-4444-4444-8444-444444444444";
const OWNER_B_PROF = "55555555-5555-4555-8555-555555555555";
const OWNER_B_SITE = "66666666-6666-4666-8666-666666666666";

const ASSET_A_ACTIVE = "a1111111-1111-4111-8111-111111111111";
const ASSET_A_DELETED = "a2222222-2222-4222-8222-222222222222";
const ASSET_B_ACTIVE = "b1111111-1111-4111-8111-111111111111";
const ASSET_MISSING = "f9999999-9999-4999-8999-999999999999";

const VER_A1_ACTIVE = "10000000-0000-4000-8000-000000000001";
const VER_A1_SOFT_DEL_ASSET = "10000000-0000-4000-8000-000000000002";
const VER_A1_CROSS_SITE = "10000000-0000-4000-8000-000000000003";
const VER_A1_MISSING_ASSET = "10000000-0000-4000-8000-000000000004";
const VER_A1_GALLERY_DEL = "10000000-0000-4000-8000-000000000005";
const VER_A2_OTHER_PAGE = "20000000-0000-4000-8000-000000000001";

function makeDoc(headingText, extraChildren = []) {
    return {
        schemaVersion: 1,
        pageMeta: { pageType: "landing", title: "Page" },
        globalStyles: {},
        sections: [
            {
                id: "sec_1",
                type: "section",
                children: [
                    { id: "hd_1", type: "Heading", props: { text: headingText, level: "h1" } },
                    ...extraChildren
                ]
            }
        ]
    };
}

const PUBLISHED_AT_ORIG = new Date("2026-12-01T12:00:00.000Z");
const PUBLISHED_JSON_ORIG = JSON.stringify(makeDoc("Current Published v2"));
const SNAPSHOT_V1_STR = JSON.stringify(
    makeDoc("Historical v1", [
        {
            id: "col_1",
            type: "Columns",
            children: [{ id: "img_1", type: "Image", props: { assetId: ASSET_A_ACTIVE } }]
        }
    ])
);

const dbState = {
    accounts: new Map([
        [OWNER_A_ACC, { Id: OWNER_A_ACC, FullName: "Owner A", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B_ACC, { Id: OWNER_B_ACC, FullName: "Owner B", Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        { Id: OWNER_A_PROF, AccountId: OWNER_A_ACC, ShopName: "Salon A" },
        { Id: OWNER_B_PROF, AccountId: OWNER_B_ACC, ShopName: "Salon B" }
    ],
    sites: [
        { Id: OWNER_A_SITE, ProfileId: OWNER_A_PROF, SiteName: "Site A", Status: "published" },
        { Id: OWNER_B_SITE, ProfileId: OWNER_B_PROF, SiteName: "Site B", Status: "draft" }
    ],
    pages: [
        {
            Id: PAGE_A1_ID,
            SiteId: OWNER_A_SITE,
            PageType: "landing",
            Name: "Landing A1",
            Slug: "landing-a1",
            DraftJson: JSON.stringify(makeDoc("Current Draft v3")),
            PublishedJson: PUBLISHED_JSON_ORIG,
            DraftVersion: 3,
            PublishedVersion: 2,
            IsPublished: true,
            CreatedAt: PUBLISHED_AT_ORIG,
            UpdatedAt: PUBLISHED_AT_ORIG,
            PublishedAt: PUBLISHED_AT_ORIG
        },
        {
            Id: PAGE_A2_ID,
            SiteId: OWNER_A_SITE,
            PageType: "landing",
            Name: "Landing A2",
            Slug: "landing-a2",
            DraftJson: JSON.stringify(makeDoc("Other page")),
            PublishedJson: null,
            DraftVersion: 1,
            PublishedVersion: null,
            IsPublished: false,
            CreatedAt: PUBLISHED_AT_ORIG,
            UpdatedAt: PUBLISHED_AT_ORIG,
            PublishedAt: null
        }
    ],
    versions: [
        {
            Id: VER_A1_ACTIVE,
            PageId: PAGE_A1_ID,
            VersionNumber: 1,
            DocumentJson: SNAPSHOT_V1_STR,
            Note: "v1 active",
            CreatedAt: PUBLISHED_AT_ORIG,
            CreatedBy: OWNER_A_ACC
        },
        {
            Id: VER_A1_SOFT_DEL_ASSET,
            PageId: PAGE_A1_ID,
            VersionNumber: 2,
            DocumentJson: JSON.stringify(
                makeDoc("v2 soft-deleted asset", [
                    {
                        id: "col_2",
                        type: "Columns",
                        children: [{ id: "img_2", type: "Image", props: { assetId: ASSET_A_DELETED } }]
                    }
                ])
            ),
            Note: "v2 soft-deleted",
            CreatedAt: PUBLISHED_AT_ORIG,
            CreatedBy: OWNER_A_ACC
        },
        {
            Id: VER_A1_CROSS_SITE,
            PageId: PAGE_A1_ID,
            VersionNumber: 3,
            DocumentJson: JSON.stringify(
                makeDoc("v3 cross-site", [{ id: "img_3", type: "Image", props: { assetId: ASSET_B_ACTIVE } }])
            ),
            Note: "v3 cross-site",
            CreatedAt: PUBLISHED_AT_ORIG,
            CreatedBy: OWNER_A_ACC
        },
        {
            Id: VER_A1_MISSING_ASSET,
            PageId: PAGE_A1_ID,
            VersionNumber: 4,
            DocumentJson: JSON.stringify(
                makeDoc("v4 missing", [{ id: "img_4", type: "Image", props: { assetId: ASSET_MISSING } }])
            ),
            Note: "v4 missing",
            CreatedAt: PUBLISHED_AT_ORIG,
            CreatedBy: OWNER_A_ACC
        },
        {
            Id: VER_A1_GALLERY_DEL,
            PageId: PAGE_A1_ID,
            VersionNumber: 5,
            DocumentJson: JSON.stringify(
                makeDoc("v5 gallery deleted", [
                    { id: "gal_5", type: "Gallery", props: { assetIds: [ASSET_A_ACTIVE, ASSET_A_DELETED] } }
                ])
            ),
            Note: "v5 gallery",
            CreatedAt: PUBLISHED_AT_ORIG,
            CreatedBy: OWNER_A_ACC
        },
        {
            Id: VER_A2_OTHER_PAGE,
            PageId: PAGE_A2_ID,
            VersionNumber: 1,
            DocumentJson: JSON.stringify(makeDoc("Page A2 v1")),
            Note: "other page",
            CreatedAt: PUBLISHED_AT_ORIG,
            CreatedBy: OWNER_A_ACC
        }
    ],
    assets: [
        { Id: ASSET_A_ACTIVE, SiteId: OWNER_A_SITE, IsDeleted: false, StorageKey: "sites/a/1.png" },
        { Id: ASSET_A_DELETED, SiteId: OWNER_A_SITE, IsDeleted: true, StorageKey: "sites/a/2.png" },
        { Id: ASSET_B_ACTIVE, SiteId: OWNER_B_SITE, IsDeleted: false, StorageKey: "sites/b/1.png" }
    ],
    bookings: [{ Id: "bk-1", ProfileId: OWNER_A_PROF, Status: "pending" }],
    failNextPageUpdate: false
};

const dbModulePath = require.resolve(path.join(backendRoot, "src/config/database.js"));
const realMssql = require("mssql");
let txMutex = Promise.resolve();

function cloneState() {
    return {
        pages: JSON.parse(JSON.stringify(dbState.pages)),
        versions: JSON.parse(JSON.stringify(dbState.versions))
    };
}

function restoreState(snap) {
    dbState.pages = snap.pages;
    dbState.versions = snap.versions;
}

function createRequestRunner() {
    const inputs = {};
    const reqObj = {
        input(name, _type, value) {
            inputs[name] = value;
            return reqObj;
        },
        async query(sqlText) {
            const q = sqlText.replace(/\s+/g, " ").trim();

            if (q.includes("FROM dbo.Accounts WHERE Id = @Id")) {
                const acc = dbState.accounts.get(inputs.Id);
                return { recordset: acc ? [acc] : [] };
            }
            if (q.includes("FROM dbo.Profiles WHERE AccountId = @AccountId")) {
                const p = dbState.profiles.find((x) => x.AccountId === inputs.AccountId);
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId")) {
                const s = dbState.sites.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE Id = @Id AND SiteId = @SiteId")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("FROM dbo.WebsitePageVersions") && q.includes("WHERE Id = @VersionId AND PageId = @PageId")) {
                const v = dbState.versions.find((x) => x.Id === inputs.VersionId && x.PageId === inputs.PageId);
                return { recordset: v ? [v] : [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets WHERE SiteId = @SiteId AND IsDeleted = 0 AND Id IN")) {
                const requestedIds = Object.keys(inputs)
                    .filter((k) => k.startsWith("AssetId"))
                    .map((k) => String(inputs[k]).toLowerCase());
                return {
                    recordset: dbState.assets
                        .filter(
                            (a) =>
                                a.SiteId.toLowerCase() === String(inputs.SiteId).toLowerCase() &&
                                !a.IsDeleted &&
                                requestedIds.includes(a.Id.toLowerCase())
                        )
                        .map((a) => ({ Id: a.Id }))
                };
            }
            if (q.startsWith("UPDATE dbo.WebsitePages SET DraftJson = @DraftJson")) {
                if (dbState.failNextPageUpdate) {
                    dbState.failNextPageUpdate = false;
                    throw new Error("Simulated SQL UPDATE failure");
                }
                const p = dbState.pages.find(
                    (x) =>
                        x.Id === inputs.Id &&
                        x.SiteId === inputs.SiteId &&
                        x.DraftVersion === inputs.ExpectedDraftVersion
                );
                if (!p) return { recordset: [] };
                p.DraftJson = inputs.DraftJson;
                p.DraftVersion += 1;
                p.UpdatedAt = new Date();
                return { recordset: [p] };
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
            let preSnap = null;
            return {
                async begin() {
                    const prev = txMutex;
                    let resolver;
                    txMutex = new Promise((r) => {
                        resolver = r;
                    });
                    releaseLock = resolver;
                    await prev;
                    preSnap = cloneState();
                },
                async commit() {
                    if (releaseLock) {
                        const r = releaseLock;
                        releaseLock = null;
                        r();
                    }
                },
                async rollback() {
                    if (preSnap) {
                        restoreState(preSnap);
                        preSnap = null;
                    }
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

async function apiReq(route, { method = "POST", token = null, body = undefined } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${route}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    return { status: res.status, body: await res.json() };
}

try {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    await test("1-6. Auth & ownership: unauth 401, cross-owner 404, missing page 404, missing version 404, cross-page version 404", async () => {
        const unauth = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            body: { expectedDraftVersion: 3 }
        });
        assert.equal(unauth.status, 401);

        const crossOwner = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            token: tokenOwnerB,
            body: { expectedDraftVersion: 3 }
        });
        assert.equal(crossOwner.status, 404);

        const missingPage = await apiReq(
            `/api/website/pages/00000000-0000-4000-8000-000000000000/versions/${VER_A1_ACTIVE}/restore`,
            { token: tokenOwnerA, body: { expectedDraftVersion: 3 } }
        );
        assert.equal(missingPage.status, 404);

        const missingVer = await apiReq(
            `/api/website/pages/${PAGE_A1_ID}/versions/00000000-0000-4000-8000-000000000000/restore`,
            { token: tokenOwnerA, body: { expectedDraftVersion: 3 } }
        );
        assert.equal(missingVer.status, 404);

        const crossPageVer = await apiReq(
            `/api/website/pages/${PAGE_A1_ID}/versions/${VER_A2_OTHER_PAGE}/restore`,
            { token: tokenOwnerA, body: { expectedDraftVersion: 3 } }
        );
        assert.equal(crossPageVer.status, 404);
    });

    await test("7-12, 17, 24-30. Owner restore active snapshot -> DraftJson replaced, DraftVersion +1, ignores client draftJson, Published* & Versions & Bookings untouched", async () => {
        const verCountBefore = dbState.versions.length;
        const ok = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            token: tokenOwnerA,
            body: {
                expectedDraftVersion: 3,
                draftJson: makeDoc("Client Injected Evil Doc")
            }
        });
        assert.equal(ok.status, 200);
        assert.equal(ok.body.data.pageId, PAGE_A1_ID);
        assert.equal(ok.body.data.restoredFromVersionId, VER_A1_ACTIVE);
        assert.equal(ok.body.data.restoredFromVersionNumber, 1);
        assert.equal(ok.body.data.draftVersion, 4);
        assert.equal(ok.body.data.isPublished, true);
        assert.equal(ok.body.data.publishedVersion, 2);

        const pageRow = dbState.pages[0];
        assert.equal(pageRow.DraftJson, SNAPSHOT_V1_STR);
        assert.equal(pageRow.DraftJson.includes("Client Injected Evil Doc"), false);
        assert.equal(pageRow.DraftVersion, 4);
        assert.equal(pageRow.PublishedJson, PUBLISHED_JSON_ORIG);
        assert.equal(pageRow.PublishedVersion, 2);
        assert.equal(pageRow.IsPublished, true);
        assert.equal(new Date(pageRow.PublishedAt).toISOString(), PUBLISHED_AT_ORIG.toISOString());
        assert.equal(dbState.sites[0].Status, "published");
        assert.equal(dbState.versions.length, verCountBefore);
        assert.equal(dbState.pages[1].DraftVersion, 1);
        assert.equal(dbState.bookings[0].Status, "pending");

        // Repeat restore with new expectedDraftVersion=4 -> DraftVersion=5
        const ok2 = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 4 }
        });
        assert.equal(ok2.status, 200);
        assert.equal(ok2.body.data.draftVersion, 5);
    });

    await test("13-16. Optimistic locking: missing expectedDraftVersion (400), stale (409), concurrent Restore (200+409), concurrent Restore vs Save Draft", async () => {
        const missingVer = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            token: tokenOwnerA,
            body: {}
        });
        assert.equal(missingVer.status, 400);

        const stale = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 3 }
        });
        assert.equal(stale.status, 409);
        assert.equal(stale.body.code, "DRAFT_VERSION_CONFLICT");

        const [r1, r2] = await Promise.all([
            apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: 5 }
            }),
            apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: 5 }
            })
        ]);
        assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [200, 409]);
        assert.equal(dbState.pages[0].DraftVersion, 6);

        // Concurrent Restore vs Save Draft with same expectedDraftVersion=6
        const [cRestore, cSave] = await Promise.all([
            apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: 6 }
            }),
            apiReq(`/api/website/pages/${PAGE_A1_ID}/draft`, {
                method: "PUT",
                token: tokenOwnerA,
                body: { expectedDraftVersion: 6, draftJson: makeDoc("Concurrent Save") }
            })
        ]);
        assert.deepEqual([cRestore.status, cSave.status].sort((a, b) => a - b), [200, 409]);
        assert.equal(dbState.pages[0].DraftVersion, 7);
    });

    await test("18-23. Asset validation: reject soft-deleted (nested Image & Gallery), cross-site, and missing asset with 400 INVALID_ASSET_REFERENCE without mutating DB", async () => {
        const draftBefore = dbState.pages[0].DraftJson;
        const verBefore = dbState.pages[0].DraftVersion;

        for (const badVerId of [
            VER_A1_SOFT_DEL_ASSET,
            VER_A1_CROSS_SITE,
            VER_A1_MISSING_ASSET,
            VER_A1_GALLERY_DEL
        ]) {
            const res = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${badVerId}/restore`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: verBefore }
            });
            assert.equal(res.status, 400, `Expected 400 for version ${badVerId}, got ${res.status}`);
            assert.equal(res.body.code, "INVALID_ASSET_REFERENCE");
        }

        // Verify soft-deleted asset stays IsDeleted=true
        assert.equal(dbState.assets.find((a) => a.Id === ASSET_A_DELETED).IsDeleted, true);
        assert.equal(dbState.pages[0].DraftJson, draftBefore);
        assert.equal(dbState.pages[0].DraftVersion, verBefore);
    });

    await test("31-32. DB failure on UPDATE rolls back cleanly without changing Draft or Published", async () => {
        const draftBefore = dbState.pages[0].DraftJson;
        const verBefore = dbState.pages[0].DraftVersion;

        dbState.failNextPageUpdate = true;
        const failRes = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_ACTIVE}/restore`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: verBefore }
        });
        assert.equal(failRes.status, 500);
        assert.equal(dbState.pages[0].DraftJson, draftBefore);
        assert.equal(dbState.pages[0].DraftVersion, verBefore);
        assert.equal(dbState.pages[0].PublishedJson, PUBLISHED_JSON_ORIG);
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
}

console.log(`\nP17_G5_RESTORE_SUMMARY: ${passed}/${passed + failed} PASS`);
if (failed > 0) {
    process.exit(1);
}
