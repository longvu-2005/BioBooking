import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const backendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/backend");
const require = createRequire(path.join(backendRoot, "package.json"));

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-p17g4";

const OWNER_A_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_A_PROF = "22222222-2222-4222-8222-222222222222";
const OWNER_A_SITE = "33333333-3333-4333-8333-333333333333";
const PAGE_A1_ID = "aaaa1111-1111-4111-8111-111111111111";
const PAGE_A2_ID = "aaaa2222-2222-4222-8222-222222222222";

const OWNER_B_ACC = "44444444-4444-4444-8444-444444444444";
const OWNER_B_PROF = "55555555-5555-4555-8555-555555555555";
const OWNER_B_SITE = "66666666-6666-4666-8666-666666666666";
const PAGE_B1_ID = "bbbb1111-1111-4111-8111-111111111111";

const VER_A1_1 = "10000000-0000-4000-8000-000000000001";
const VER_A2_1 = "20000000-0000-4000-8000-000000000001";

function makeDoc(headingText) {
    return {
        schemaVersion: 1,
        pageMeta: { pageType: "landing", title: "Page" },
        globalStyles: {},
        sections: [
            {
                id: "sec_1",
                type: "section",
                children: [{ id: "hd_1", type: "Heading", props: { text: headingText, level: "h1" } }]
            }
        ]
    };
}

const dbState = {
    accounts: new Map([
        [OWNER_A_ACC, { Id: OWNER_A_ACC, FullName: "Chủ Tiệm A", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B_ACC, { Id: OWNER_B_ACC, FullName: "Chủ Tiệm B", Role: "owner", IsActive: true, SessionVersion: 1 }]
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
            PageType: "landing",
            Name: "Landing A1",
            Slug: "landing-a1",
            DraftJson: JSON.stringify(makeDoc("Draft A1")),
            PublishedJson: null,
            DraftVersion: 1,
            PublishedVersion: null,
            IsPublished: false,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: null
        },
        {
            Id: PAGE_A2_ID,
            SiteId: OWNER_A_SITE,
            PageType: "landing",
            Name: "Landing A2",
            Slug: "landing-a2",
            DraftJson: JSON.stringify(makeDoc("Draft A2")),
            PublishedJson: JSON.stringify(makeDoc("Published A2 v1")),
            DraftVersion: 1,
            PublishedVersion: 1,
            IsPublished: true,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: new Date()
        },
        {
            Id: PAGE_B1_ID,
            SiteId: OWNER_B_SITE,
            PageType: "landing",
            Name: "Landing B1",
            Slug: "landing-b1",
            DraftJson: JSON.stringify(makeDoc("Draft B1")),
            PublishedJson: null,
            DraftVersion: 1,
            PublishedVersion: null,
            IsPublished: false,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            PublishedAt: null
        }
    ],
    versions: [
        {
            Id: VER_A2_1,
            PageId: PAGE_A2_ID,
            VersionNumber: 1,
            DocumentJson: JSON.stringify(makeDoc("Published A2 v1")),
            Note: "Page A2 release",
            CreatedAt: new Date("2026-12-01T10:00:00.000Z"),
            CreatedBy: OWNER_A_ACC
        }
    ],
    failNextVersionQuery: false
};

const dbModulePath = require.resolve(path.join(backendRoot, "src/config/database.js"));
const realMssql = require("mssql");

let txMutex = Promise.resolve();
let verCounter = 10;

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
            if (q.includes("SELECT Id FROM dbo.WebsitePages WHERE Id = @Id AND SiteId = @SiteId")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                return { recordset: p ? [{ Id: p.Id }] : [] };
            }
            if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE Id = @Id AND SiteId = @SiteId")) {
                const p = dbState.pages.find((x) => x.Id === inputs.Id && x.SiteId === inputs.SiteId);
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets WHERE SiteId = @SiteId AND IsDeleted = 0 AND Id IN")) {
                return { recordset: [] };
            }
            if (q.includes("SELECT COUNT(*) AS TotalItems FROM dbo.WebsitePageVersions WHERE PageId = @PageId")) {
                if (dbState.failNextVersionQuery) {
                    dbState.failNextVersionQuery = false;
                    throw new Error("Simulated DB query failure");
                }
                const total = dbState.versions.filter((v) => v.PageId === inputs.PageId).length;
                return { recordset: [{ TotalItems: total }] };
            }
            if (q.includes("FROM dbo.WebsitePageVersions v") && q.includes("OFFSET @Offset ROWS")) {
                const filtered = dbState.versions
                    .filter((v) => v.PageId === inputs.PageId)
                    .sort((a, b) => b.VersionNumber - a.VersionNumber)
                    .slice(inputs.Offset, inputs.Offset + inputs.Limit)
                    .map((v) => ({
                        Id: v.Id,
                        PageId: v.PageId,
                        VersionNumber: v.VersionNumber,
                        Note: v.Note,
                        CreatedAt: v.CreatedAt,
                        CreatedBy: v.CreatedBy,
                        CreatedByName: dbState.accounts.get(v.CreatedBy)?.FullName ?? null
                    }));
                return { recordset: filtered };
            }
            if (q.includes("FROM dbo.WebsitePageVersions v") && q.includes("WHERE v.Id = @VersionId AND v.PageId = @PageId AND p.SiteId = @SiteId")) {
                const row = dbState.versions.find((v) => {
                    if (v.Id !== inputs.VersionId || v.PageId !== inputs.PageId) return false;
                    const page = dbState.pages.find((p) => p.Id === v.PageId);
                    return page && page.SiteId === inputs.SiteId;
                });
                if (!row) return { recordset: [] };
                return {
                    recordset: [
                        {
                            ...row,
                            CreatedByName: dbState.accounts.get(row.CreatedBy)?.FullName ?? null
                        }
                    ]
                };
            }
            if (q.includes("SELECT ISNULL(MAX(VersionNumber), 0) + 1 AS NextVersion FROM dbo.WebsitePageVersions")) {
                const maxVer = dbState.versions
                    .filter((v) => v.PageId === inputs.PageId)
                    .reduce((acc, v) => Math.max(acc, v.VersionNumber), 0);
                return { recordset: [{ NextVersion: maxVer + 1 }] };
            }
            if (q.startsWith("INSERT INTO dbo.WebsitePageVersions")) {
                verCounter += 1;
                const verRow = {
                    Id: verCounter === 11 ? VER_A1_1 : `10000000-0000-4000-8000-0000000000${verCounter}`,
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
                return { recordset: [p] };
            }
            if (q.startsWith("UPDATE dbo.WebsiteSites SET Status = 'published'")) {
                const s = dbState.sites.find((x) => x.Id === inputs.SiteId);
                if (s) s.Status = "published";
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
    return { status: res.status, body: await res.json() };
}

try {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    await test("1-4, 9. Auth, ownership, missing page, and empty unpublished history -> 200 []", async () => {
        const unauth = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions`);
        assert.equal(unauth.status, 401);

        const cross = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions`, { token: tokenOwnerB });
        assert.equal(cross.status, 404);

        const missing = await apiReq("/api/website/pages/00000000-0000-4000-8000-000000000000/versions", {
            token: tokenOwnerA
        });
        assert.equal(missing.status, 404);

        const emptyHist = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions`, { token: tokenOwnerA });
        assert.equal(emptyHist.status, 200);
        assert.deepEqual(emptyHist.body.data.items, []);
        assert.equal(emptyHist.body.data.pagination.totalItems, 0);
        assert.equal(emptyHist.body.data.pagination.limit, 10);
    });

    await test("10-17. Publish 12 versions -> DESC order, page 1 & page 2 disjoint, limit=50 ok, invalid query params -> 400", async () => {
        for (let i = 1; i <= 12; i += 1) {
            const pub = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
                method: "POST",
                token: tokenOwnerA,
                body: { expectedDraftVersion: 1, note: `Release #${i}` }
            });
            assert.equal(pub.status, 200);
        }

        const p1 = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions?page=1&limit=10`, { token: tokenOwnerA });
        assert.equal(p1.status, 200);
        assert.equal(p1.body.data.items.length, 10);
        assert.equal(p1.body.data.items[0].versionNumber, 12);
        assert.equal(p1.body.data.items[9].versionNumber, 3);
        assert.equal(p1.body.data.items[0].documentJson, undefined);
        assert.equal(p1.body.data.items[0].createdByName, "Chủ Tiệm A");
        assert.equal(p1.body.data.pagination.totalItems, 12);
        assert.equal(p1.body.data.pagination.totalPages, 2);

        const p2 = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions?page=2&limit=10`, { token: tokenOwnerA });
        assert.equal(p2.status, 200);
        assert.equal(p2.body.data.items.length, 2);
        assert.equal(p2.body.data.items[0].versionNumber, 2);
        assert.equal(p2.body.data.items[1].versionNumber, 1);

        const p1Ids = new Set(p1.body.data.items.map((x) => x.id));
        assert.ok(p2.body.data.items.every((x) => !p1Ids.has(x.id)));

        const maxLimit = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions?limit=50`, { token: tokenOwnerA });
        assert.equal(maxLimit.status, 200);
        assert.equal(maxLimit.body.data.items.length, 12);

        for (const badQuery of ["limit=51", "limit=0", "page=0", "page=-1", "page=1.5", "limit=abc"]) {
            const bad = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions?${badQuery}`, {
                token: tokenOwnerA
            });
            assert.equal(bad.status, 400, `Expected 400 for ${badQuery}, got ${bad.status}`);
        }
    });

    await test("5-8, 18-23. Version Detail: owner 200 parsed documentJson, cross-owner 404, cross-page 404, missing 404", async () => {
        const detail = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_1}`, {
            token: tokenOwnerA
        });
        assert.equal(detail.status, 200);
        assert.equal(detail.body.data.id, VER_A1_1);
        assert.equal(detail.body.data.pageId, PAGE_A1_ID);
        assert.equal(detail.body.data.versionNumber, 1);
        assert.equal(detail.body.data.note, "Release #1");
        assert.equal(detail.body.data.createdBy, OWNER_A_ACC);
        assert.equal(detail.body.data.createdByName, "Chủ Tiệm A");
        assert.ok(detail.body.data.createdAt);
        assert.equal(typeof detail.body.data.documentJson, "object");
        assert.equal(detail.body.data.documentJson.sections[0].children[0].props.text, "Draft A1");

        // Owner B cannot view Owner A's version
        const crossOwner = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_1}`, {
            token: tokenOwnerB
        });
        assert.equal(crossOwner.status, 404);

        // Version belongs to PAGE_A2_ID, requesting via PAGE_A1_ID must return 404
        const crossPage = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A2_1}`, {
            token: tokenOwnerA
        });
        assert.equal(crossPage.status, 404);

        const missingVer = await apiReq(
            `/api/website/pages/${PAGE_A1_ID}/versions/00000000-0000-4000-8000-000000000000`,
            { token: tokenOwnerA }
        );
        assert.equal(missingVer.status, 404);
    });

    await test("24-30. Immutable snapshots: Save Draft & new Publish do not alter v1 snapshot, no PUT/DELETE version routes, DB error handled safely", async () => {
        const snapBefore = dbState.versions.find((v) => v.Id === VER_A1_1).DocumentJson;

        const saveRes = await apiReq(`/api/website/pages/${PAGE_A1_ID}/draft`, {
            method: "PUT",
            token: tokenOwnerA,
            body: { expectedDraftVersion: 1, draftJson: makeDoc("Draft A1 v2") }
        });
        assert.equal(saveRes.status, 200);

        const pubRes = await apiReq(`/api/website/pages/${PAGE_A1_ID}/publish`, {
            method: "POST",
            token: tokenOwnerA,
            body: { expectedDraftVersion: 2, note: "Release #13" }
        });
        assert.equal(pubRes.status, 200);
        assert.equal(pubRes.body.data.publishedVersion, 13);
        assert.equal(dbState.versions.find((v) => v.Id === VER_A1_1).DocumentJson, snapBefore);

        const putVer = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_1}`, {
            method: "PUT",
            token: tokenOwnerA,
            body: {}
        });
        assert.equal(putVer.status, 404);

        const delVer = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions/${VER_A1_1}`, {
            method: "DELETE",
            token: tokenOwnerA
        });
        assert.equal(delVer.status, 404);

        dbState.failNextVersionQuery = true;
        const dbErr = await apiReq(`/api/website/pages/${PAGE_A1_ID}/versions`, { token: tokenOwnerA });
        assert.equal(dbErr.status, 500);
        assert.equal(dbErr.body.message, "Internal server error");
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
}

console.log(`\nP17_G4_VERSION_HISTORY_SUMMARY: ${passed}/${passed + failed} PASS`);
if (failed > 0) {
    process.exit(1);
}
