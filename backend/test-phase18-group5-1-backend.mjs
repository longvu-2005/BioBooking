import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = __dirname;

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase18_group5_1_secret_123456";

const OWNER_REST_ACC = "11111111-1111-4111-8111-111111111111";
const OWNER_OTHER_ACC = "22222222-2222-4222-8222-222222222222";
const OWNER_SPA_ACC = "33333333-3333-4333-8333-333333333333";

const PROF_REST = "aaaa1111-1111-4111-8111-111111111111";
const PROF_OTHER = "bbbb2222-2222-4222-8222-222222222222";
const PROF_SPA = "cccc3333-3333-4333-8333-333333333333";

const TBL_ACTIVE = "e1111111-1111-4111-8111-111111111111";
const TBL_MAINT = "e2222222-2222-4222-8222-222222222222";
const TBL_INACTIVE = "e3333333-3333-4333-8333-333333333333";
const TBL_OTHER = "e4444444-4444-4444-8444-444444444444";

const RESV_CONF = "f1111111-1111-4111-8111-111111111111";
const RESV_PEND = "f2222222-2222-4222-8222-222222222222";
const RESV_CANC = "f3333333-3333-4333-8333-333333333333";
const RESV_REJ = "f4444444-4444-4444-8444-444444444444";
const RESV_COMP = "f5555555-5555-4555-8555-555555555555";
const RESV_NOSHOW = "f6666666-6666-4666-8666-666666666666";
const RESV_OTHER = "f7777777-7777-4777-8777-777777777777";

const BOOKING_SPA = "a1111111-1111-4111-8111-111111111111";
const SVC_SPA = "b1111111-1111-4111-8111-111111111111";

const dbState = {
    hasTableReservationsSchema: true,
    accounts: new Map([
        [OWNER_REST_ACC, { Id: OWNER_REST_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_OTHER_ACC, { Id: OWNER_OTHER_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_SPA_ACC, { Id: OWNER_SPA_ACC, Role: "owner", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        { Id: PROF_REST, AccountId: OWNER_REST_ACC, Slug: "pho-nha", ShopName: "Phở Nhà", BusinessType: "restaurant" },
        { Id: PROF_OTHER, AccountId: OWNER_OTHER_ACC, Slug: "cafe-khac", ShopName: "Cafe Khác", BusinessType: "cafe" },
        { Id: PROF_SPA, AccountId: OWNER_SPA_ACC, Slug: "spa-xinh", ShopName: "Spa Xinh", BusinessType: "spa_salon" }
    ],
    profileModules: new Map([
        [PROF_REST, [{ ModuleKey: "menu_catalog", IsEnabled: true }, { ModuleKey: "table_reservation", IsEnabled: true }]],
        [PROF_OTHER, [{ ModuleKey: "menu_catalog", IsEnabled: true }, { ModuleKey: "table_reservation", IsEnabled: true }]],
        [PROF_SPA, [{ ModuleKey: "service_booking", IsEnabled: true }]]
    ]),
    availabilities: [
        { ProfileId: PROF_REST, DayOfWeek: 1, StartTime: "09:00", EndTime: "22:00", IsDayOff: false },
        { ProfileId: PROF_REST, DayOfWeek: 0, StartTime: "09:00", EndTime: "22:00", IsDayOff: true }
    ],
    tables: [
        { Id: TBL_ACTIVE, ProfileId: PROF_REST, TableCode: "B01", TableName: "Bàn cửa sổ", AreaName: "Tầng 1", Capacity: 4, AllowCombine: true, Status: "active", SortOrder: 1 },
        { Id: TBL_MAINT, ProfileId: PROF_REST, TableCode: "B02", TableName: "Bàn bảo trì", AreaName: "Tầng 1", Capacity: 4, AllowCombine: false, Status: "maintenance", SortOrder: 2 },
        { Id: TBL_INACTIVE, ProfileId: PROF_REST, TableCode: "B03", TableName: "Bàn ngừng", AreaName: "Tầng 2", Capacity: 6, AllowCombine: false, Status: "inactive", SortOrder: 3 },
        { Id: TBL_OTHER, ProfileId: PROF_OTHER, TableCode: "C01", TableName: "Bàn khác", AreaName: "Sân", Capacity: 2, AllowCombine: false, Status: "active", SortOrder: 1 }
    ],
    reservations: [
        {
            Id: RESV_CONF, ProfileId: PROF_REST, CustomerName: "Nguyễn An", CustomerPhone: "0901111111", CustomerEmail: "an@example.com",
            ReservationDate: "2026-12-21", StartTime: "18:00", EndTime: "19:30", DurationMinutes: 90, PartySize: 4,
            AreaPreference: "Tầng 1", CustomerNote: "Gần cửa", Status: "confirmed", OwnerNote: "OK",
            CreatedAt: new Date("2026-12-20T01:00:00Z"), UpdatedAt: new Date("2026-12-20T02:00:00Z"), ConfirmedAt: new Date("2026-12-20T02:00:00Z"), CancelledAt: null
        },
        {
            Id: RESV_PEND, ProfileId: PROF_REST, CustomerName: "Trần Bình", CustomerPhone: "0902222222", CustomerEmail: null,
            ReservationDate: "2026-12-21", StartTime: "18:00", EndTime: "19:30", DurationMinutes: 90, PartySize: 2,
            AreaPreference: null, CustomerNote: null, Status: "pending", OwnerNote: null,
            CreatedAt: new Date("2026-12-20T03:00:00Z"), UpdatedAt: new Date("2026-12-20T03:00:00Z"), ConfirmedAt: null, CancelledAt: null
        },
        {
            Id: RESV_CANC, ProfileId: PROF_REST, CustomerName: "Lê Chi", CustomerPhone: "0903333333", CustomerEmail: null,
            ReservationDate: "2026-12-22", StartTime: "12:00", EndTime: "13:30", DurationMinutes: 90, PartySize: 2,
            AreaPreference: null, CustomerNote: null, Status: "cancelled", OwnerNote: null,
            CreatedAt: new Date("2026-12-20T01:30:00Z"), UpdatedAt: new Date("2026-12-20T01:35:00Z"), ConfirmedAt: null, CancelledAt: new Date("2026-12-20T01:35:00Z")
        },
        {
            Id: RESV_REJ, ProfileId: PROF_REST, CustomerName: "Phạm Dũng", CustomerPhone: "0904444444", CustomerEmail: null,
            ReservationDate: "2026-12-22", StartTime: "19:00", EndTime: "20:30", DurationMinutes: 90, PartySize: 6,
            AreaPreference: null, CustomerNote: null, Status: "rejected", OwnerNote: "Hết bàn",
            CreatedAt: new Date("2026-12-20T01:40:00Z"), UpdatedAt: new Date("2026-12-20T01:45:00Z"), ConfirmedAt: null, CancelledAt: null
        },
        {
            Id: RESV_COMP, ProfileId: PROF_REST, CustomerName: "Hoàng Em", CustomerPhone: "0905555555", CustomerEmail: null,
            ReservationDate: "2026-12-19", StartTime: "11:00", EndTime: "12:30", DurationMinutes: 90, PartySize: 2,
            AreaPreference: null, CustomerNote: null, Status: "completed", OwnerNote: null,
            CreatedAt: new Date("2026-12-19T02:00:00Z"), UpdatedAt: new Date("2026-12-19T06:00:00Z"), ConfirmedAt: new Date("2026-12-19T02:05:00Z"), CancelledAt: null
        },
        {
            Id: RESV_NOSHOW, ProfileId: PROF_REST, CustomerName: "Vũ Giang", CustomerPhone: "0906666666", CustomerEmail: null,
            ReservationDate: "2026-12-19", StartTime: "18:00", EndTime: "19:30", DurationMinutes: 90, PartySize: 4,
            AreaPreference: null, CustomerNote: null, Status: "no_show", OwnerNote: null,
            CreatedAt: new Date("2026-12-19T03:00:00Z"), UpdatedAt: new Date("2026-12-19T12:00:00Z"), ConfirmedAt: new Date("2026-12-19T03:05:00Z"), CancelledAt: null
        },
        {
            Id: RESV_OTHER, ProfileId: PROF_OTHER, CustomerName: "Khách Khác", CustomerPhone: "0909999999", CustomerEmail: null,
            ReservationDate: "2026-12-21", StartTime: "10:00", EndTime: "11:30", DurationMinutes: 90, PartySize: 2,
            AreaPreference: null, CustomerNote: null, Status: "confirmed", OwnerNote: null,
            CreatedAt: new Date("2026-12-20T04:00:00Z"), UpdatedAt: new Date("2026-12-20T04:00:00Z"), ConfirmedAt: new Date("2026-12-20T04:00:00Z"), CancelledAt: null
        }
    ],
    reservationTables: [
        { ReservationId: RESV_CONF, TableId: TBL_ACTIVE, ProfileId: PROF_REST },
        { ReservationId: RESV_OTHER, TableId: TBL_OTHER, ProfileId: PROF_OTHER }
    ],
    services: [
        { Id: SVC_SPA, ProfileId: PROF_SPA, Name: "Gội đầu dưỡng sinh" }
    ],
    bookings: [
        { Id: BOOKING_SPA, ProfileId: PROF_SPA, ServiceId: SVC_SPA, CustomerName: "Chị Lan", BookingDate: "2026-12-21", StartTime: "14:00", Status: "pending", CreatedAt: new Date("2026-12-20T02:30:00Z") }
    ]
};

function createMockRequest() {
    const params = {};
    const req = {
        input(name, _type, value) {
            params[name] = value;
            return req;
        },
        async query(sqlText) {
            const q = String(sqlText);

            if (q.includes("HasBusinessType") && q.includes("HasProfileModules")) {
                return { recordset: [{ HasBusinessType: 1, HasProfileModules: 1 }] };
            }

            if (q.includes("HasTableReservations")) {
                return { recordset: [{ HasTableReservations: dbState.hasTableReservationsSchema ? 1 : 0 }] };
            }

            if (q.includes("FROM dbo.Accounts") && q.includes("WHERE Id = @Id")) {
                const acc = dbState.accounts.get(String(params.Id).toLowerCase());
                return { recordset: acc ? [acc] : [] };
            }

            if (q.includes("FROM dbo.Profiles") && q.includes("WHERE AccountId = @AccountId")) {
                const p = dbState.profiles.find((x) => x.AccountId.toLowerCase() === String(params.AccountId).toLowerCase());
                return { recordset: p ? [p] : [] };
            }

            if (q.includes("FROM dbo.ProfileModules")) {
                const rows = dbState.profileModules.get(String(params.ProfileId).toLowerCase()) || [];
                return { recordset: rows };
            }

            if (q.includes("FROM dbo.Availabilities")) {
                const rows = dbState.availabilities
                    .filter((a) => a.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase())
                    .sort((a, b) => a.DayOfWeek - b.DayOfWeek);
                return { recordset: rows };
            }

            if (q.includes("FROM dbo.RestaurantTables") && !q.includes("TableReservationTables")) {
                const rows = dbState.tables
                    .filter((t) => t.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase())
                    .sort((a, b) => a.SortOrder - b.SortOrder || a.TableCode.localeCompare(b.TableCode));
                return { recordset: rows };
            }

            if (q.includes("FROM dbo.TableReservationTables rt")) {
                const resIds = Object.entries(params)
                    .filter(([k]) => k.startsWith("ResId"))
                    .map(([, v]) => String(v).toLowerCase());
                const rows = dbState.reservationTables
                    .filter((rt) => rt.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase() && resIds.includes(rt.ReservationId.toLowerCase()))
                    .map((rt) => {
                        const t = dbState.tables.find((x) => x.Id.toLowerCase() === rt.TableId.toLowerCase());
                        return {
                            ReservationId: rt.ReservationId,
                            TableId: rt.TableId,
                            TableCode: t.TableCode,
                            TableName: t.TableName,
                            AreaName: t.AreaName,
                            Capacity: t.Capacity,
                            SortOrder: t.SortOrder
                        };
                    })
                    .sort((a, b) => a.SortOrder - b.SortOrder || a.TableCode.localeCompare(b.TableCode));
                return { recordset: rows };
            }

            if (q.includes("FROM dbo.TableReservations") && q.includes("ReservationDate >= @StartDate")) {
                if (!dbState.hasTableReservationsSchema) {
                    throw new Error("Invalid object name 'dbo.TableReservations'.");
                }
                const rows = dbState.reservations
                    .filter(
                        (r) =>
                            r.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase() &&
                            r.ReservationDate >= params.StartDate &&
                            r.ReservationDate <= params.EndDate &&
                            (r.Status === "pending" || r.Status === "confirmed")
                    )
                    .sort(
                        (a, b) =>
                            a.ReservationDate.localeCompare(b.ReservationDate) ||
                            a.StartTime.localeCompare(b.StartTime) ||
                            a.CreatedAt - b.CreatedAt ||
                            a.Id.localeCompare(b.Id)
                    );
                return { recordset: rows };
            }

            if (q.includes("SELECT Status, COUNT(*) AS Cnt") && q.includes("FROM dbo.TableReservations")) {
                const counts = new Map();
                for (const r of dbState.reservations) {
                    if (r.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase()) {
                        counts.set(r.Status, (counts.get(r.Status) || 0) + 1);
                    }
                }
                return { recordset: Array.from(counts.entries()).map(([Status, Cnt]) => ({ Status, Cnt })) };
            }

            if (q.includes("SELECT COUNT(*) AS Total") && q.includes("FROM dbo.TableReservations")) {
                const filtered = filterReservations(params);
                return { recordset: [{ Total: filtered.length }] };
            }

            if (q.includes("FROM dbo.TableReservations") && q.includes("OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY")) {
                const filtered = filterReservations(params);
                const slice = filtered.slice(params.Offset, params.Offset + params.Limit);
                return { recordset: slice };
            }

            if (q.includes("FROM dbo.TableReservations") && q.includes("ORDER BY COALESCE(UpdatedAt, CreatedAt) DESC")) {
                if (!dbState.hasTableReservationsSchema) {
                    throw new Error("Invalid object name 'dbo.TableReservations'.");
                }
                const rows = dbState.reservations
                    .filter((r) => r.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase())
                    .sort((a, b) => (b.UpdatedAt || b.CreatedAt) - (a.UpdatedAt || a.CreatedAt) || b.Id.localeCompare(a.Id))
                    .slice(0, 15);
                return { recordset: rows };
            }

            if (q.includes("FROM dbo.Bookings b")) {
                const rows = dbState.bookings
                    .filter((b) => b.ProfileId.toLowerCase() === String(params.ProfileId).toLowerCase())
                    .map((b) => {
                        const s = dbState.services.find((x) => x.Id.toLowerCase() === b.ServiceId.toLowerCase());
                        return { ...b, ServiceName: s ? s.Name : "Dịch vụ" };
                    })
                    .sort((a, b) => b.CreatedAt - a.CreatedAt)
                    .slice(0, 15);
                return { recordset: rows };
            }

            throw new Error(`Unhandled mock query: ${q}`);
        }
    };
    return req;
}

function filterReservations(params) {
    return dbState.reservations
        .filter((r) => {
            if (r.ProfileId.toLowerCase() !== String(params.ProfileId).toLowerCase()) return false;
            if (params.Status && r.Status !== params.Status) return false;
            if (params.ReservationDate && r.ReservationDate !== params.ReservationDate) return false;
            if (params.Search) {
                const needle = String(params.Search).replace(/%/g, "").toLowerCase();
                if (!r.CustomerName.toLowerCase().includes(needle) && !r.CustomerPhone.toLowerCase().includes(needle)) {
                    return false;
                }
            }
            return true;
        })
        .sort(
            (a, b) =>
                b.ReservationDate.localeCompare(a.ReservationDate) ||
                b.StartTime.localeCompare(a.StartTime) ||
                b.CreatedAt - a.CreatedAt ||
                a.Id.localeCompare(b.Id)
        );
}

const mockPool = { request: () => createMockRequest() };
const dbModulePath = require.resolve(path.join(backendRoot, "src/config/database.js"));
const realDb = require(dbModulePath);
require.cache[dbModulePath] = {
    id: dbModulePath,
    filename: dbModulePath,
    loaded: true,
    exports: { sql: realDb.sql, getPool: async () => mockPool, closePool: async () => {} }
};

const app = require(path.join(backendRoot, "src/app.js"));
const { signToken } = require(path.join(backendRoot, "src/utils/jwt.js"));

const restToken = signToken({ id: OWNER_REST_ACC, role: "owner", sessionVersion: 1 });
const spaToken = signToken({ id: OWNER_SPA_ACC, role: "owner", sessionVersion: 1 });

let server;
let baseUrl = "";

async function apiReq(method, urlPath, token = null) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${urlPath}`, { method, headers });
    const data = await res.json();
    return { status: res.status, data };
}

let passed = 0;
async function test(name, fn) {
    try {
        await fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
    });
});

try {
    await test("1. Schedule API: single day, date range, validations, isolation, confirmed vs pending, table statuses", async () => {
        // Single day
        const single = await apiReq("GET", "/api/restaurant/reservations/schedule?date=2026-12-21", restToken);
        assert.equal(single.status, 200);
        assert.deepEqual(single.data.data.range, { startDate: "2026-12-21", endDate: "2026-12-21", days: 1 });
        assert.equal(single.data.data.tables.length, 3);
        assert.deepEqual(
            single.data.data.tables.map((t) => t.status),
            ["active", "maintenance", "inactive"]
        );
        assert.equal(single.data.data.reservations.length, 2);
        const conf = single.data.data.reservations.find((r) => r.reservationId === RESV_CONF);
        const pend = single.data.data.reservations.find((r) => r.reservationId === RESV_PEND);
        assert.equal(conf.isHoldingTable, true);
        assert.equal(conf.assignedTables.length, 1);
        assert.equal(conf.assignedTables[0].tableCode, "B01");
        assert.equal(conf.customerPhone, undefined); // No sensitive fields
        assert.equal(pend.isHoldingTable, false);
        assert.deepEqual(pend.assignedTables, []);
        assert.equal(single.data.data.availabilities.length, 2);

        // Date range
        const rangeRes = await apiReq("GET", "/api/restaurant/reservations/schedule?startDate=2026-12-20&endDate=2026-12-22", restToken);
        assert.equal(rangeRes.status, 200);
        assert.equal(rangeRes.data.data.range.days, 3);
        assert.equal(rangeRes.data.data.reservations.length, 2); // Cancelled & Rejected excluded from holding/active schedule

        // Invalid date, startDate > endDate, > 31 days
        const badDate = await apiReq("GET", "/api/restaurant/reservations/schedule?date=2026-02-30", restToken);
        assert.equal(badDate.status, 400);
        const reversed = await apiReq("GET", "/api/restaurant/reservations/schedule?startDate=2026-12-25&endDate=2026-12-21", restToken);
        assert.equal(reversed.status, 400);
        const tooLong = await apiReq("GET", "/api/restaurant/reservations/schedule?startDate=2026-12-01&endDate=2027-01-05", restToken);
        assert.equal(tooLong.status, 400);

        // Spa/Salon blocked
        const spaBlocked = await apiReq("GET", "/api/restaurant/reservations/schedule?date=2026-12-21", spaToken);
        assert.equal(spaBlocked.status, 403);
    });

    await test("2. Pagination & Status Counts: default, page 1/2, empty, invalid params, filters, counts, isolation", async () => {
        // Default query (backward compatible)
        const defRes = await apiReq("GET", "/api/restaurant/reservations", restToken);
        assert.equal(defRes.status, 200);
        assert.equal(defRes.data.data.reservations.length, 6);
        assert.deepEqual(defRes.data.data.pagination, { page: 1, limit: 20, total: 6, totalPages: 1 });
        assert.deepEqual(defRes.data.data.counts, {
            pending: 1,
            confirmed: 1,
            rejected: 1,
            cancelled: 1,
            completed: 1,
            noShow: 1
        });

        // Page 1 & Page 2 (limit=2)
        const p1 = await apiReq("GET", "/api/restaurant/reservations?page=1&limit=2", restToken);
        const p2 = await apiReq("GET", "/api/restaurant/reservations?page=2&limit=2", restToken);
        assert.equal(p1.status, 200);
        assert.equal(p2.status, 200);
        assert.equal(p1.data.data.reservations.length, 2);
        assert.equal(p2.data.data.reservations.length, 2);
        assert.equal(p1.data.data.pagination.totalPages, 3);
        const p1Ids = new Set(p1.data.data.reservations.map((r) => r.id));
        for (const r of p2.data.data.reservations) {
            assert.equal(p1Ids.has(r.id), false);
        }

        // Empty result
        const empty = await apiReq("GET", "/api/restaurant/reservations?search=KhongTonTaiXYZ", restToken);
        assert.equal(empty.status, 200);
        assert.equal(empty.data.data.reservations.length, 0);
        assert.deepEqual(empty.data.data.pagination, { page: 1, limit: 20, total: 0, totalPages: 0 });
        assert.equal(empty.data.data.counts.pending, 1); // Store-wide counts preserved

        // Filter by status + date + search
        const filtered = await apiReq("GET", "/api/restaurant/reservations?status=confirmed&date=2026-12-21&search=090111", restToken);
        assert.equal(filtered.status, 200);
        assert.equal(filtered.data.data.reservations.length, 1);
        assert.equal(filtered.data.data.reservations[0].id, RESV_CONF);

        // Invalid page / limit
        const badPage = await apiReq("GET", "/api/restaurant/reservations?page=0", restToken);
        assert.equal(badPage.status, 400);
        const badLimit = await apiReq("GET", "/api/restaurant/reservations?limit=101", restToken);
        assert.equal(badLimit.status, 400);
    });

    await test("3. Notification integration: Spa Bookings, Restaurant TableReservations, stable ID, targetUrl, disabled/missing schema", async () => {
        // Spa/Salon keeps Bookings notification
        const spaNotif = await apiReq("GET", "/api/notifications", spaToken);
        assert.equal(spaNotif.status, 200);
        assert.equal(spaNotif.data.data.notifications.length, 1);
        assert.equal(spaNotif.data.data.notifications[0].entityType, "booking");
        assert.equal(spaNotif.data.data.notifications[0].targetUrl, "/dashboard/bookings");

        // Restaurant receives TableReservations notification with stable ID & targetUrl
        const restNotif1 = await apiReq("GET", "/api/notifications", restToken);
        const restNotif2 = await apiReq("GET", "/api/notifications", restToken);
        assert.equal(restNotif1.status, 200);
        assert.equal(restNotif1.data.data.notifications.length, 6);
        const first = restNotif1.data.data.notifications[0];
        assert.equal(first.entityType, "table_reservation");
        assert.ok(first.id.startsWith("resv:"));
        assert.equal(first.targetUrl, `/dashboard/reservations?reservationId=${first.reservationId}`);
        assert.deepEqual(restNotif1.data.data.notifications, restNotif2.data.data.notifications);

        // Module disabled -> []
        dbState.profileModules.set(PROF_REST, [{ ModuleKey: "menu_catalog", IsEnabled: true }, { ModuleKey: "table_reservation", IsEnabled: false }]);
        const disabledNotif = await apiReq("GET", "/api/notifications", restToken);
        assert.equal(disabledNotif.status, 200);
        assert.deepEqual(disabledNotif.data.data.notifications, []);

        // TableReservations schema missing -> [] without SQL error
        dbState.profileModules.set(PROF_REST, [{ ModuleKey: "menu_catalog", IsEnabled: true }, { ModuleKey: "table_reservation", IsEnabled: true }]);
        dbState.hasTableReservationsSchema = false;
        const missingSchemaNotif = await apiReq("GET", "/api/notifications", restToken);
        assert.equal(missingSchemaNotif.status, 200);
        assert.deepEqual(missingSchemaNotif.data.data.notifications, []);
        dbState.hasTableReservationsSchema = true;
    });
} finally {
    await new Promise((resolve) => server.close(resolve));
}

console.log(`\nP18_G5_1_BACKEND_SUMMARY: ${passed}/3 PASS`);
