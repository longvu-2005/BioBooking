import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const backendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/backend");
const require = createRequire(path.join(backendRoot, "package.json"));

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-p17g3";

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

function makeDoc(headingText, extra = []) {
    return {
        schemaVersion: 1,
        pageMeta: { pageType: "bio", title: "Bio A1" },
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

const dbState = {
    accounts: new Map([
        [OWNER_A_ACC, { Id: OWNER_A_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B_ACC, { Id: OWNER_B_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        { Id: OWNER_A_PROF, AccountId: OWNER_A_ACC, ShopName: "Salon A" },
        { Id: OWNER_B_PROF, AccountId: OWNER_B_ACC, ShopName: "Salon B" }
    ],
    sites: [
        { Id: OWNER_A_SITE, ProfileId: OWNER_A_PROF, SiteName: "Site A", Status: "draft" },
        { Id: OWNER_B_SITE, ProfileId: OWNER_B_PROF, SiteName: "Site B", Status: "draft" }
    ],
    pages: [
        {
            Id: PAGE_A1_ID,
            SiteId: OWNER_A_SITE,
            PageType: "bio",
            Name: "Bio A1",
            Slug: "bio-a1",
            SeoDescription: null,
            IsHome: true,
            DraftJson: JSON.stringify(makeDoc("Publish v1", [{ id: "img1", type: "Image", props: { assetId: ASSET_A_ACTIVE } }])),
            PublishedJson: null,
            DraftVersion: 1,
            PublishedVersion: null,
            IsPublished: false,
            CreatedAt: new Date("2026-12-01T00:00:00.000Z"),
            UpdatedAt: new Date("2026-12-01T00:00:00.000Z"),
            PublishedAt: null
        },
        {
            Id: PAGE_A2_ID,
            SiteId: OWNER_A_SITE,
            PageType: "landing",
            Name: "Landing A2",
            Slug: "landing-a2",
            SeoDescription: null,
            IsHome: false,
            DraftJson: JSON.stringify(makeDoc("Other page")),
            PublishedJson: null,
            DraftVersion: 1,
            PublishedVersion: null,
            IsPublished: false,
            CreatedAt: new Date("2026-12-01T00:00:00.000Z"),
            UpdatedAt: new Date("2026-12-01T00:00:00.000Z"),
            PublishedAt: null
        }
    ],
    versions: [],
    assets: [
        { Id: ASSET_A_ACTIVE, SiteId: OWNER_A_SITE, IsDeleted: false },
        { Id: ASSET_A_DELETED, SiteId: OWNER_A_SITE, IsDeleted: true },
        { Id: ASSET_B_ACTIVE, SiteId: OWNER_B_SITE, IsDeleted: false }
    ],
    bookings: [{ Id: "bk-1", ProfileId: OWNER_A_PROF, Status: "pending" }],
    failOnVersionInsert: false,
    failOnPagePublishUpdate: false
};

const dbModulePath = require.resolve(path.join(backendRoot, "src/config/database.js"));
const realMssql = require("mssql");

// Serialize transactions in mock pool to simulate SQL Server UPDLOCK/HOLDLOCK row locks + snapshot rollback
let txMutex = Promise.resolve();

function cloneSnapshotState() {
    return {
        sites: JSON.parse(JSON.stringify(dbState.sites)),
        pages: JSON.parse(JSON.stringify(dbState.pages)),
        versions: JSON.parse(JSON.stringify(dbState.versions))
    };
}

function restoreSnapshotState(snap) {
    dbState.sites = snap.sites;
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
            if (q.includes("FROM dbo.WebsiteSites") && q.includes("WHERE Id = @SiteId")) {
                const s = dbState.sites.find((x) => x.Id === inputs.SiteId);
                return { recordset: s ? [{ Id: s.Id }] : [] };
            }
            if (q.includes("FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId")) {
                const s = dbState.sites.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE Id = @Id AND SiteId = @SiteId")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                return { recordset: p ? [p] : [] };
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
            if (q.includes("SELECT ISNULL(MAX(VersionNumber), 0) + 1 AS NextVersion FROM dbo.WebsitePageVersions")) {
                const pageVers = dbState.versions.filter((v) => v.PageId === inputs.PageId);
                const maxVer = pageVers.reduce((acc, v) => Math.max(acc, v.VersionNumber), 0);
                return { recordset: [{ NextVersion: maxVer + 1 }] };
            }
            if (q.startsWith("INSERT INTO dbo.WebsitePageVersions")) {
                if (dbState.failOnVersionInsert) {
                    dbState.failOnVersionInsert = false;
                    throw new Error("Simulated WebsitePageVersions INSERT failure");
                }
                const dup = dbState.versions.some(
                    (v) => v.PageId === inputs.PageId && v.VersionNumber === inputs.VersionNumber
                );
                if (dup) {
                    const err = new Error("Violation of UNIQUE KEY constraint UQ_WebsitePageVersions_Page_Ver");
                    err.number = 2627;
                    throw err;
                }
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
                if (dbState.failOnPagePublishUpdate) {
                    dbState.failOnPagePublishUpdate = false;
                    throw new Error("Simulated WebsitePages publish UPDATE failure");
                }
                const p = dbState.pages.find(
                    (x) =>
                        x.Id === inputs.Id &&
                        x.SiteId === inputs.SiteId &&
                        x.DraftVersion === inputs.ExpectedDraftVersion
                );
                if (!p) return { recordset: [] };
                p.PublishedJson = inputs.PublishedJson;
                p.PublishedVersion = inputs.PublishedVersion;
                p.IsPublished = true;
                p.PublishedAt = new Date();
                p.UpdatedAt = new Date();
                return { recordset: [p] };
            }
            if (q.startsWith("UPDATE dbo.WebsitePages SET DraftJson = @DraftJson")) {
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
            if (q.startsWith("UPDATE dbo.WebsiteSites SET Status = 'published'")) {
                const s = dbState.sites.find((x) => x.Id === inputs.SiteId);
                if (s) {
                    s.Status = "published";
                    s.UpdatedAt = new Date();
                }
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
            let preTxSnapshot = null;
            return {
                async begin() {
                    let prev = txMutex;
                    let resolver;
                    txMutex = new Promise((r) => {
                        resolver = r;
                    });
                    releaseLock = resolver;
                    await prev;
                    preTxSnapshot = cloneSnapshotState();
                },
                async commit() {
                    if (releaseLock) {
                        const r = releaseLock;
                        releaseLock = null;
                        r();
                    }
                },
                async rollback() {
                    if (preTxSnapshot) {
                        restoreSnapshotState(preTxSnapshot);
                        preTxSnapshot = null;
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

    await test("1-4. Auth & ownership: unauth 401, cross-owner 404, missing page 404, owner publish v1 -> 200", async () => {
        const unauth = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            body: { expectedDraftVersion: 1 }
        });
        assert.equal(unauth.status, 401);

        const cross = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerB,
            body: { expectedDraftVersion: 1 }
        });
        assert.equal(cross.status, 404);

        const missing = await apiReq("/api/website/pages/00000000-0000-4000-8000-000000000000/publish", {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 1 }
        });
        assert.equal(missing.status, 404);

        const draftBefore = dbState.pages[0].DraftJson;
        const ok = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 1, note: "Initial publish" }
        });
        assert.equal(ok.status, 200);
        assert.equal(ok.body.data.isPublished, true);
        assert.equal(ok.body.data.publishedVersion, 1);
        assert.equal(ok.body.data.draftVersion, 1);
        assert.equal(ok.body.data.siteStatus, "published");
        assert.equal(ok.body.data.note, "Initial publish");
        assert.ok(ok.body.data.publishedAt);

        assert.equal(dbState.pages[0].DraftJson, draftBefore);
        assert.equal(dbState.pages[0].DraftVersion, 1);
        assert.equal(dbState.pages[0].PublishedJson, draftBefore);
        assert.equal(dbState.versions.length, 1);
        assert.equal(dbState.versions[0].VersionNumber, 1);
        assert.equal(dbState.versions[0].Note, "Initial publish");
        assert.equal(dbState.versions[0].DocumentJson, draftBefore);
    });

    await test("5-13, 25-26. Save Draft v2 -> Publish creates v2, preserves v1 snapshot, other page & bookings untouched", async () => {
        const saveRes = await apiReq(`/api/website/pages/${PAGE_A1_ID}/draft`, {
            method: "PUT",
            token: tokenOwnerA,
            body: {
                expectedDraftVersion: 1,
                draftJson: makeDoc("Publish v2")
            }
        });
        assert.equal(saveRes.status, 200);
        assert.equal(saveRes.body.data.page.draftVersion, 2);

        const pub2 = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 2, note: "Second release" }
        });
        assert.equal(pub2.status, 200);
        assert.equal(pub2.body.data.publishedVersion, 2);
        assert.equal(pub2.body.data.draftVersion, 2);
        assert.equal(dbState.versions.length, 2);
        assert.equal(dbState.versions[0].VersionNumber, 1);
        assert.equal(dbState.versions[1].VersionNumber, 2);
        assert.ok(dbState.versions[1].DocumentJson.includes("Publish v2"));
        assert.equal(dbState.pages[1].IsPublished, false);
        assert.equal(dbState.bookings[0].Status, "pending");
    });

    await test("14-19. Reject missing expectedDraftVersion (400), stale expectedDraftVersion (409), invalid doc (400), missing/cross-site/deleted assets (400) without creating snapshot", async () => {
        const verCountBefore = dbState.versions.length;

        const noVer = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerA,
            body: {}
        });
        assert.equal(noVer.status, 400);

        const stale = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 1 }
        });
        assert.equal(stale.status, 409);
        assert.equal(stale.body.code, "DRAFT_VERSION_CONFLICT");

        // Temporarily inject invalid doc / invalid assets directly into DraftJson in DB to verify Publish re-validates Draft
        const savedValidDraft = dbState.pages[0].DraftJson;

        for (const badDraft of [
            { schemaVersion: 99 },
            makeDoc("Missing asset", [{ id: "i1", type: "Image", props: { assetId: ASSET_MISSING } }]),
            makeDoc("Cross site", [{ id: "i1", type: "Image", props: { assetId: ASSET_B_ACTIVE } }]),
            makeDoc("Soft deleted", [{ id: "i1", type: "Image", props: { assetId: ASSET_A_DELETED } }])
        ]) {
            dbState.pages[0].DraftJson = JSON.stringify(badDraft);
            const res = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: 2 }
            });
            assert.equal(res.status, 400);
        }

        dbState.pages[0].DraftJson = savedValidDraft;
        assert.equal(dbState.versions.length, verCountBefore);
    });

    await test("20-21. Atomicity: DB failure on Version INSERT or Page UPDATE rolls back completely", async () => {
        const verCountBefore = dbState.versions.length;
        const pubVerBefore = dbState.pages[0].PublishedVersion;

        dbState.failOnVersionInsert = true;
        const f1 = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 2 }
        });
        assert.equal(f1.status, 500);
        assert.equal(dbState.versions.length, verCountBefore);
        assert.equal(dbState.pages[0].PublishedVersion, pubVerBefore);

        dbState.failOnPagePublishUpdate = true;
        const f2 = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            token: tokenOwnerA,
            body: { expectedDraftVersion: 2 }
        });
        assert.equal(f2.status, 500);
        assert.equal(dbState.versions.length, verCountBefore);
        assert.equal(dbState.pages[0].PublishedVersion, pubVerBefore);
    });

    await test("22-24. Concurrent Publish requests create sequential distinct VersionNumbers without UQ violation", async () => {
        const verCountBefore = dbState.versions.length;
        const [p1, p2] = await Promise.all([
            apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: 2, note: "Concurrent A" }
            }),
            apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
                token: tokenOwnerA,
                body: { expectedDraftVersion: 2, note: "Concurrent B" }
            })
        ]);
        assert.equal(p1.status, 200);
        assert.equal(p2.status, 200);
        assert.equal(dbState.versions.length, verCountBefore + 2);
        const vers = [p1.body.data.publishedVersion, p2.body.data.publishedVersion].sort((a, b) => a - b);
        assert.deepEqual(vers, [3, 4]);
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
}

console.log(`\nP17_G3_PUBLISH_SUMMARY: ${passed}/${passed + failed} PASS`);
if (failed > 0) {
    process.exit(1);
}
