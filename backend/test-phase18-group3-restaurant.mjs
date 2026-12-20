import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = __dirname;

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase18_group3_rest_secret_123456";

const OWNER_REST_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_CAFE_ACC = "22222222-2222-4222-8222-222222222222";
const OWNER_SPA_ACC = "33333333-3333-4333-8333-333333333333";
const OWNER_NO_RESV_ACC = "44444444-4444-4444-8444-444444444444";

const PROF_REST = "aaaa1111-1111-4111-8111-111111111111";
const PROF_CAFE = "bbbb2222-2222-4222-8222-222222222222";
const PROF_SPA = "cccc3333-3333-4333-8333-333333333333";
const PROF_NO_RESV = "dddd4444-4444-4444-8444-444444444444";

const dbState = {
    accounts: new Map([
        [OWNER_REST_ACC, { Id: OWNER_REST_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_CAFE_ACC, { Id: OWNER_CAFE_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_SPA_ACC, { Id: OWNER_SPA_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_NO_RESV_ACC, { Id: OWNER_NO_RESV_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        { Id: PROF_REST, AccountId: OWNER_REST_ACC, Slug: "nha-hang-a", ShopName: "Nhà hàng A", BusinessType: "restaurant" },
        { Id: PROF_CAFE, AccountId: OWNER_CAFE_ACC, Slug: "cafe-b", ShopName: "Cafe B", BusinessType: "cafe" },
        { Id: PROF_SPA, AccountId: OWNER_SPA_ACC, Slug: "spa-c", ShopName: "Spa C", BusinessType: "spa_salon" },
        { Id: PROF_NO_RESV, AccountId: OWNER_NO_RESV_ACC, Slug: "cafe-menu-only", ShopName: "Cafe Menu Only", BusinessType: "cafe" }
    ],
    profileModules: [
        { ProfileId: PROF_NO_RESV, ModuleKey: "menu_catalog", IsEnabled: true },
        { ProfileId: PROF_NO_RESV, ModuleKey: "table_reservation", IsEnabled: false }
    ],
    restaurantSettings: [],
    restaurantTables: []
};

let idCounter = 1;
const nextUuid = () => `e0000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`;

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
            if (q.includes("OBJECT_ID(N'dbo.TableReservationTables', N'U')")) {
                return { recordset: [{ HasResvTables: 0 }] };
            }
            if (q.includes("FROM dbo.Accounts WHERE Id = @Id")) {
                const acc = dbState.accounts.get(inputs.Id);
                return { recordset: acc ? [acc] : [] };
            }
            if (q.includes("FROM dbo.Profiles WHERE AccountId = @AccountId")) {
                const p = dbState.profiles.find((x) => x.AccountId === inputs.AccountId);
                return { recordset: p ? [p] : [] };
            }
            if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
                return {
                    recordset: dbState.profileModules
                        .filter((m) => m.ProfileId === inputs.ProfileId)
                        .map((m) => ({ ModuleKey: m.ModuleKey, IsEnabled: m.IsEnabled }))
                };
            }
            if (q.includes("SELECT ProfileId FROM dbo.RestaurantSettings") && q.includes("WHERE ProfileId = @ProfileId")) {
                const s = dbState.restaurantSettings.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [{ ProfileId: s.ProfileId }] : [] };
            }
            if (q.includes("FROM dbo.RestaurantSettings WHERE ProfileId = @ProfileId")) {
                const s = dbState.restaurantSettings.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.startsWith("INSERT INTO dbo.RestaurantSettings")) {
                const dup = dbState.restaurantSettings.some((x) => x.ProfileId === inputs.ProfileId);
                if (dup) {
                    const err = new Error("PK_RestaurantSettings violation");
                    err.number = 2627;
                    throw err;
                }
                const row = {
                    ProfileId: inputs.ProfileId,
                    ApprovalMode: inputs.ApprovalMode,
                    DefaultDiningMinutes: inputs.DefaultDiningMinutes,
                    AllowTableCombine: Boolean(inputs.AllowTableCombine),
                    MaxPartySize: inputs.MaxPartySize,
                    CreatedAt: new Date(),
                    UpdatedAt: new Date()
                };
                dbState.restaurantSettings.push(row);
                return { recordset: [row] };
            }
            if (q.startsWith("UPDATE dbo.RestaurantSettings SET")) {
                const s = dbState.restaurantSettings.find((x) => x.ProfileId === inputs.ProfileId);
                if (!s) return { recordset: [] };
                s.ApprovalMode = inputs.ApprovalMode;
                s.DefaultDiningMinutes = inputs.DefaultDiningMinutes;
                s.AllowTableCombine = Boolean(inputs.AllowTableCombine);
                s.MaxPartySize = inputs.MaxPartySize;
                s.UpdatedAt = new Date();
                return { recordset: [s] };
            }
            if (q.includes("FROM dbo.RestaurantTables WHERE ProfileId = @ProfileId AND LOWER(TableCode) = LOWER(@TableCode)")) {
                const found = dbState.restaurantTables.find(
                    (t) =>
                        t.ProfileId === inputs.ProfileId &&
                        t.TableCode.toLowerCase() === String(inputs.TableCode).toLowerCase() &&
                        (!inputs.ExcludeId || t.Id.toLowerCase() !== String(inputs.ExcludeId).toLowerCase())
                );
                return { recordset: found ? [{ Id: found.Id }] : [] };
            }
            if (q.includes("SELECT Id FROM dbo.RestaurantTables") && q.includes("WHERE ProfileId = @ProfileId")) {
                return {
                    recordset: dbState.restaurantTables
                        .filter((t) => t.ProfileId === inputs.ProfileId)
                        .map((t) => ({ Id: t.Id }))
                };
            }
            if (q.startsWith("INSERT INTO dbo.RestaurantTables")) {
                const row = {
                    Id: nextUuid(),
                    ProfileId: inputs.ProfileId,
                    TableCode: inputs.TableCode,
                    TableName: inputs.TableName ?? null,
                    AreaName: inputs.AreaName ?? null,
                    Capacity: inputs.Capacity,
                    AllowCombine: Boolean(inputs.AllowCombine),
                    Status: inputs.Status || "active",
                    SortOrder: inputs.SortOrder ?? 0,
                    CreatedAt: new Date(),
                    UpdatedAt: new Date()
                };
                dbState.restaurantTables.push(row);
                return { recordset: [row] };
            }
            if (q.startsWith("UPDATE dbo.RestaurantTables SET SortOrder = @SortOrder")) {
                const t = dbState.restaurantTables.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (t) t.SortOrder = inputs.SortOrder;
                return { recordset: [] };
            }
            if (q.startsWith("UPDATE dbo.RestaurantTables SET Status = @Status")) {
                const t = dbState.restaurantTables.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!t) return { recordset: [] };
                t.Status = inputs.Status;
                return { recordset: [t] };
            }
            if (q.startsWith("UPDATE dbo.RestaurantTables SET")) {
                const t = dbState.restaurantTables.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                if (!t) return { recordset: [] };
                t.TableCode = inputs.TableCode;
                t.TableName = inputs.TableName ?? null;
                t.AreaName = inputs.AreaName ?? null;
                t.Capacity = inputs.Capacity;
                t.AllowCombine = Boolean(inputs.AllowCombine);
                t.Status = inputs.Status;
                t.SortOrder = inputs.SortOrder;
                return { recordset: [t] };
            }
            if (q.startsWith("DELETE FROM dbo.RestaurantTables")) {
                const idx = dbState.restaurantTables.findIndex(
                    (t) => t.Id.toLowerCase() === String(inputs.Id).toLowerCase() && t.ProfileId === inputs.ProfileId
                );
                if (idx < 0) return { recordset: [] };
                const [removed] = dbState.restaurantTables.splice(idx, 1);
                return { recordset: [{ Id: removed.Id }] };
            }
            if (q.includes("FROM dbo.RestaurantTables") && q.includes("WHERE Id = @Id AND ProfileId = @ProfileId")) {
                const t = dbState.restaurantTables.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                return { recordset: t ? [t] : [] };
            }
            if (q.includes("FROM dbo.RestaurantTables WHERE")) {
                const rows = dbState.restaurantTables
                    .filter((t) => {
                        if (t.ProfileId !== inputs.ProfileId) return false;
                        if (q.includes("Status = @Status") && t.Status !== inputs.Status) return false;
                        if (q.includes("AreaName = @AreaName") && t.AreaName !== inputs.AreaName) return false;
                        if (q.includes("TableCode LIKE @Search")) {
                            const needle = String(inputs.Search).replace(/%/g, "").toLowerCase();
                            const matchCode = t.TableCode.toLowerCase().includes(needle);
                            const matchName = (t.TableName || "").toLowerCase().includes(needle);
                            if (!matchCode && !matchName) return false;
                        }
                        return true;
                    })
                    .sort((a, b) => a.SortOrder - b.SortOrder);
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

const app = require(path.join(backendRoot, "src/app.js"));
const { signToken } = require(path.join(backendRoot, "src/utils/jwt.js"));

const tokenRest = signToken({ id: OWNER_REST_ACC, role: "owner", sessionVersion: 1 });
const tokenCafe = signToken({ id: OWNER_CAFE_ACC, role: "owner", sessionVersion: 1 });
const tokenSpa = signToken({ id: OWNER_SPA_ACC, role: "owner", sessionVersion: 1 });
const tokenNoResv = signToken({ id: OWNER_NO_RESV_ACC, role: "owner", sessionVersion: 1 });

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

    await test("1. Module & BusinessType authorization: Spa and disabled table_reservation rejected 403 MODULE_DISABLED", async () => {
        const spaSettings = await apiReq("/api/restaurant/settings", { token: tokenSpa });
        assert.equal(spaSettings.status, 403);
        assert.equal(spaSettings.body.code, "MODULE_DISABLED");

        const spaTables = await apiReq("/api/restaurant/tables", { token: tokenSpa });
        assert.equal(spaTables.status, 403);
        assert.equal(spaTables.body.code, "MODULE_DISABLED");

        const noResvTables = await apiReq("/api/restaurant/tables", { token: tokenNoResv });
        assert.equal(noResvTables.status, 403);
        assert.equal(noResvTables.body.code, "MODULE_DISABLED");
    });

    await test("2. Restaurant Settings: default GET, PUT, validation, and concurrent initialization without duplicates", async () => {
        const defRes = await apiReq("/api/restaurant/settings", { token: tokenRest });
        assert.equal(defRes.status, 200);
        assert.equal(defRes.body.data.settings.approvalMode, "MANUAL_APPROVAL");
        assert.equal(defRes.body.data.settings.defaultDiningMinutes, 90);
        assert.equal(defRes.body.data.settings.allowTableCombine, false);
        assert.equal(defRes.body.data.settings.maxPartySize, 20);
        assert.equal(defRes.body.data.settings.isDefault, true);

        const badMode = await apiReq("/api/restaurant/settings", {
            method: "PUT",
            token: tokenRest,
            body: { approvalMode: "INSTANT", defaultDiningMinutes: 90, allowTableCombine: true, maxPartySize: 10 }
        });
        assert.equal(badMode.status, 400);
        assert.equal(badMode.body.field, "approvalMode");

        const badMins = await apiReq("/api/restaurant/settings", {
            method: "PUT",
            token: tokenRest,
            body: { approvalMode: "AUTO_APPROVE", defaultDiningMinutes: 5, allowTableCombine: true, maxPartySize: 10 }
        });
        assert.equal(badMins.status, 400);
        assert.equal(badMins.body.field, "defaultDiningMinutes");

        const badMax = await apiReq("/api/restaurant/settings", {
            method: "PUT",
            token: tokenRest,
            body: { approvalMode: "AUTO_APPROVE", defaultDiningMinutes: 90, allowTableCombine: true, maxPartySize: 0 }
        });
        assert.equal(badMax.status, 400);
        assert.equal(badMax.body.field, "maxPartySize");

        // Concurrent PUTs for the same profile must produce exactly 1 row
        const [r1, r2] = await Promise.all([
            apiReq("/api/restaurant/settings", {
                method: "PUT",
                token: tokenRest,
                body: { approvalMode: "AUTO_APPROVE", defaultDiningMinutes: 120, allowTableCombine: true, maxPartySize: 16 }
            }),
            apiReq("/api/restaurant/settings", {
                method: "PUT",
                token: tokenRest,
                body: { approvalMode: "AUTO_APPROVE", defaultDiningMinutes: 120, allowTableCombine: true, maxPartySize: 16 }
            })
        ]);
        assert.equal(r1.status, 200);
        assert.equal(r2.status, 200);
        assert.equal(dbState.restaurantSettings.filter((s) => s.ProfileId === PROF_REST).length, 1);
    });

    let t1Id;
    let t2Id;

    await test("3. Table CRUD, duplicate TableCode per profile vs across profiles, validation, and cross-shop isolation", async () => {
        const badCap = await apiReq("/api/restaurant/tables", {
            method: "POST",
            token: tokenRest,
            body: { tableCode: "B01", capacity: 0 }
        });
        assert.equal(badCap.status, 400);
        assert.equal(badCap.body.field, "capacity");

        const badStatus = await apiReq("/api/restaurant/tables", {
            method: "POST",
            token: tokenRest,
            body: { tableCode: "B01", capacity: 4, status: "occupied" }
        });
        assert.equal(badStatus.status, 400);
        assert.equal(badStatus.body.field, "status");

        const t1 = await apiReq("/api/restaurant/tables", {
            method: "POST",
            token: tokenRest,
            body: { tableCode: "B01", tableName: "Bàn cửa sổ", areaName: "Tầng 1", capacity: 4, allowCombine: true }
        });
        assert.equal(t1.status, 201);
        t1Id = t1.body.data.table.id;

        const t2 = await apiReq("/api/restaurant/tables", {
            method: "POST",
            token: tokenRest,
            body: { tableCode: "VIP-01", tableName: "Phòng VIP", areaName: "VIP", capacity: 10 }
        });
        assert.equal(t2.status, 201);
        t2Id = t2.body.data.table.id;

        // Duplicate TableCode in same profile -> 409
        const dupSame = await apiReq("/api/restaurant/tables", {
            method: "POST",
            token: tokenRest,
            body: { tableCode: "b01", capacity: 2 }
        });
        assert.equal(dupSame.status, 409);
        assert.equal(dupSame.body.code, "TABLE_CODE_DUPLICATE");

        // Same TableCode 'B01' on Cafe profile -> ALLOWED (201)
        const sameCodeOtherShop = await apiReq("/api/restaurant/tables", {
            method: "POST",
            token: tokenCafe,
            body: { tableCode: "B01", capacity: 2 }
        });
        assert.equal(sameCodeOtherShop.status, 201);

        // Cross-profile access blocked (404)
        const crossGet = await apiReq(`/api/restaurant/tables/${t1Id}`, { token: tokenCafe });
        assert.equal(crossGet.status, 404);
        const crossDel = await apiReq(`/api/restaurant/tables/${t1Id}`, { method: "DELETE", token: tokenCafe });
        assert.equal(crossDel.status, 404);

        // Status patch, filter, reorder, delete
        const patchStatus = await apiReq(`/api/restaurant/tables/${t1Id}/status`, {
            method: "PATCH",
            token: tokenRest,
            body: { status: "maintenance" }
        });
        assert.equal(patchStatus.status, 200);
        assert.equal(patchStatus.body.data.table.status, "maintenance");

        const filtered = await apiReq("/api/restaurant/tables?status=maintenance&areaName=Tầng%201", { token: tokenRest });
        assert.equal(filtered.status, 200);
        assert.equal(filtered.body.data.tables.length, 1);

        const reordered = await apiReq("/api/restaurant/tables/reorder", {
            method: "PATCH",
            token: tokenRest,
            body: { orderedIds: [t2Id, t1Id] }
        });
        assert.equal(reordered.status, 200);
        assert.equal(reordered.body.data.tables[0].id, t2Id);

        const delRes = await apiReq(`/api/restaurant/tables/${t2Id}`, {
            method: "DELETE",
            token: tokenRest
        });
        assert.equal(delRes.status, 200);
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
}

console.log(`\nP18_G3_RESTAURANT_BACKEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
