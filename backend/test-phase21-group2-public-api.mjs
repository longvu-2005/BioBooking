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

const dbConfig = require("./src/config/database");
const { sql, getPool: realGetPool } = dbConfig;

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_LOCKED = "22222222-2222-4222-8222-222222222222";

const PROF_SPA = "aaaa1111-1111-4111-8111-111111111111";
const PROF_REST = "aaaa2222-2222-4222-8222-222222222222";
const PROF_CAFE = "aaaa3333-3333-4333-8333-333333333333";
const PROF_EMPTY = "aaaa4444-4444-4444-8444-444444444444";
const PROF_LOCKED = "bbbb1111-1111-4111-8111-111111111111";

const SVC_SPA = "51111111-1111-4111-8111-111111111111";
const CAT_REST = "61111111-1111-4111-8111-111111111111";
const ITEM_REST = "71111111-1111-4111-8111-111111111111";
const ASSET_REST = "81111111-1111-4111-8111-111111111111";
const CAT_CAFE = "62222222-2222-4222-8222-222222222222";
const ITEM_CAFE = "72222222-2222-4222-8222-222222222222";

const createState = () => ({
    accounts: new Map([
        [OWNER_A, { Id: OWNER_A, IsActive: true }],
        [OWNER_LOCKED, { Id: OWNER_LOCKED, IsActive: false }]
    ]),
    profiles: [
        {
            Id: PROF_SPA,
            AccountId: OWNER_A,
            Slug: "spa-a",
            ShopName: "Spa A",
            Bio: "Spa Bio",
            AvatarUrl: null,
            Address: "123 Le Loi",
            Phone: "0901111111",
            ZaloUrl: "https://zalo.me/1",
            FacebookUrl: null,
            ThemeColor: "pink",
            IsPro: false,
            BusinessType: "spa_salon"
        },
        {
            Id: PROF_REST,
            AccountId: OWNER_A,
            Slug: "rest-a",
            ShopName: "Restaurant A",
            Bio: "Fine Dining",
            AvatarUrl: null,
            Address: "456 Nguyen Hue",
            Phone: "0902222222",
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "orange",
            IsPro: true,
            BusinessType: "restaurant"
        },
        {
            Id: PROF_CAFE,
            AccountId: OWNER_A,
            Slug: "cafe-no-resv",
            ShopName: "Cafe No Resv",
            Bio: "Takeaway & Dine-in",
            AvatarUrl: null,
            Address: "789 Pasteur",
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "green",
            IsPro: false,
            BusinessType: "cafe"
        },
        {
            Id: PROF_EMPTY,
            AccountId: OWNER_A,
            Slug: "empty-spa",
            ShopName: "Empty Spa",
            Bio: null,
            AvatarUrl: null,
            Address: null,
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "blue",
            IsPro: false,
            BusinessType: "spa_salon"
        },
        {
            Id: PROF_LOCKED,
            AccountId: OWNER_LOCKED,
            Slug: "locked-shop",
            ShopName: "Locked Shop",
            Bio: null,
            AvatarUrl: null,
            Address: null,
            Phone: null,
            ZaloUrl: null,
            FacebookUrl: null,
            ThemeColor: "pink",
            IsPro: false,
            BusinessType: "spa_salon"
        }
    ],
    profileModules: [
        { ProfileId: PROF_SPA, ModuleKey: "service_booking", IsEnabled: true },
        { ProfileId: PROF_REST, ModuleKey: "menu_catalog", IsEnabled: true },
        { ProfileId: PROF_REST, ModuleKey: "table_reservation", IsEnabled: true },
        // Cafe with table_reservation explicitly disabled
        { ProfileId: PROF_CAFE, ModuleKey: "menu_catalog", IsEnabled: true },
        { ProfileId: PROF_CAFE, ModuleKey: "table_reservation", IsEnabled: false },
        { ProfileId: PROF_EMPTY, ModuleKey: "service_booking", IsEnabled: true }
    ],
    services: [
        { Id: SVC_SPA, ProfileId: PROF_SPA, Name: "Facial", Description: "Glow", Price: 300000, DurationMinutes: 60, ImageUrl: null, IsActive: true }
    ],
    availabilities: [
        { ProfileId: PROF_SPA, DayOfWeek: 1, StartTime: "09:00", EndTime: "18:00", SlotInterval: 60, IsDayOff: false },
        { ProfileId: PROF_REST, DayOfWeek: 1, StartTime: "10:00", EndTime: "22:00", SlotInterval: 30, IsDayOff: false }
    ],
    menuCategories: [
        { Id: CAT_REST, ProfileId: PROF_REST, Name: "Khai vị", Description: "Starter", SortOrder: 1, IsActive: true },
        { Id: CAT_CAFE, ProfileId: PROF_CAFE, Name: "Cà phê", Description: null, SortOrder: 1, IsActive: true }
    ],
    menuItems: [
        { Id: ITEM_REST, ProfileId: PROF_REST, CategoryId: CAT_REST, Name: "Gỏi cuốn", Description: "Tôm thịt", Price: 65000, AssetId: ASSET_REST, AvailabilityStatus: "available", IsFeatured: true, SortOrder: 1 },
        { Id: ITEM_CAFE, ProfileId: PROF_CAFE, CategoryId: CAT_CAFE, Name: "Bạc xỉu", Description: "Đá", Price: 39000, AssetId: null, AvailabilityStatus: "available", IsFeatured: false, SortOrder: 1 }
    ],
    restaurantSettings: [
        { ProfileId: PROF_REST, ApprovalMode: "AUTO_APPROVE", DefaultDiningMinutes: 90, AllowTableCombine: true, MaxPartySize: 12 }
    ],
    restaurantTables: [
        { ProfileId: PROF_REST, AreaName: "Sân vườn", Status: "active" }
    ]
});

const createMockPool = (state) => {
    const runQuery = async (sqlText, inputs) => {
        const q = sqlText.replace(/\s+/g, " ").trim();

        if (q.includes("COL_LENGTH(N'dbo.Profiles', N'BusinessType')")) {
            return { recordset: [{ HasBusinessType: 1, HasProfileModules: 1 }] };
        }
        if (q.includes("OBJECT_ID(N'dbo.MenuCategories', N'U')")) {
            return { recordset: [{ HasCategories: 1, HasItems: 1 }] };
        }
        if (q.includes("OBJECT_ID(N'dbo.RestaurantSettings', N'U')")) {
            return { recordset: [{ HasSettings: 1, HasTables: 1 }] };
        }
        if (q.includes("OBJECT_ID(N'dbo.TableReservations', N'U')")) {
            return { recordset: [{ HasTableReservations: 1 }] };
        }
        if (q.includes("FROM dbo.Profiles p INNER JOIN dbo.Accounts a ON p.AccountId = a.Id WHERE LOWER(p.Slug) = @Slug AND a.IsActive = 1")) {
            const match = state.profiles.find((p) => {
                const acc = state.accounts.get(p.AccountId);
                return p.Slug.toLowerCase() === String(inputs.Slug).toLowerCase() && acc?.IsActive;
            });
            return { recordset: match ? [match] : [] };
        }
        if (q.includes("SELECT BusinessType FROM dbo.Profiles WHERE Id = @Id")) {
            const p = state.profiles.find((x) => x.Id === inputs.Id);
            return { recordset: p ? [{ BusinessType: p.BusinessType }] : [] };
        }
        if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
            return { recordset: state.profileModules.filter((m) => m.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.Services WHERE ProfileId = @ProfileId AND IsActive = 1")) {
            return { recordset: state.services.filter((s) => s.ProfileId === inputs.ProfileId && s.IsActive) };
        }
        if (q.includes("FROM dbo.Availabilities WHERE ProfileId = @ProfileId")) {
            return { recordset: state.availabilities.filter((a) => a.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.MenuCategories WHERE ProfileId = @ProfileId AND IsActive = 1")) {
            return { recordset: state.menuCategories.filter((c) => c.ProfileId === inputs.ProfileId && c.IsActive) };
        }
        if (q.includes("FROM dbo.MenuItems mi")) {
            return { recordset: state.menuItems.filter((i) => i.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.RestaurantSettings WHERE ProfileId = @ProfileId")) {
            return { recordset: state.restaurantSettings.filter((s) => s.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.RestaurantTables WHERE ProfileId = @ProfileId")) {
            return { recordset: state.restaurantTables.filter((t) => t.ProfileId === inputs.ProfileId) };
        }

        throw new Error(`Unhandled mock query: ${q}`);
    };

    return {
        request() {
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
        }
    };
};

const runHttpTests = async () => {
    const state = createState();
    const mockPool = createMockPool(state);
    dbConfig.getPool = async () => mockPool;

    const app = require("./src/app");
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const getJson = async (urlPath, { method = "GET", body } = {}) => {
        const res = await fetch(`${baseUrl}${urlPath}`, {
            method,
            headers: { "Content-Type": "application/json" },
            ...(body !== undefined ? { body: JSON.stringify(body) } : {})
        });
        return { status: res.status, json: await res.json() };
    };

    try {
        // 1. spa_salon with full module
        {
            const res = await getJson("/api/public/spa-a");
            assert.equal(res.status, 200);
            const d = res.json.data;
            assert.equal(d.businessType, "spa_salon");
            assert.deepEqual(d.enabledModules, ["service_booking"]);
            assert.equal(d.profile.businessType, "spa_salon");
            assert.equal(d.services.length, 1);
            assert.equal(d.services[0].name, "Facial");
            assert.equal(d.menu, null);
            assert.equal(d.reservationOptions, null);
            assert.equal(d.profile.accountId, undefined, "Must not leak AccountId");
            console.log("PASS [1]: spa_salon returns businessType, enabledModules, services, availabilities");
        }

        // 2 & 7 & 8. restaurant (same Owner A!) returns menu + reservationOptions, zero Spa services leaked
        {
            const res = await getJson("/api/public/rest-a");
            assert.equal(res.status, 200);
            const d = res.json.data;
            assert.equal(d.businessType, "restaurant");
            assert.deepEqual(d.enabledModules.sort(), ["menu_catalog", "table_reservation"]);
            assert.equal(d.services.length, 0);
            assert.equal(d.menu.categories.length, 1);
            assert.equal(d.menu.items[0].name, "Gỏi cuốn");
            assert.equal(d.menu.items[0].isFeatured, true);
            assert.equal(d.menu.items[0].imageUrl, `/api/public/assets/${ASSET_REST}`);
            assert.equal(d.reservationOptions.settings.approvalMode, "AUTO_APPROVE");
            assert.deepEqual(d.reservationOptions.areas, ["Sân vườn"]);
            console.log("PASS [2, 7, 8]: restaurant returns menu & reservationOptions, isolated from Spa A");
        }

        // 3 & 4 & 12. cafe with table_reservation disabled: returns menu, reservationOptions=null, rejects reservation API
        {
            const res = await getJson("/api/public/cafe-no-resv");
            assert.equal(res.status, 200);
            const d = res.json.data;
            assert.equal(d.businessType, "cafe");
            assert.deepEqual(d.enabledModules, ["menu_catalog"]);
            assert.equal(d.menu.items[0].name, "Bạc xỉu");
            assert.equal(d.reservationOptions, null);

            const resvOpt = await getJson("/api/public/cafe-no-resv/reservation-options");
            assert.equal(resvOpt.status, 404);

            const bookAttempt = await getJson("/api/public/rest-a/bookings", {
                method: "POST",
                body: { serviceId: SVC_SPA, bookingDate: "2026-12-30", startTime: "10:00", customerName: "A", customerPhone: "0901234567" }
            });
            assert.equal(bookAttempt.status, 403);
            assert.equal(bookAttempt.json.code, "MODULE_DISABLED");

            const slotsAttempt = await getJson(`/api/public/rest-a/slots?serviceId=${SVC_SPA}&date=2026-12-30`);
            assert.equal(slotsAttempt.status, 403);
            assert.equal(slotsAttempt.json.code, "MODULE_DISABLED");
            console.log("PASS [3, 4, 12]: Module-disabled public booking & reservation rejected (403 MODULE_DISABLED)");
        }

        // 5 & 6. Empty services / empty menu handled gracefully
        {
            const res = await getJson("/api/public/empty-spa");
            assert.equal(res.status, 200);
            assert.deepEqual(res.json.data.services, []);
            assert.deepEqual(res.json.data.availabilities, []);
            console.log("PASS [5, 6]: Empty services/availabilities return empty arrays cleanly");
        }

        // 10 & 11. Locked account & non-existent slug return 404
        {
            const locked = await getJson("/api/public/locked-shop");
            assert.equal(locked.status, 404);
            const missing = await getJson("/api/public/does-not-exist-999");
            assert.equal(missing.status, 404);
            console.log("PASS [10, 11]: Locked account and missing slug return 404");
        }
    } finally {
        server.close();
        dbConfig.getPool = realGetPool;
    }
};

const runLiveSqlTest = async () => {
    const pool = await realGetPool();
    const tx = pool.transaction();
    await tx.begin();

    const suffix = Date.now().toString(36);
    const accId = "aaaa6000-0000-4000-8000-000000000001";
    const profId = "11116000-0000-4000-8000-000000000001";
    const slug = `p21-g2-${suffix}`;

    let txQueue = Promise.resolve();
    const runSerialized = (fn) => {
        const next = txQueue.then(fn, fn);
        txQueue = next.catch(() => {});
        return next;
    };
    const makeTxRequest = () => {
        const req = tx.request();
        const origQuery = req.query.bind(req);
        req.query = (sqlText) => runSerialized(() => origQuery(sqlText));
        return req;
    };
    dbConfig.getPool = async () => ({ request: makeTxRequest });
    delete require.cache[require.resolve("./src/services/publicService")];
    const publicService = require("./src/services/publicService");

    try {
        await tx
            .request()
            .input("AccId", sql.UniqueIdentifier, accId)
            .input("Email", sql.VarChar(255), `p21g2-${suffix}@test.local`)
            .query(`
                INSERT INTO dbo.Accounts (Id, Email, FullName, Role, IsActive, SessionVersion)
                VALUES (@AccId, @Email, N'P21 Owner', 'owner', 1, 1);
            `);
        await tx
            .request()
            .input("ProfId", sql.UniqueIdentifier, profId)
            .input("AccId", sql.UniqueIdentifier, accId)
            .input("Slug", sql.VarChar(100), slug)
            .query(`
                INSERT INTO dbo.Profiles (Id, AccountId, Slug, ShopName, ThemeColor, IsPro)
                VALUES (@ProfId, @AccId, @Slug, N'Live Public Bio', 'pink', 0);
            `);

        const bio = await publicService.getPublicBioBySlug(slug);
        assert.equal(bio.businessType, "spa_salon");
        assert.deepEqual(bio.enabledModules, ["service_booking"]);
        assert.equal(bio.profile.shopName, "Live Public Bio");
        assert.equal(bio.menu, null);
        assert.equal(bio.reservationOptions, null);
        console.log("PASS [SQL Live]: getPublicBioBySlug returns businessType & enabledModules on BioBookingDB");
    } finally {
        await tx.rollback();
        dbConfig.getPool = realGetPool;
    }
};

(async () => {
    try {
        await runHttpTests();
        await runLiveSqlTest();
        console.log("\nALL PHASE 21.2 PUBLIC BIO API TESTS PASSED.");
        process.exit(0);
    } catch (error) {
        console.error("TEST FAILED:", error);
        process.exit(1);
    }
})();
