import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
require(path.join(__dirname, "node_modules/dotenv")).config({
    path: path.join(__dirname, ".env")
});

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase20_group2_test_secret_123456";
const jwt = require(path.join(__dirname, "node_modules/jsonwebtoken"));
const dbConfig = require("./src/config/database");
const { sql, getPool: realGetPool } = dbConfig;

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";

const PROF_A1 = "aaaa1111-1111-4111-8111-111111111111";
const PROF_B1 = "bbbb1111-1111-4111-8111-111111111111";

let idCounter = 10;
const nextUuid = () => {
    idCounter += 1;
    return `cccc0000-0000-4000-8000-${String(idCounter).padStart(12, "0")}`;
};

const createInMemoryState = () => ({
    accounts: new Map([
        [OWNER_A, { Id: OWNER_A, Email: "a@longbio.test", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B, { Id: OWNER_B, Email: "b@longbio.test", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [ADMIN_ID, { Id: ADMIN_ID, Email: "admin@longbio.test", Role: "admin", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        {
            Id: PROF_A1,
            AccountId: OWNER_A,
            Slug: "owner-a-spa",
            ShopName: "Owner A Spa",
            Bio: "Original Spa",
            AvatarUrl: null,
            Address: null,
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "pink",
            IsPro: false,
            BusinessType: "spa_salon",
            CreatedAt: new Date("2026-01-01T00:00:00.000Z")
        },
        {
            Id: PROF_B1,
            AccountId: OWNER_B,
            Slug: "owner-b-cafe",
            ShopName: "Owner B Cafe",
            Bio: null,
            AvatarUrl: null,
            Address: null,
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "green",
            IsPro: false,
            BusinessType: "cafe",
            CreatedAt: new Date("2026-01-02T00:00:00.000Z")
        }
    ],
    profileModules: [
        { ProfileId: PROF_A1, ModuleKey: "service_booking", IsEnabled: true },
        { ProfileId: PROF_B1, ModuleKey: "menu_catalog", IsEnabled: true },
        { ProfileId: PROF_B1, ModuleKey: "table_reservation", IsEnabled: true }
    ]
});

const createMockPool = (state) => {
    const runQuery = async (sqlText, inputs) => {
        const q = sqlText.replace(/\s+/g, " ").trim();

        if (q.includes("FROM dbo.Accounts WHERE Id = @Id")) {
            const acc = state.accounts.get(inputs.Id);
            return { recordset: acc ? [acc] : [] };
        }

        if (q.includes("COL_LENGTH(N'dbo.Profiles', N'BusinessType')")) {
            return { recordset: [{ HasBusinessType: 1, HasProfileModules: 1 }] };
        }

        if (q.includes("FROM dbo.Services") || q.includes("FROM dbo.MenuItems") || q.includes("FROM dbo.RestaurantTables")) {
            return {
                recordset: [{
                    HasServices: 0,
                    HasBookings: 0,
                    HasMenuCategories: 0,
                    HasMenuItems: 0,
                    HasTables: 0,
                    HasReservations: 0
                }]
            };
        }

        if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
            return {
                recordset: state.profileModules.filter(
                    (m) => m.ProfileId.toLowerCase() === String(inputs.ProfileId).toLowerCase()
                )
            };
        }

        if (q.includes("UPDATE dbo.ProfileModules") && q.includes("INSERT INTO dbo.ProfileModules")) {
            const existing = state.profileModules.find(
                (m) =>
                    m.ProfileId.toLowerCase() === String(inputs.ProfileId).toLowerCase() &&
                    m.ModuleKey === inputs.ModuleKey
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

        if (q.includes("FROM dbo.Profiles WHERE LOWER(Slug) = @Slug AND Id <> @ProfileId")) {
            const match = state.profiles.find(
                (p) =>
                    p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase() &&
                    p.Id.toLowerCase() !== String(inputs.ProfileId).toLowerCase()
            );
            return { recordset: match ? [{ Id: match.Id }] : [] };
        }

        if (q.includes("FROM dbo.Profiles WHERE LOWER(Slug) = @Slug")) {
            const match = state.profiles.find(
                (p) => p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase()
            );
            return { recordset: match ? [{ Id: match.Id }] : [] };
        }

        if (q.includes("INSERT INTO dbo.Profiles")) {
            const row = {
                Id: nextUuid(),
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
            state.profiles.push(row);
            return { recordset: [row] };
        }

        if (q.includes("UPDATE dbo.Profiles SET BusinessType = @BusinessType") && q.includes("WHERE Id = @Id AND AccountId = @AccountId")) {
            const target = state.profiles.find(
                (p) =>
                    p.Id.toLowerCase() === String(inputs.Id).toLowerCase() &&
                    p.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase()
            );
            if (!target) return { recordset: [] };
            target.BusinessType = inputs.BusinessType;
            return { recordset: [target] };
        }

        if (q.includes("UPDATE dbo.Profiles SET") && q.includes("WHERE Id = @Id AND AccountId = @AccountId")) {
            const target = state.profiles.find(
                (p) =>
                    p.Id.toLowerCase() === String(inputs.Id).toLowerCase() &&
                    p.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase()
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
            target.ThemeColor = inputs.ThemeColor;
            if (inputs.BusinessType) target.BusinessType = inputs.BusinessType;
            return { recordset: [target] };
        }

        if (q.includes("WHERE Id = @ProfileId AND AccountId = @AccountId") || q.includes("WHERE Id = @Id AND AccountId = @AccountId")) {
            const pid = inputs.ProfileId || inputs.Id;
            const match = state.profiles.find(
                (p) =>
                    p.Id.toLowerCase() === String(pid).toLowerCase() &&
                    p.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase()
            );
            return { recordset: match ? [match] : [] };
        }

        if (q.includes("FROM dbo.Profiles WHERE AccountId = @AccountId ORDER BY CreatedAt ASC, Id ASC")) {
            const matches = state.profiles
                .filter((p) => p.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase())
                .sort((a, b) => {
                    const diff = new Date(a.CreatedAt).getTime() - new Date(b.CreatedAt).getTime();
                    return diff !== 0 ? diff : a.Id.localeCompare(b.Id);
                });
            return { recordset: matches };
        }

        throw new Error(`Unhandled mock query: ${q}`);
    };

    const makeRequest = () => {
        const inputs = {};
        return {
            input(name, _type, value) {
                inputs[name] = value;
                return this;
            },
            query(sqlText) {
                return runQuery(sqlText, inputs);
            }
        };
    };

    return {
        request: makeRequest,
        transaction() {
            return {
                begin: async () => {},
                commit: async () => {},
                rollback: async () => {},
                request: makeRequest
            };
        }
    };
};

const signToken = (id, role) =>
    jwt.sign({ id, role, sessionVersion: 1 }, process.env.JWT_SECRET, { expiresIn: "1h" });

const runHttpApiTests = async () => {
    const state = createInMemoryState();
    const mockPool = createMockPool(state);

    dbConfig.getPool = async () => mockPool;
    const app = require("./src/app");

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const api = async (urlPath, { method = "GET", token, body } = {}) => {
        const res = await fetch(`${baseUrl}${urlPath}`, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            ...(body !== undefined ? { body: JSON.stringify(body) } : {})
        });
        const json = await res.json();
        return { status: res.status, json };
    };

    const tokenA = signToken(OWNER_A, "owner");
    const tokenB = signToken(OWNER_B, "owner");
    const tokenAdmin = signToken(ADMIN_ID, "admin");

    try {
        // 1. Owner gets list of own profiles
        {
            const res = await api("/api/profiles", { token: tokenA });
            assert.equal(res.status, 200);
            assert.equal(res.json.data.profiles.length, 1);
            assert.equal(res.json.data.profiles[0].id, PROF_A1);
            console.log("PASS [1]: Owner lists own Profiles (GET /api/profiles)");
        }

        // 2 & 3 & 4 & 13 & 14 & 15. Owner A creates 2nd Profile (restaurant) with spoofed accountId/isPro ignored
        let profA2Id;
        {
            const res = await api("/api/profiles", {
                method: "POST",
                token: tokenA,
                body: {
                    accountId: OWNER_B,
                    isPro: true,
                    shopName: "Owner A Restaurant",
                    slug: "Owner-A-Bistro",
                    businessType: "restaurant",
                    themeColor: "blue"
                }
            });
            assert.equal(res.status, 201);
            const created = res.json.data.profile;
            profA2Id = created.id;
            assert.equal(created.accountId, OWNER_A, "Must use authenticated accountId, not body.accountId");
            assert.equal(created.isPro, false, "Must ignore body.isPro");
            assert.equal(created.slug, "owner-a-bistro");
            assert.equal(created.businessType, "restaurant");
            assert.deepEqual(created.enabledModules.sort(), ["menu_catalog", "table_reservation"]);

            // Verify Owner A now has 2 profiles with different BusinessType & independent modules
            const listA = await api("/api/profiles", { token: tokenA });
            assert.equal(listA.status, 200);
            assert.equal(listA.json.data.profiles.length, 2);
            assert.equal(listA.json.data.profiles[0].id, PROF_A1);
            assert.equal(listA.json.data.profiles[0].businessType, "spa_salon");
            assert.deepEqual(listA.json.data.profiles[0].enabledModules, ["service_booking"]);
            assert.equal(listA.json.data.profiles[1].id, profA2Id);

            // Verify Owner B is completely unaffected
            const listB = await api("/api/profiles", { token: tokenB });
            assert.equal(listB.status, 200);
            assert.equal(listB.json.data.profiles.length, 1);
            assert.equal(listB.json.data.profiles[0].id, PROF_B1);
            console.log("PASS [2,3,4,13,14,15]: 2nd Profile created with distinct BusinessType & modules, spoofed fields ignored, existing Profiles & other Owners untouched");
        }

        // 5. Owner gets detail of own Profile
        {
            const res = await api(`/api/profiles/${profA2Id}`, { token: tokenA });
            assert.equal(res.status, 200);
            assert.equal(res.json.data.profile.id, profA2Id);
            assert.equal(res.json.data.profile.shopName, "Owner A Restaurant");
            console.log("PASS [5]: Owner gets own Profile detail (GET /api/profiles/:profileId)");
        }

        // 6. Owner A cannot get Owner B's Profile; Admin cannot access Owner Profile
        {
            const resCross = await api(`/api/profiles/${PROF_B1}`, { token: tokenA });
            assert.equal(resCross.status, 404);
            assert.equal(resCross.json.code, "PROFILE_NOT_FOUND");

            const resAdmin = await api(`/api/profiles/${PROF_A1}`, { token: tokenAdmin });
            assert.equal(resAdmin.status, 403);
            assert.equal(resAdmin.json.code, "PROFILE_ACCESS_DENIED");
            console.log("PASS [6]: Cross-owner GET rejected (404) & Admin GET rejected (403)");
        }

        // 7. Owner A cannot update Owner B's Profile; can update own Profile A2 without affecting A1
        {
            const resCross = await api(`/api/profiles/${PROF_B1}`, {
                method: "PUT",
                token: tokenA,
                body: {
                    shopName: "Hacked B",
                    slug: "owner-b-cafe"
                }
            });
            assert.equal(resCross.status, 404);

            const resOwn = await api(`/api/profiles/${profA2Id}`, {
                method: "PUT",
                token: tokenA,
                body: {
                    accountId: OWNER_B,
                    isPro: true,
                    shopName: "Owner A Bistro Updated",
                    slug: "owner-a-bistro-v2",
                    themeColor: "orange"
                }
            });
            assert.equal(resOwn.status, 200);
            assert.equal(resOwn.json.data.profile.accountId, OWNER_A);
            assert.equal(resOwn.json.data.profile.isPro, false);
            assert.equal(resOwn.json.data.profile.shopName, "Owner A Bistro Updated");
            console.log("PASS [7]: Cross-owner PUT rejected (404) & own PUT updates safely");
        }

        // 8. Owner A cannot update modules of Owner B's Profile; updates A2 modules without affecting A1
        {
            const resCross = await api(`/api/profiles/${PROF_B1}/modules`, {
                method: "PATCH",
                token: tokenA,
                body: { enabledModules: ["menu_catalog"] }
            });
            assert.equal(resCross.status, 404);

            const resOwn = await api(`/api/profiles/${profA2Id}/modules`, {
                method: "PATCH",
                token: tokenA,
                body: { enabledModules: ["menu_catalog"] }
            });
            assert.equal(resOwn.status, 200);
            assert.deepEqual(resOwn.json.data.profile.enabledModules, ["menu_catalog"]);

            // Confirm A1 is still spa_salon with [service_booking]
            const resA1 = await api(`/api/profiles/${PROF_A1}`, { token: tokenA });
            assert.equal(resA1.status, 200);
            assert.deepEqual(resA1.json.data.profile.enabledModules, ["service_booking"]);
            console.log("PASS [8]: Cross-owner PATCH modules rejected (404) & independent per-store modules");
        }

        // 9. Duplicate Slug rejected (including against Owner A's own other store!)
        {
            const dupCreate = await api("/api/profiles", {
                method: "POST",
                token: tokenA,
                body: {
                    shopName: "Dup Store",
                    slug: "owner-a-spa",
                    businessType: "cafe"
                }
            });
            assert.equal(dupCreate.status, 409);
            assert.equal(dupCreate.json.field, "slug");

            const dupUpdate = await api(`/api/profiles/${profA2Id}`, {
                method: "PUT",
                token: tokenA,
                body: {
                    shopName: "Dup Update",
                    slug: "owner-a-spa"
                }
            });
            assert.equal(dupUpdate.status, 409);
            assert.equal(dupUpdate.json.field, "slug");
            console.log("PASS [9]: Duplicate Slug rejected (409) on both create and update");
        }

        // 10. Invalid ProfileId rejected (400 INVALID_PROFILE_ID)
        {
            const badGet = await api("/api/profiles/not-a-uuid", { token: tokenA });
            assert.equal(badGet.status, 400);
            assert.equal(badGet.json.code, "INVALID_PROFILE_ID");

            const badPut = await api("/api/profiles/bad-uuid", {
                method: "PUT",
                token: tokenA,
                body: { shopName: "X", slug: "valid-slug" }
            });
            assert.equal(badPut.status, 400);
            assert.equal(badPut.json.code, "INVALID_PROFILE_ID");

            const badPatch = await api("/api/profiles/bad-uuid/modules", {
                method: "PATCH",
                token: tokenA,
                body: { enabledModules: ["service_booking"] }
            });
            assert.equal(badPatch.status, 400);
            assert.equal(badPatch.json.code, "INVALID_PROFILE_ID");
            console.log("PASS [10]: Invalid ProfileId rejected with 400 INVALID_PROFILE_ID");
        }

        // 11. Invalid BusinessType rejected (400)
        {
            const badBt = await api("/api/profiles", {
                method: "POST",
                token: tokenA,
                body: {
                    shopName: "Invalid BT",
                    slug: "invalid-bt-slug",
                    businessType: "car_wash"
                }
            });
            assert.equal(badBt.status, 400);
            assert.equal(badBt.json.field, "businessType");
            console.log("PASS [11]: Invalid BusinessType rejected (400)");
        }

        // 12. Unsupported module rejected (400)
        {
            const badMod = await api(`/api/profiles/${PROF_A1}/modules`, {
                method: "PATCH",
                token: tokenA,
                body: {
                    enabledModules: ["menu_catalog"]
                }
            });
            assert.equal(badMod.status, 400);
            assert.equal(badMod.json.field, "enabledModules");
            console.log("PASS [12]: Unsupported module for BusinessType rejected (400)");
        }
    } finally {
        server.close();
        dbConfig.getPool = realGetPool;
    }
};

const runLiveSqlTests = async () => {
    const pool = await realGetPool();
    const tx = pool.transaction();
    await tx.begin();

    const suffix = Date.now().toString(36);
    const accA = "aaaa1000-0000-4000-8000-000000000001";
    const accB = "bbbb1000-0000-4000-8000-000000000002";

    // Route profileService's getPool() to a wrapper around the rolled-back transaction
    dbConfig.getPool = async () => ({
        request: () => tx.request(),
        transaction: () => ({
            begin: async () => {},
            commit: async () => {},
            rollback: async () => {},
            request: () => tx.request()
        })
    });

    const profileService = require("./src/services/profileService");

    try {
        await tx
            .request()
            .input("AccA", sql.UniqueIdentifier, accA)
            .input("AccB", sql.UniqueIdentifier, accB)
            .input("EmailA", sql.VarChar(255), `p20g2a-${suffix}@test.local`)
            .input("EmailB", sql.VarChar(255), `p20g2b-${suffix}@test.local`)
            .query(`
                INSERT INTO dbo.Accounts (Id, Email, FullName, Role, IsActive, SessionVersion)
                VALUES
                    (@AccA, @EmailA, N'SQL Owner A', 'owner', 1, 1),
                    (@AccB, @EmailB, N'SQL Owner B', 'owner', 1, 1);
            `);

        const p1 = await profileService.createProfile(accA, "owner", {
            shopName: "SQL Store 1",
            slug: `sql-s1-${suffix}`,
            themeColor: "pink"
        });
        const p2 = await profileService.createProfile(accA, "owner", {
            shopName: "SQL Store 2",
            slug: `sql-s2-${suffix}`,
            themeColor: "blue"
        });
        const pB = await profileService.createProfile(accB, "owner", {
            shopName: "SQL Store B",
            slug: `sql-sb-${suffix}`,
            themeColor: "green"
        });

        const listA = await profileService.listMyProfiles(accA, "owner");
        assert.equal(listA.length, 2);
        assert.equal(listA[0].id, p1.id);
        assert.equal(listA[1].id, p2.id);

        const fetchedP2 = await profileService.getProfileById(accA, "owner", p2.id);
        assert.equal(fetchedP2.slug, `sql-s2-${suffix}`);

        const updatedP2 = await profileService.updateProfileById(accA, "owner", p2.id, {
            shopName: "SQL Store 2 Updated",
            slug: `sql-s2-up-${suffix}`,
            themeColor: "orange"
        });
        assert.equal(updatedP2.shopName, "SQL Store 2 Updated");

        await assert.rejects(
            () => profileService.getProfileById(accA, "owner", pB.id),
            (err) => err.statusCode === 404 && err.appCode === "PROFILE_NOT_FOUND"
        );

        await assert.rejects(
            () =>
                profileService.createProfile(accA, "owner", {
                    shopName: "Dup",
                    slug: `sql-s1-${suffix}`
                }),
            (err) => err.statusCode === 409 && err.field === "slug"
        );

        console.log("PASS [SQL Live]: Multi-store create, list, getById, updateById, duplicate slug & cross-owner isolation verified on BioBookingDB");
    } finally {
        await tx.rollback();
        dbConfig.getPool = realGetPool;
    }
};

(async () => {
    try {
        await runHttpApiTests();
        await runLiveSqlTests();
        console.log("\nALL PHASE 20 GROUP 20.2 TESTS PASSED.");
        process.exit(0);
    } catch (error) {
        console.error("TEST FAILED:", error);
        process.exit(1);
    }
})();
