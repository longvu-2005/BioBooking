import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = __dirname;

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase18_group1_test_secret_123456";
const jwt = require(path.join(backendRoot, "node_modules/jsonwebtoken"));

const OWNER_A_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_B_ACC = "22222222-2222-4222-8222-222222222222";
const OWNER_NEW_ACC = "33333333-3333-4333-8333-333333333333";
const ADMIN_ACC = "44444444-4444-4444-8444-444444444444";

const PROF_A = "aaaa1111-1111-4111-8111-111111111111";
const PROF_B = "bbbb2222-2222-4222-8222-222222222222";

const dbState = {
    accounts: new Map([
        [OWNER_A_ACC, { Id: OWNER_A_ACC, Email: "a@longbio.test", FullName: "Owner A", Role: "owner", IsActive: true, SessionVersion: 1, CreatedAt: new Date() }],
        [OWNER_B_ACC, { Id: OWNER_B_ACC, Email: "b@longbio.test", FullName: "Owner B", Role: "owner", IsActive: true, SessionVersion: 1, CreatedAt: new Date() }],
        [OWNER_NEW_ACC, { Id: OWNER_NEW_ACC, Email: "new@longbio.test", FullName: "Owner New", Role: "owner", IsActive: true, SessionVersion: 1, CreatedAt: new Date() }],
        [ADMIN_ACC, { Id: ADMIN_ACC, Email: "admin@longbio.test", FullName: "Admin", Role: "admin", IsActive: true, SessionVersion: 1, CreatedAt: new Date() }]
    ]),
    profiles: [
        {
            Id: PROF_A,
            AccountId: OWNER_A_ACC,
            Slug: "legacy-spa",
            ShopName: "Legacy Spa",
            Bio: "Old spa without ProfileModules rows",
            AvatarUrl: null,
            Address: null,
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "pink",
            IsPro: false,
            BusinessType: null,
            CreatedAt: new Date()
        },
        {
            Id: PROF_B,
            AccountId: OWNER_B_ACC,
            Slug: "shop-b",
            ShopName: "Shop B",
            Bio: null,
            AvatarUrl: null,
            Address: null,
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "blue",
            IsPro: false,
            BusinessType: "spa_salon",
            CreatedAt: new Date()
        }
    ],
    profileModules: [],
    services: [
        { Id: "svc-a-1", ProfileId: PROF_A, Name: "Gội đầu", IsActive: true }
    ],
    bookings: [
        { Id: "bk-a-1", ProfileId: PROF_A, Status: "confirmed" }
    ],
    schemaCapabilities: {
        hasBusinessType: true,
        hasProfileModules: true
    }
};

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
                return {
                    recordset: [
                        {
                            HasBusinessType: dbState.schemaCapabilities.hasBusinessType ? 1 : 0,
                            HasProfileModules: dbState.schemaCapabilities.hasProfileModules ? 1 : 0
                        }
                    ]
                };
            }
            if (q.includes("FROM dbo.Services WHERE ProfileId = @ProfileId") && q.includes("HasServices")) {
                const hasSvc = dbState.services.some((s) => s.ProfileId === inputs.ProfileId);
                const hasBk = dbState.bookings.some((b) => b.ProfileId === inputs.ProfileId);
                return { recordset: [{ HasServices: hasSvc ? 1 : 0, HasBookings: hasBk ? 1 : 0 }] };
            }
            if (q.includes("OBJECT_ID(N'dbo.MenuCategories'") || q.includes("OBJECT_ID(N'dbo.RestaurantTables'")) {
                return { recordset: [{ HasMenuCategories: 0, HasMenuItems: 0, HasTables: 0, HasReservations: 0 }] };
            }
            if (q.includes("FROM dbo.Accounts WHERE Id = @Id")) {
                const acc = dbState.accounts.get(inputs.Id);
                return { recordset: acc ? [acc] : [] };
            }
            if (q.includes("FROM dbo.Profiles WHERE LOWER(Slug) = @Slug AND AccountId <> @AccountId")) {
                const found = dbState.profiles.find(
                    (p) => p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase() && p.AccountId !== inputs.AccountId
                );
                return { recordset: found ? [{ Id: found.Id }] : [] };
            }
            if (q.includes("FROM dbo.Profiles WHERE LOWER(Slug) = @Slug")) {
                const found = dbState.profiles.find(
                    (p) => p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase()
                );
                return { recordset: found ? [{ Id: found.Id }] : [] };
            }
            if (q.includes("FROM dbo.Profiles WHERE AccountId = @AccountId")) {
                const found = dbState.profiles.find((p) => p.AccountId === inputs.AccountId);
                return { recordset: found ? [found] : [] };
            }
            if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
                return {
                    recordset: dbState.profileModules
                        .filter((m) => m.ProfileId === inputs.ProfileId)
                        .map((m) => ({ ModuleKey: m.ModuleKey, IsEnabled: m.IsEnabled }))
                };
            }
            if (q.startsWith("INSERT INTO dbo.Profiles")) {
                const newProf = {
                    Id: `cccc-${dbState.profiles.length + 1}`,
                    AccountId: inputs.AccountId,
                    Slug: inputs.Slug,
                    ShopName: inputs.ShopName,
                    Bio: inputs.Bio ?? null,
                    AvatarUrl: inputs.AvatarUrl ?? null,
                    Address: inputs.Address ?? null,
                    Phone: inputs.Phone ?? null,
                    ZaloUrl: inputs.ZaloUrl ?? null,
                    FacebookUrl: inputs.FacebookUrl ?? null,
                    ThemeColor: inputs.ThemeColor || "pink",
                    IsPro: false,
                    BusinessType: inputs.BusinessType || "spa_salon",
                    CreatedAt: new Date()
                };
                dbState.profiles.push(newProf);
                return { recordset: [newProf] };
            }
            if (q.startsWith("UPDATE dbo.Profiles SET BusinessType = @BusinessType")) {
                const p = dbState.profiles.find((x) => x.AccountId === inputs.AccountId);
                if (!p) return { recordset: [] };
                p.BusinessType = inputs.BusinessType;
                return { recordset: [p] };
            }
            if (q.startsWith("UPDATE dbo.Profiles SET")) {
                const p = dbState.profiles.find((x) => x.AccountId === inputs.AccountId);
                if (!p) return { recordset: [] };
                p.Slug = inputs.Slug;
                p.ShopName = inputs.ShopName;
                p.Bio = inputs.Bio ?? null;
                p.AvatarUrl = inputs.AvatarUrl ?? null;
                p.Address = inputs.Address ?? null;
                p.Phone = inputs.Phone ?? null;
                p.ZaloUrl = inputs.ZaloUrl ?? null;
                p.FacebookUrl = inputs.FacebookUrl ?? null;
                p.ThemeColor = inputs.ThemeColor || "pink";
                if (inputs.BusinessType !== undefined) {
                    p.BusinessType = inputs.BusinessType;
                }
                return { recordset: [p] };
            }
            if (q.startsWith("UPDATE dbo.ProfileModules SET IsEnabled = @IsEnabled")) {
                const existing = dbState.profileModules.find(
                    (m) => m.ProfileId === inputs.ProfileId && m.ModuleKey === inputs.ModuleKey
                );
                if (existing) {
                    existing.IsEnabled = Boolean(inputs.IsEnabled);
                } else {
                    dbState.profileModules.push({
                        ProfileId: inputs.ProfileId,
                        ModuleKey: inputs.ModuleKey,
                        IsEnabled: Boolean(inputs.IsEnabled)
                    });
                }
                return { recordset: [] };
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
                    let res;
                    txMutex = new Promise((r) => {
                        res = r;
                    });
                    release = res;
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

const app = require(path.join(backendRoot, "src/app.js"));
const { signToken: signJwtToken } = require(path.join(backendRoot, "src/utils/jwt.js"));
const signToken = (id, role = "owner") =>
    signJwtToken({ id, role, sessionVersion: 1 });

const tokenOwnerA = signToken(OWNER_A_ACC, "owner");
const tokenOwnerB = signToken(OWNER_B_ACC, "owner");
const tokenNewOwner = signToken(OWNER_NEW_ACC, "owner");
const tokenAdmin = signToken(ADMIN_ACC, "admin");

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

    await test("1 & 8. Legacy Profile defaults to spa_salon and enabledModules=[service_booking] across /profiles/me and /auth/me", async () => {
        const res = await apiReq("/api/profiles/me", { token: tokenOwnerA });
        assert.equal(res.status, 200);
        assert.equal(res.body.data.profile.businessType, "spa_salon");
        assert.deepEqual(res.body.data.profile.enabledModules, ["service_booking"]);

        const meRes = await apiReq("/api/auth/me", { token: tokenOwnerA });
        assert.equal(meRes.status, 200);
        assert.equal(meRes.body.data.profile.businessType, "spa_salon");
        assert.deepEqual(meRes.body.data.profile.enabledModules, ["service_booking"]);

        const catalogRes = await apiReq("/api/profiles/business-types", { token: tokenOwnerA });
        assert.equal(catalogRes.status, 200);
        assert.deepEqual(
            catalogRes.body.data.businessTypes.map((b) => b.key),
            ["spa_salon", "restaurant", "cafe", "personal_brand"]
        );
    });

    await test("2. Create Profile as restaurant sets businessType and restaurant default modules", async () => {
        const res = await apiReq("/api/profiles", {
            method: "POST",
            token: tokenNewOwner,
            body: {
                shopName: "Bếp Nhà Xinh",
                slug: "bep-nha-xinh",
                businessType: "restaurant"
            }
        });
        assert.equal(res.status, 201);
        assert.equal(res.body.data.profile.businessType, "restaurant");
        assert.deepEqual(res.body.data.profile.enabledModules, ["menu_catalog", "table_reservation"]);
    });

    await test("3. Update Profile to cafe and configure enabledModules", async () => {
        const res = await apiReq("/api/profiles/me", {
            method: "PUT",
            token: tokenNewOwner,
            body: {
                shopName: "Tiệm Trà Xanh",
                slug: "bep-nha-xinh",
                businessType: "cafe",
                enabledModules: ["menu_catalog"]
            }
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.data.profile.businessType, "cafe");
        assert.deepEqual(res.body.data.profile.enabledModules, ["menu_catalog"]);

        const patchRes = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenNewOwner,
            body: {
                enabledModules: ["menu_catalog", "table_reservation"]
            }
        });
        assert.equal(patchRes.status, 200);
        assert.equal(patchRes.body.data.profile.businessType, "cafe");
        assert.deepEqual(patchRes.body.data.profile.enabledModules, ["menu_catalog", "table_reservation"]);
    });

    await test("4-6. Reject invalid businessType, invalid moduleKey, and incompatible module for businessType", async () => {
        const badType = await apiReq("/api/profiles/me", {
            method: "PUT",
            token: tokenOwnerA,
            body: {
                shopName: "Legacy Spa",
                slug: "legacy-spa",
                businessType: "hotel"
            }
        });
        assert.equal(badType.status, 400);
        assert.equal(badType.body.field, "businessType");

        const badModule = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenOwnerA,
            body: {
                enabledModules: ["not_a_real_module"]
            }
        });
        assert.equal(badModule.status, 400);
        assert.equal(badModule.body.field, "enabledModules");

        const incompatSpa = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenOwnerA,
            body: {
                businessType: "spa_salon",
                enabledModules: ["menu_catalog"]
            }
        });
        assert.equal(incompatSpa.status, 400);
        assert.equal(incompatSpa.body.field, "enabledModules");

        const incompatRest = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenNewOwner,
            body: {
                businessType: "restaurant",
                enabledModules: ["service_booking"]
            }
        });
        assert.equal(incompatRest.status, 400);
        assert.equal(incompatRest.body.field, "enabledModules");
    });

    await test("7. Owner isolation: cannot modify another shop via client profileId; non-owner rejected 403", async () => {
        const spoofRes = await apiReq("/api/profiles/me", {
            method: "PUT",
            token: tokenOwnerA,
            body: {
                profileId: PROF_B,
                id: PROF_B,
                shopName: "Legacy Spa Updated",
                slug: "legacy-spa"
            }
        });
        assert.equal(spoofRes.status, 200);
        assert.equal(spoofRes.body.data.profile.id, PROF_A);
        assert.equal(dbState.profiles.find((p) => p.Id === PROF_B).ShopName, "Shop B");

        const adminRes = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenAdmin,
            body: { businessType: "restaurant" }
        });
        assert.equal(adminRes.status, 403);
    });

    await test("8-9. BusinessType transition blocked (409) when Services/Bookings exist; allowed when clean; /auth/me stays synced", async () => {
        const svcCountBefore = dbState.services.length;
        const bkCountBefore = dbState.bookings.length;

        const blockedPut = await apiReq("/api/profiles/me", {
            method: "PUT",
            token: tokenOwnerA,
            body: {
                shopName: "Legacy Spa Updated",
                slug: "legacy-spa",
                businessType: "restaurant"
            }
        });
        assert.equal(blockedPut.status, 409);
        assert.equal(blockedPut.body.code, "BUSINESS_TYPE_TRANSITION_BLOCKED");
        assert.equal(blockedPut.body.field, "businessType");

        const blockedPatch = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenOwnerA,
            body: { businessType: "cafe" }
        });
        assert.equal(blockedPatch.status, 409);
        assert.equal(blockedPatch.body.code, "BUSINESS_TYPE_TRANSITION_BLOCKED");
        assert.equal(dbState.services.length, svcCountBefore);
        assert.equal(dbState.bookings.length, bkCountBefore);

        // Clean shop B (no Services/Bookings) CAN switch to restaurant
        const cleanSwitch = await apiReq("/api/profiles/me/modules", {
            method: "PATCH",
            token: tokenOwnerB,
            body: { businessType: "restaurant" }
        });
        assert.equal(cleanSwitch.status, 200);
        assert.equal(cleanSwitch.body.data.profile.businessType, "restaurant");
        assert.deepEqual(cleanSwitch.body.data.profile.enabledModules, ["menu_catalog", "table_reservation"]);

        // Auth /me reflects updated BusinessType & enabledModules
        const meB = await apiReq("/api/auth/me", { token: tokenOwnerB });
        assert.equal(meB.status, 200);
        assert.equal(meB.body.data.profile.businessType, "restaurant");
        assert.deepEqual(meB.body.data.profile.enabledModules, ["menu_catalog", "table_reservation"]);
    });

    await test("10. Un-migrated DB (BusinessType & ProfileModules missing): /auth/me, /profiles/me, legacy PUT succeed; switching fails safely with 503", async () => {
        dbState.schemaCapabilities = { hasBusinessType: false, hasProfileModules: false };
        try {
            const meRes = await apiReq("/api/auth/me", { token: tokenOwnerA });
            assert.equal(meRes.status, 200);
            assert.equal(meRes.body.data.profile.businessType, "spa_salon");
            assert.deepEqual(meRes.body.data.profile.enabledModules, ["service_booking"]);

            const profRes = await apiReq("/api/profiles/me", { token: tokenOwnerA });
            assert.equal(profRes.status, 200);
            assert.equal(profRes.body.data.profile.businessType, "spa_salon");
            assert.deepEqual(profRes.body.data.profile.enabledModules, ["service_booking"]);

            const legacyPut = await apiReq("/api/profiles/me", {
                method: "PUT",
                token: tokenOwnerA,
                body: {
                    shopName: "Legacy Spa Pre-Migration",
                    slug: "legacy-spa"
                }
            });
            assert.equal(legacyPut.status, 200);
            assert.equal(legacyPut.body.data.profile.shopName, "Legacy Spa Pre-Migration");

            const unmigratedPatch = await apiReq("/api/profiles/me/modules", {
                method: "PATCH",
                token: tokenOwnerA,
                body: { businessType: "restaurant" }
            });
            assert.equal(unmigratedPatch.status, 503);
            assert.equal(unmigratedPatch.body.code, "SERVICE_UNAVAILABLE");
        } finally {
            dbState.schemaCapabilities = { hasBusinessType: true, hasProfileModules: true };
        }
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
}

console.log(`\nP18_G1_MULTI_BUSINESS_BACKEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
