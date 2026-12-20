import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = __dirname;

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase18_group4_resv_secret_123456";
process.env.DISABLE_PUBLIC_RATE_LIMIT = "true";

const OWNER_REST_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_OTHER_ACC = "22222222-2222-4222-8222-222222222222";
const OWNER_SPA_ACC = "33333333-3333-4333-8333-333333333333";

const PROF_REST = "aaaa1111-1111-4111-8111-111111111111";
const PROF_OTHER = "bbbb2222-2222-4222-8222-222222222222";
const PROF_SPA = "cccc3333-3333-4333-8333-333333333333";

const SITE_REST = "d1111111-1111-4111-8111-111111111111";
const SITE_SPA = "d2222222-2222-4222-8222-222222222222";

const TBL_2A = "e1111111-1111-4111-8111-111111111111";
const TBL_4A = "e2222222-2222-4222-8222-222222222222";
const TBL_4_NOCOMBINE = "e3333333-3333-4333-8333-333333333333";
const TBL_MAINT = "e4444444-4444-4444-8444-444444444444";

// Compute next Monday (DayOfWeek = 1) and next Sunday (DayOfWeek = 0, closed) in Asia/Ho_Chi_Minh
function getFutureDateForDow(targetDow) {
    const d = new Date(Date.now() + 2 * 86400000);
    while (d.getUTCDay() !== targetDow) {
        d.setUTCDate(d.getUTCDate() + 1);
    }
    return d.toISOString().slice(0, 10);
}
const OPEN_DATE = getFutureDateForDow(1);
const CLOSED_DATE = getFutureDateForDow(0);
const PAST_DATE = "2020-01-06";

const dbState = {
    accounts: new Map([
        [OWNER_REST_ACC, { Id: OWNER_REST_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_OTHER_ACC, { Id: OWNER_OTHER_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_SPA_ACC, { Id: OWNER_SPA_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        { Id: PROF_REST, AccountId: OWNER_REST_ACC, Slug: "nha-hang-a", ShopName: "Nhà hàng A", BusinessType: "restaurant" },
        { Id: PROF_OTHER, AccountId: OWNER_OTHER_ACC, Slug: "cafe-b", ShopName: "Cafe B", BusinessType: "cafe" },
        { Id: PROF_SPA, AccountId: OWNER_SPA_ACC, Slug: "spa-c", ShopName: "Spa C", BusinessType: "spa_salon" }
    ],
    sites: [
        { Id: SITE_REST, ProfileId: PROF_REST, SiteName: "Site Rest", Status: "draft" },
        { Id: SITE_SPA, ProfileId: PROF_SPA, SiteName: "Site Spa", Status: "draft" }
    ],
    pages: [],
    availabilities: [
        { ProfileId: PROF_REST, DayOfWeek: 1, StartTime: "09:00", EndTime: "22:00", IsDayOff: false },
        { ProfileId: PROF_REST, DayOfWeek: 0, StartTime: "09:00", EndTime: "22:00", IsDayOff: true }
    ],
    restaurantSettings: [
        {
            ProfileId: PROF_REST,
            ApprovalMode: "AUTO_APPROVE",
            DefaultDiningMinutes: 90,
            AllowTableCombine: true,
            MaxPartySize: 10
        }
    ],
    restaurantTables: [
        { Id: TBL_2A, ProfileId: PROF_REST, TableCode: "B02", TableName: "Bàn 2", AreaName: "Tầng 1", Capacity: 2, AllowCombine: true, Status: "active", SortOrder: 1 },
        { Id: TBL_4A, ProfileId: PROF_REST, TableCode: "B04", TableName: "Bàn 4", AreaName: "Tầng 1", Capacity: 4, AllowCombine: true, Status: "active", SortOrder: 2 },
        { Id: TBL_4_NOCOMBINE, ProfileId: PROF_REST, TableCode: "VIP1", TableName: "VIP 4", AreaName: "VIP", Capacity: 4, AllowCombine: false, Status: "active", SortOrder: 3 },
        { Id: TBL_MAINT, ProfileId: PROF_REST, TableCode: "M01", TableName: "Bảo trì", AreaName: "Tầng 1", Capacity: 8, AllowCombine: true, Status: "maintenance", SortOrder: 4 }
    ],
    tableReservations: [],
    tableReservationTables: []
};

let idCounter = 1;
const nextUuid = () => `f0000000-0000-4000-8000-${String(idCounter++).padStart(12, "0")}`;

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
            if (q.includes("FROM dbo.Profiles") && q.includes("WHERE Id = @ProfileId")) {
                const p = dbState.profiles.find((x) => x.Id === inputs.ProfileId);
                return { recordset: p ? [{ Id: p.Id }] : [] };
            }
            if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
                return { recordset: [] };
            }
            if (q.includes("FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId")) {
                const s = dbState.sites.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.includes("FROM dbo.WebsiteAssets")) {
                return { recordset: [] };
            }
            if (q.includes("SELECT COUNT(*) AS TotalPages FROM dbo.WebsitePages")) {
                return { recordset: [{ TotalPages: 0 }] };
            }
            if (q.includes("FROM dbo.WebsitePages WHERE SiteId = @SiteId AND IsHome = 1")) {
                return { recordset: [] };
            }
            if (q.startsWith("INSERT INTO dbo.WebsitePages")) {
                const p = {
                    Id: nextUuid(),
                    SiteId: inputs.SiteId,
                    PageType: inputs.PageType,
                    Name: inputs.Name,
                    Slug: inputs.Slug,
                    SeoDescription: inputs.SeoDescription ?? null,
                    IsHome: Boolean(inputs.IsHome),
                    DraftJson: inputs.DraftJson,
                    PublishedJson: null,
                    DraftVersion: 1,
                    PublishedVersion: null,
                    IsPublished: false,
                    CreatedAt: new Date(),
                    UpdatedAt: new Date(),
                    PublishedAt: null
                };
                dbState.pages.push(p);
                return { recordset: [p] };
            }
            if (q.includes("FROM dbo.RestaurantSettings") && q.includes("WHERE ProfileId = @ProfileId")) {
                const s = dbState.restaurantSettings.find((x) => x.ProfileId === inputs.ProfileId);
                return { recordset: s ? [s] : [] };
            }
            if (q.includes("FROM dbo.Availabilities WHERE ProfileId = @ProfileId AND DayOfWeek = @DayOfWeek")) {
                return {
                    recordset: dbState.availabilities.filter(
                        (a) => a.ProfileId === inputs.ProfileId && a.DayOfWeek === Number(inputs.DayOfWeek)
                    )
                };
            }
            if (q.includes("FROM dbo.Availabilities WHERE ProfileId = @ProfileId ORDER BY DayOfWeek")) {
                return {
                    recordset: dbState.availabilities.filter((a) => a.ProfileId === inputs.ProfileId)
                };
            }
            if (q.includes("SELECT DISTINCT AreaName FROM dbo.RestaurantTables")) {
                const areas = Array.from(
                    new Set(
                        dbState.restaurantTables
                            .filter((t) => t.ProfileId === inputs.ProfileId && t.Status === "active" && t.AreaName)
                            .map((t) => t.AreaName)
                    )
                );
                return { recordset: areas.map((AreaName) => ({ AreaName })) };
            }
            if (q.includes("FROM dbo.RestaurantTables") && q.includes("WHERE ProfileId = @ProfileId")) {
                return {
                    recordset: dbState.restaurantTables
                        .filter((t) => t.ProfileId === inputs.ProfileId)
                        .sort((a, b) => a.Id.localeCompare(b.Id))
                };
            }
            if (q.includes("FROM dbo.TableReservations r") && q.includes("INNER JOIN dbo.TableReservationTables rt")) {
                const rows = [];
                for (const r of dbState.tableReservations) {
                    if (
                        r.ProfileId === inputs.ProfileId &&
                        r.ReservationDate === inputs.ReservationDate &&
                        r.Status === "confirmed"
                    ) {
                        for (const rt of dbState.tableReservationTables) {
                            if (rt.ReservationId === r.Id && rt.ProfileId === r.ProfileId) {
                                rows.push({ StartTime: r.StartTime, EndTime: r.EndTime, TableId: rt.TableId });
                            }
                        }
                    }
                }
                return { recordset: rows };
            }
            if (q.startsWith("INSERT INTO dbo.TableReservations")) {
                const row = {
                    Id: nextUuid(),
                    ProfileId: inputs.ProfileId,
                    CustomerName: inputs.CustomerName,
                    CustomerPhone: inputs.CustomerPhone,
                    CustomerEmail: inputs.CustomerEmail ?? null,
                    ReservationDate: inputs.ReservationDate,
                    StartTime: inputs.StartTime.slice(0, 5),
                    EndTime: inputs.EndTime.slice(0, 5),
                    DurationMinutes: inputs.DurationMinutes,
                    PartySize: inputs.PartySize,
                    AreaPreference: inputs.AreaPreference ?? null,
                    CustomerNote: inputs.CustomerNote ?? null,
                    Status: inputs.Status,
                    OwnerNote: null,
                    CreatedAt: new Date(),
                    UpdatedAt: new Date(),
                    ConfirmedAt: inputs.Status === "confirmed" ? new Date() : null,
                    CancelledAt: null
                };
                dbState.tableReservations.push(row);
                return { recordset: [row] };
            }
            if (q.startsWith("INSERT INTO dbo.TableReservationTables")) {
                dbState.tableReservationTables.push({
                    ReservationId: inputs.ReservationId,
                    TableId: inputs.TableId,
                    ProfileId: inputs.ProfileId
                });
                return { recordset: [] };
            }
            if (q.includes("FROM dbo.TableReservationTables rt INNER JOIN dbo.RestaurantTables t")) {
                const resIds = Object.keys(inputs)
                    .filter((k) => k.startsWith("ResId"))
                    .map((k) => String(inputs[k]).toLowerCase());
                const rows = [];
                for (const rt of dbState.tableReservationTables) {
                    if (rt.ProfileId === inputs.ProfileId && resIds.includes(rt.ReservationId.toLowerCase())) {
                        const tbl = dbState.restaurantTables.find((t) => t.Id.toLowerCase() === rt.TableId.toLowerCase());
                        if (tbl) {
                            rows.push({
                                ReservationId: rt.ReservationId,
                                TableId: tbl.Id,
                                TableCode: tbl.TableCode,
                                TableName: tbl.TableName,
                                AreaName: tbl.AreaName,
                                Capacity: tbl.Capacity
                            });
                        }
                    }
                }
                return { recordset: rows };
            }
            if (q.includes("FROM dbo.TableReservations") && q.includes("WHERE Id = @Id AND ProfileId = @ProfileId")) {
                const r = dbState.tableReservations.find(
                    (x) => x.Id.toLowerCase() === String(inputs.Id).toLowerCase() && x.ProfileId === inputs.ProfileId
                );
                return { recordset: r ? [r] : [] };
            }
            if (q.startsWith("UPDATE dbo.TableReservations SET Status = 'confirmed'")) {
                const r = dbState.tableReservations.find(
                    (x) =>
                        x.Id.toLowerCase() === String(inputs.Id).toLowerCase() &&
                        x.ProfileId === inputs.ProfileId &&
                        x.Status === "pending"
                );
                if (!r) return { recordset: [] };
                r.Status = "confirmed";
                r.ConfirmedAt = new Date();
                if (inputs.OwnerNote) r.OwnerNote = inputs.OwnerNote;
                return { recordset: [r] };
            }
            if (q.startsWith("UPDATE dbo.TableReservations SET Status = @NextStatus")) {
                const r = dbState.tableReservations.find(
                    (x) =>
                        x.Id.toLowerCase() === String(inputs.Id).toLowerCase() &&
                        x.ProfileId === inputs.ProfileId &&
                        x.Status === inputs.ExpectedStatus
                );
                if (!r) return { recordset: [] };
                r.Status = inputs.NextStatus;
                if (inputs.NextStatus === "cancelled") r.CancelledAt = new Date();
                if (inputs.OwnerNote) r.OwnerNote = inputs.OwnerNote;
                return { recordset: [r] };
            }
            if (q.includes("FROM dbo.TableReservations WHERE")) {
                const rows = dbState.tableReservations.filter((r) => {
                    if (r.ProfileId !== inputs.ProfileId) return false;
                    if (q.includes("Status = @Status") && r.Status !== inputs.Status) return false;
                    if (q.includes("ReservationDate = @ReservationDate") && r.ReservationDate !== inputs.ReservationDate) return false;
                    if (q.includes("CustomerName LIKE @Search")) {
                        const needle = String(inputs.Search).replace(/%/g, "").toLowerCase();
                        if (!r.CustomerName.toLowerCase().includes(needle) && !r.CustomerPhone.includes(needle)) {
                            return false;
                        }
                    }
                    return true;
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

    await test("1. Public reservation-options & time/party validations (past, closed day, outside hours, maxPartySize)", async () => {
        const spaOpts = await apiReq("/api/public/spa-c/reservation-options");
        assert.equal(spaOpts.status, 404);

        const opts = await apiReq("/api/public/nha-hang-a/reservation-options");
        assert.equal(opts.status, 200);
        assert.equal(opts.body.data.settings.defaultDiningMinutes, 90);
        assert.equal(opts.body.data.settings.maxPartySize, 10);

        const pastRes = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "An", customerPhone: "0901234567", reservationDate: PAST_DATE, startTime: "12:00", partySize: 2 }
        });
        assert.equal(pastRes.status, 400);

        const closedRes = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "An", customerPhone: "0901234567", reservationDate: CLOSED_DATE, startTime: "12:00", partySize: 2 }
        });
        assert.equal(closedRes.status, 400);

        const outsideHours = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "An", customerPhone: "0901234567", reservationDate: OPEN_DATE, startTime: "21:30", partySize: 2 }
        });
        assert.equal(outsideHours.status, 400);

        const overMax = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "An", customerPhone: "0901234567", reservationDate: OPEN_DATE, startTime: "12:00", partySize: 12 }
        });
        assert.equal(overMax.status, 400);
    });

    let autoConfirmedId;

    await test("2. AUTO_APPROVE: best-fit, table combination (only allowCombine=true), non-overlap, and 409 NO_AVAILABLE_TABLE", async () => {
        // Party of 2 -> allocates TBL_2A (best-fit 2 seats), NOT 4-seat table
        const r2 = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Khách 2", customerPhone: "0901111111", reservationDate: OPEN_DATE, startTime: "18:00", partySize: 2 }
        });
        assert.equal(r2.status, 201);
        assert.equal(r2.body.data.reservation.status, "confirmed");
        assert.equal(r2.body.data.reservation.assignedTables[0].id, TBL_2A);
        autoConfirmedId = r2.body.data.reservation.id;

        // Party of 6 at 12:00 -> combines TBL_4A (4) + TBL_2A (2); VIP1 (allowCombine=false) is NOT combined
        const r6 = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Đoàn 6", customerPhone: "0902222222", reservationDate: OPEN_DATE, startTime: "12:00", partySize: 6 }
        });
        assert.equal(r6.status, 201);
        assert.equal(r6.body.data.reservation.status, "confirmed");
        assert.equal(r6.body.data.reservation.assignedTables.length, 2);

        // At 18:00, TBL_2A is occupied; TBL_4A and VIP1 are free -> party of 6 cannot fit (4+0 combinable < 6) -> 409
        const r6Full = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Đoàn 6 Trùng", customerPhone: "0903333333", reservationDate: OPEN_DATE, startTime: "18:30", partySize: 6 }
        });
        assert.equal(r6Full.status, 409);
        assert.equal(r6Full.body.code, "NO_AVAILABLE_TABLE");

        // Non-overlapping 19:30 -> TBL_2A is free again!
        const rNext = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Khách 19h30", customerPhone: "0904444444", reservationDate: OPEN_DATE, startTime: "19:30", partySize: 2 }
        });
        assert.equal(rNext.status, 201);
        assert.equal(rNext.body.data.reservation.assignedTables[0].id, TBL_2A);
    });

    await test("3. Concurrent AUTO_APPROVE & Cancel frees table", async () => {
        // Cancel autoConfirmedId (18:00 TBL_2A) -> frees TBL_2A
        const cancelRes = await apiReq(`/api/restaurant/reservations/${autoConfirmedId}/cancel`, {
            method: "PATCH",
            token: tokenRest,
            body: {}
        });
        assert.equal(cancelRes.status, 200);
        assert.equal(cancelRes.body.data.reservation.status, "cancelled");

        // Now at 18:00: TBL_2A, TBL_4A, VIP1 are free -> 5 concurrent requests for party of 4 (only 2 single 4-seat tables + 0 combinable left? Wait: TBL_4A + VIP1 = 2 tables of 4; TBL_2A = 2 seats -> max 2 concurrent party-4 succeed, 3 fail 409!)
        const conc = await Promise.all(
            [1, 2, 3, 4, 5].map((n) =>
                apiReq("/api/public/nha-hang-a/reservations", {
                    method: "POST",
                    body: { customerName: `Conc ${n}`, customerPhone: `090999000${n}`, reservationDate: OPEN_DATE, startTime: "18:00", partySize: 4 }
                })
            )
        );
        const okCount = conc.filter((r) => r.status === 201).length;
        const conflictCount = conc.filter((r) => r.status === 409 && r.body.code === "NO_AVAILABLE_TABLE").length;
        assert.equal(okCount, 2);
        assert.equal(conflictCount, 3);
    });

    await test("4. MANUAL_APPROVAL, Pending does not hold table, Concurrent Owner Confirm, Reject, Complete/No-show time rules, Isolation", async () => {
        dbState.restaurantSettings[0].ApprovalMode = "MANUAL_APPROVAL";

        const p1 = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Manual 1", customerPhone: "0911111111", reservationDate: OPEN_DATE, startTime: "15:00", partySize: 4, areaPreference: "VIP" }
        });
        const p2 = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Manual 2", customerPhone: "0922222222", reservationDate: OPEN_DATE, startTime: "15:00", partySize: 4, areaPreference: "VIP" }
        });
        const p3 = await apiReq("/api/public/nha-hang-a/reservations", {
            method: "POST",
            body: { customerName: "Manual 3", customerPhone: "0933333333", reservationDate: OPEN_DATE, startTime: "15:00", partySize: 4 }
        });
        assert.equal(p1.status, 201);
        assert.equal(p1.body.data.reservation.status, "pending");
        assert.equal(p1.body.data.reservation.assignedTables.length, 0);

        const id1 = p1.body.data.reservation.id;
        const id2 = p2.body.data.reservation.id;
        const id3 = p3.body.data.reservation.id;

        // Cross-profile isolation: Owner B cannot view or confirm Owner A reservation
        const crossGet = await apiReq(`/api/restaurant/reservations/${id1}`, { token: tokenOther });
        assert.equal(crossGet.status, 404);

        // Concurrent confirm of p1, p2, p3 (only 2 tables of >=4 seats exist at 15:00: VIP1 and TBL_4A)
        const [c1, c2, c3] = await Promise.all([
            apiReq(`/api/restaurant/reservations/${id1}/confirm`, { method: "PATCH", token: tokenRest, body: {} }),
            apiReq(`/api/restaurant/reservations/${id2}/confirm`, { method: "PATCH", token: tokenRest, body: {} }),
            apiReq(`/api/restaurant/reservations/${id3}/confirm`, { method: "PATCH", token: tokenRest, body: {} })
        ]);
        const cOk = [c1, c2, c3].filter((r) => r.status === 200).length;
        const c409 = [c1, c2, c3].filter((r) => r.status === 409 && r.body.code === "NO_AVAILABLE_TABLE").length;
        assert.equal(cOk, 2);
        assert.equal(c409, 1);

        // Double confirm on already-confirmed reservation -> 409 RESERVATION_STATUS_CONFLICT
        const confirmedOne = [c1, c2, c3].find((r) => r.status === 200).body.data.reservation.id;
        const dblConfirm = await apiReq(`/api/restaurant/reservations/${confirmedOne}/confirm`, {
            method: "PATCH",
            token: tokenRest,
            body: {}
        });
        assert.equal(dblConfirm.status, 409);
        assert.equal(dblConfirm.body.code, "RESERVATION_STATUS_CONFLICT");

        // Cannot complete a future reservation before end time
        const earlyComplete = await apiReq(`/api/restaurant/reservations/${confirmedOne}/complete`, {
            method: "PATCH",
            token: tokenRest,
            body: {}
        });
        assert.equal(earlyComplete.status, 400);

        // Reject the remaining pending one
        const pendingOne = [c1, c2, c3].find((r) => r.status === 409);
        const pendingId = pendingOne === c1 ? id1 : pendingOne === c2 ? id2 : id3;
        const rejRes = await apiReq(`/api/restaurant/reservations/${pendingId}/reject`, {
            method: "PATCH",
            token: tokenRest,
            body: { ownerNote: "Hết bàn" }
        });
        assert.equal(rejRes.status, 200);
        assert.equal(rejRes.body.data.reservation.status, "rejected");

        // Past confirmed reservation CAN be completed
        const pastResvId = nextUuid();
        dbState.tableReservations.push({
            Id: pastResvId,
            ProfileId: PROF_REST,
            CustomerName: "Past Guest",
            CustomerPhone: "0988888888",
            ReservationDate: PAST_DATE,
            StartTime: "10:00",
            EndTime: "11:30",
            DurationMinutes: 90,
            PartySize: 2,
            Status: "confirmed",
            CreatedAt: new Date(),
            UpdatedAt: new Date()
        });
        const compPast = await apiReq(`/api/restaurant/reservations/${pastResvId}/complete`, {
            method: "PATCH",
            token: tokenRest,
            body: {}
        });
        assert.equal(compPast.status, 200);
        assert.equal(compPast.body.data.reservation.status, "completed");
    });

    await test("5. Website Builder restriction: Spa cannot save MenuCatalog/TableReservation; Restaurant can", async () => {
        const fnbDoc = {
            schemaVersion: 1,
            pageMeta: { pageType: "landing", title: "Menu & Reserve" },
            globalStyles: {},
            sections: [
                {
                    id: "sec_1",
                    type: "section",
                    children: [
                        { id: "mc_1", type: "MenuCatalog", props: { title: "Thực đơn" } },
                        { id: "tr_1", type: "TableReservation", props: { title: "Đặt bàn" } }
                    ]
                }
            ]
        };

        const spaCreate = await apiReq("/api/website/pages", {
            method: "POST",
            token: tokenSpa,
            body: { pageType: "landing", name: "F&B", slug: "fnb-bad", draftJson: fnbDoc }
        });
        assert.equal(spaCreate.status, 400);

        const restCreate = await apiReq("/api/website/pages", {
            method: "POST",
            token: tokenRest,
            body: { pageType: "landing", name: "Đặt bàn & Menu", slug: "dat-ban", draftJson: fnbDoc }
        });
        assert.equal(restCreate.status, 201);
    });
} finally {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
}

console.log(`\nP18_G4_RESERVATION_BACKEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
