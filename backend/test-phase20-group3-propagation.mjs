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

process.env.JWT_SECRET = process.env.JWT_SECRET || "phase20_group3_test_secret_123456";
const jwt = require(path.join(__dirname, "node_modules/jsonwebtoken"));
const dbConfig = require("./src/config/database");
const { sql, getPool: realGetPool } = dbConfig;

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";

const PROF_A1 = "aaaa1111-1111-4111-8111-111111111111"; // spa_salon
const PROF_A2 = "aaaa2222-2222-4222-8222-222222222222"; // restaurant
const PROF_B1 = "bbbb1111-1111-4111-8111-111111111111"; // cafe

const SITE_A1 = "51111111-1111-4111-8111-111111111111";
const SITE_A2 = "52222222-2222-4222-8222-222222222222";
const SITE_B1 = "53333333-3333-4333-8333-333333333333";

const PAGE_A1 = "61111111-1111-4111-8111-111111111111";
const PAGE_A2 = "62222222-2222-4222-8222-222222222222";
const PAGE_B1 = "63333333-3333-4333-8333-333333333333";

const ASSET_A1 = "71111111-1111-4111-8111-111111111111";
const ASSET_A2 = "72222222-2222-4222-8222-222222222222";
const ASSET_B1 = "73333333-3333-4333-8333-333333333333";

const SVC_A1 = "81111111-1111-4111-8111-111111111111";
const BOOK_A1 = "91111111-1111-4111-8111-111111111111";
const CAT_A2 = "c2222222-2222-4222-8222-222222222222";
const CAT_B1 = "c3333333-3333-4333-8333-333333333333";
const TBL_A2 = "d2222222-2222-4222-8222-222222222222";
const TBL_B1 = "d3333333-3333-4333-8333-333333333333";
const RESV_A2 = "e2222222-2222-4222-8222-222222222222";

const createState = () => ({
    accounts: new Map([
        [OWNER_A, { Id: OWNER_A, Email: "a@longbio.test", FullName: "Owner A", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [OWNER_B, { Id: OWNER_B, Email: "b@longbio.test", FullName: "Owner B", Role: "owner", IsActive: true, SessionVersion: 1 }],
        [ADMIN_ID, { Id: ADMIN_ID, Email: "admin@longbio.test", FullName: "Admin", Role: "admin", IsActive: true, SessionVersion: 1 }]
    ]),
    profiles: [
        {
            Id: PROF_A1,
            AccountId: OWNER_A,
            Slug: "a1-spa",
            ShopName: "A1 Spa",
            Bio: "Spa A1",
            ThemeColor: "pink",
            IsPro: false,
            BusinessType: "spa_salon",
            CreatedAt: new Date("2026-01-01T00:00:00.000Z")
        },
        {
            Id: PROF_A2,
            AccountId: OWNER_A,
            Slug: "a2-restaurant",
            ShopName: "A2 Restaurant",
            Bio: "Restaurant A2",
            ThemeColor: "blue",
            IsPro: false,
            BusinessType: "restaurant",
            CreatedAt: new Date("2026-01-02T00:00:00.000Z")
        },
        {
            Id: PROF_B1,
            AccountId: OWNER_B,
            Slug: "b1-cafe",
            ShopName: "B1 Cafe",
            Bio: "Cafe B1",
            ThemeColor: "green",
            IsPro: false,
            BusinessType: "cafe",
            CreatedAt: new Date("2026-01-01T00:00:00.000Z")
        }
    ],
    profileModules: [
        { ProfileId: PROF_A1, ModuleKey: "service_booking", IsEnabled: true },
        { ProfileId: PROF_A2, ModuleKey: "menu_catalog", IsEnabled: true },
        { ProfileId: PROF_A2, ModuleKey: "table_reservation", IsEnabled: true },
        { ProfileId: PROF_B1, ModuleKey: "menu_catalog", IsEnabled: true },
        { ProfileId: PROF_B1, ModuleKey: "table_reservation", IsEnabled: true }
    ],
    services: [
        {
            Id: SVC_A1,
            ProfileId: PROF_A1,
            Name: "A1 Facial",
            Description: null,
            Price: 300000,
            DurationMinutes: 60,
            ImageUrl: null,
            IsActive: true,
            CreatedAt: new Date()
        }
    ],
    bookings: [
        {
            Id: BOOK_A1,
            ProfileId: PROF_A1,
            ServiceId: SVC_A1,
            ServiceName: "A1 Facial",
            CustomerName: "Khach A1",
            CustomerPhone: "0901111111",
            CustomerNote: null,
            BookingDate: "2026-12-25",
            StartTime: "10:00",
            TotalPrice: 300000,
            DurationMinutes: 60,
            Status: "pending",
            CreatedAt: new Date()
        }
    ],
    menuCategories: [
        { Id: CAT_A2, ProfileId: PROF_A2, Name: "Mon Chinh A2", Description: null, SortOrder: 1, IsActive: true, ItemCount: 0, CreatedAt: new Date(), UpdatedAt: new Date() },
        { Id: CAT_B1, ProfileId: PROF_B1, Name: "Ca Phe B1", Description: null, SortOrder: 1, IsActive: true, ItemCount: 0, CreatedAt: new Date(), UpdatedAt: new Date() }
    ],
    restaurantSettings: [
        { ProfileId: PROF_A2, ApprovalMode: "AUTO_APPROVE", DefaultDiningMinutes: 120, AllowTableCombine: true, MaxPartySize: 16, CreatedAt: new Date(), UpdatedAt: new Date() },
        { ProfileId: PROF_B1, ApprovalMode: "MANUAL_APPROVAL", DefaultDiningMinutes: 60, AllowTableCombine: false, MaxPartySize: 8, CreatedAt: new Date(), UpdatedAt: new Date() }
    ],
    restaurantTables: [
        { Id: TBL_A2, ProfileId: PROF_A2, TableCode: "A2-T1", TableName: "Ban A2", AreaName: "Tang 1", Capacity: 4, AllowCombine: false, Status: "active", SortOrder: 1, CreatedAt: new Date(), UpdatedAt: new Date() },
        { Id: TBL_B1, ProfileId: PROF_B1, TableCode: "B1-T1", TableName: "Ban B1", AreaName: "San Vuon", Capacity: 2, AllowCombine: false, Status: "active", SortOrder: 1, CreatedAt: new Date(), UpdatedAt: new Date() }
    ],
    tableReservations: [
        {
            Id: RESV_A2,
            ProfileId: PROF_A2,
            CustomerName: "Khach Ban A2",
            CustomerPhone: "0902222222",
            CustomerEmail: null,
            ReservationDate: "2026-12-26",
            StartTime: "18:00",
            EndTime: "20:00",
            DurationMinutes: 120,
            PartySize: 4,
            AreaPreference: null,
            CustomerNote: null,
            Status: "pending",
            OwnerNote: null,
            CreatedAt: new Date(),
            UpdatedAt: new Date(),
            ConfirmedAt: null,
            CancelledAt: null
        }
    ],
    sites: [
        { Id: SITE_A1, ProfileId: PROF_A1, SiteName: "Site A1", GlobalThemeJson: "{}", Status: "published", CreatedAt: new Date(), UpdatedAt: new Date() },
        { Id: SITE_A2, ProfileId: PROF_A2, SiteName: "Site A2", GlobalThemeJson: "{}", Status: "draft", CreatedAt: new Date(), UpdatedAt: new Date() },
        { Id: SITE_B1, ProfileId: PROF_B1, SiteName: "Site B1", GlobalThemeJson: "{}", Status: "published", CreatedAt: new Date(), UpdatedAt: new Date() }
    ],
    pages: [
        {
            Id: PAGE_A1, SiteId: SITE_A1, PageType: "bio", Name: "Page A1", Slug: "home-a1",
            DraftJson: JSON.stringify({ schemaVersion: 1, sections: [] }), DraftVersion: 1,
            PublishedJson: JSON.stringify({ schemaVersion: 1, sections: [{ id: "sec1", type: "section", props: {}, styles: {}, children: [] }] }),
            PublishedVersion: 1, IsPublished: true, PublishedAt: new Date(), CreatedAt: new Date(), UpdatedAt: new Date()
        },
        {
            Id: PAGE_A2, SiteId: SITE_A2, PageType: "bio", Name: "Page A2", Slug: "home-a2",
            DraftJson: JSON.stringify({ schemaVersion: 1, sections: [] }), DraftVersion: 1,
            PublishedJson: null, PublishedVersion: 0, IsPublished: false, PublishedAt: null, CreatedAt: new Date(), UpdatedAt: new Date()
        },
        {
            Id: PAGE_B1, SiteId: SITE_B1, PageType: "bio", Name: "Page B1", Slug: "home-b1",
            DraftJson: JSON.stringify({ schemaVersion: 1, sections: [] }), DraftVersion: 1,
            PublishedJson: JSON.stringify({ schemaVersion: 1, sections: [] }), PublishedVersion: 1, IsPublished: true, PublishedAt: new Date(), CreatedAt: new Date(), UpdatedAt: new Date()
        }
    ],
    assets: [
        { Id: ASSET_A1, SiteId: SITE_A1, FileName: "a1.png", MimeType: "image/png", FileSize: 1200, Width: 100, Height: 100, StorageProvider: "local", StorageKey: "a1.png", IsDeleted: false, CreatedAt: new Date() },
        { Id: ASSET_A2, SiteId: SITE_A2, FileName: "a2.png", MimeType: "image/png", FileSize: 1300, Width: 100, Height: 100, StorageProvider: "local", StorageKey: "a2.png", IsDeleted: false, CreatedAt: new Date() },
        { Id: ASSET_B1, SiteId: SITE_B1, FileName: "b1.png", MimeType: "image/png", FileSize: 1400, Width: 100, Height: 100, StorageProvider: "local", StorageKey: "b1.png", IsDeleted: false, CreatedAt: new Date() }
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

        if (q.includes("OBJECT_ID(N'dbo.TableReservations', N'U')")) {
            return { recordset: [{ HasTableReservations: 1 }] };
        }

        if (q.includes("FROM dbo.ProfileModules WHERE ProfileId = @ProfileId")) {
            return {
                recordset: state.profileModules.filter(
                    (m) => m.ProfileId.toLowerCase() === String(inputs.ProfileId).toLowerCase()
                )
            };
        }

        if (q.includes("FROM dbo.Profiles p INNER JOIN dbo.Accounts a ON p.AccountId = a.Id WHERE LOWER(p.Slug) = @Slug")) {
            const p = state.profiles.find((x) => x.Slug.toLowerCase() === String(inputs.Slug).toLowerCase());
            if (!p) return { recordset: [] };
            const acc = state.accounts.get(p.AccountId);
            return { recordset: [{ ...p, IsActive: acc?.IsActive ?? true }] };
        }

        if (q.includes("FROM dbo.Profiles WHERE Id = @ProfileId AND AccountId = @AccountId")) {
            const p = state.profiles.find(
                (x) =>
                    x.Id.toLowerCase() === String(inputs.ProfileId).toLowerCase() &&
                    x.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase()
            );
            return { recordset: p ? [p] : [] };
        }

        if (q.includes("FROM dbo.Profiles WHERE AccountId = @AccountId")) {
            const matches = state.profiles
                .filter((x) => x.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase())
                .sort((a, b) => new Date(a.CreatedAt) - new Date(b.CreatedAt) || a.Id.localeCompare(b.Id));
            return { recordset: matches.length ? [matches[0]] : [] };
        }

        // Dashboard stats
        if (q.includes("AS totalBookings") && q.includes("FROM dbo.Bookings WHERE ProfileId = @ProfileId")) {
            const rows = state.bookings.filter((b) => b.ProfileId === inputs.ProfileId);
            return {
                recordset: [{
                    totalBookings: rows.length,
                    pendingBookings: rows.filter((b) => b.Status === "pending").length,
                    confirmedBookings: rows.filter((b) => b.Status === "confirmed").length,
                    completedRevenue: 0
                }]
            };
        }
        if (q.includes("AS totalServices") && q.includes("FROM dbo.Services WHERE ProfileId = @ProfileId")) {
            const rows = state.services.filter((s) => s.ProfileId === inputs.ProfileId);
            return { recordset: [{ totalServices: rows.length, activeServices: rows.filter((s) => s.IsActive).length }] };
        }
        if (q.includes("FROM dbo.Bookings b") && q.includes("WHERE b.ProfileId = @ProfileId")) {
            return { recordset: state.bookings.filter((b) => b.ProfileId === inputs.ProfileId) };
        }

        // Services
        if (q.includes("FROM dbo.Services WHERE ProfileId = @ProfileId")) {
            return { recordset: state.services.filter((s) => s.ProfileId === inputs.ProfileId) };
        }

        // Notifications
        if (q.includes("FROM dbo.Bookings b") && q.includes("s.Name AS ServiceName") && q.includes("b.ProfileId = @ProfileId")) {
            return { recordset: state.bookings.filter((b) => b.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.TableReservations") && q.includes("WHERE ProfileId = @ProfileId")) {
            return { recordset: state.tableReservations.filter((r) => r.ProfileId === inputs.ProfileId) };
        }

        // Menu Categories
        if (q.includes("FROM dbo.MenuCategories c") && q.includes("WHERE c.ProfileId = @ProfileId")) {
            return { recordset: state.menuCategories.filter((c) => c.ProfileId === inputs.ProfileId) };
        }

        // Restaurant Settings & Tables
        if (q.includes("FROM dbo.RestaurantSettings WHERE ProfileId = @ProfileId")) {
            return { recordset: state.restaurantSettings.filter((s) => s.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.RestaurantTables WHERE ProfileId = @ProfileId")) {
            return { recordset: state.restaurantTables.filter((t) => t.ProfileId === inputs.ProfileId) };
        }

        // Website Sites, Pages, Assets
        if (q.includes("FROM dbo.WebsiteSites WHERE ProfileId = @ProfileId")) {
            return { recordset: state.sites.filter((s) => s.ProfileId === inputs.ProfileId) };
        }
        if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE Id = @Id AND SiteId = @SiteId")) {
            return { recordset: state.pages.filter((p) => p.Id === inputs.Id && p.SiteId === inputs.SiteId) };
        }
        if (q.includes("FROM dbo.WebsitePages") && q.includes("WHERE SiteId = @SiteId")) {
            return { recordset: state.pages.filter((p) => p.SiteId === inputs.SiteId) };
        }
        if (q.includes("COUNT(*) AS TotalCount FROM dbo.WebsiteAssets")) {
            const rows = state.assets.filter((a) => a.SiteId === inputs.SiteId && !a.IsDeleted);
            return { recordset: [{ TotalCount: rows.length }] };
        }
        if (q.includes("FROM dbo.WebsiteAssets") && q.includes("WHERE Id = @Id AND SiteId = @SiteId")) {
            return { recordset: state.assets.filter((a) => a.Id === inputs.Id && a.SiteId === inputs.SiteId && !a.IsDeleted) };
        }
        if (q.includes("FROM dbo.WebsiteAssets") && q.includes("WHERE SiteId = @SiteId")) {
            return { recordset: state.assets.filter((a) => a.SiteId === inputs.SiteId && !a.IsDeleted) };
        }

        // Admin queries
        if (q.includes("AS totalOwners")) {
            return { recordset: [{ totalOwners: 2, activeOwners: 2, lockedOwners: 0 }] };
        }
        if (q.includes("AS totalShops")) {
            return { recordset: [{ totalShops: state.profiles.length }] };
        }
        if (q.includes("AS totalBookings") && !q.includes("WHERE ProfileId = @ProfileId")) {
            return { recordset: [{ totalBookings: state.bookings.length, pendingBookings: 1, confirmedBookings: 0, completedBookings: 0, cancelledBookings: 0 }] };
        }
        if (q.includes("AS totalRevenue")) {
            return { recordset: [{ completedBookings: 0, totalRevenue: 0 }] };
        }
        if (q.includes("SELECT TOP 14 BookingDate")) {
            return { recordset: [] };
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

const runPropagationTests = async () => {
    const state = createState();
    const mockPool = createMockPool(state);
    dbConfig.getPool = async () => mockPool;

    const app = require("./src/app");
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const api = async (urlPath, { method = "GET", token, profileId, body } = {}) => {
        const headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;
        if (profileId !== undefined) headers["X-Profile-Id"] = profileId;
        const res = await fetch(`${baseUrl}${urlPath}`, {
            method,
            headers,
            ...(body !== undefined ? { body: JSON.stringify(body) } : {})
        });
        const json = await res.json();
        return { status: res.status, json };
    };

    const tokenA = signToken(OWNER_A, "owner");
    const tokenB = signToken(OWNER_B, "owner");
    const tokenAdmin = signToken(ADMIN_ID, "admin");

    try {
        // 1 & 5. Owner A selects A1 -> gets A1 data (Services, Bookings, Dashboard, Notifications, Website)
        {
            const svcA1 = await api("/api/services", { token: tokenA, profileId: PROF_A1 });
            assert.equal(svcA1.status, 200);
            assert.equal(svcA1.json.data.services.length, 1);
            assert.equal(svcA1.json.data.services[0].name, "A1 Facial");

            const bookA1 = await api("/api/bookings", { token: tokenA, profileId: PROF_A1 });
            assert.equal(bookA1.status, 200);
            assert.equal(bookA1.json.data.bookings.length, 1);
            assert.equal(bookA1.json.data.bookings[0].customerName, "Khach A1");

            // Booking of A1 MUST NOT appear in A2
            const bookA2 = await api("/api/bookings", { token: tokenA, profileId: PROF_A2 });
            assert.equal(bookA2.status, 200);
            assert.equal(bookA2.json.data.bookings.length, 0);
            console.log("PASS [1, 5]: Owner A A1 vs A2 Booking & Service isolation verified");
        }

        // 2 & 6. Owner A selects A2 -> Menu of A2 only; A1 (spa_salon) cannot access menu
        {
            const menuA2 = await api("/api/menu/categories", { token: tokenA, profileId: PROF_A2 });
            assert.equal(menuA2.status, 200);
            assert.equal(menuA2.json.data.categories.length, 1);
            assert.equal(menuA2.json.data.categories[0].name, "Mon Chinh A2");

            const menuA1 = await api("/api/menu/categories", { token: tokenA, profileId: PROF_A1 });
            assert.equal(menuA1.status, 403);
            assert.equal(menuA1.json.code, "MODULE_DISABLED");

            const menuB1 = await api("/api/menu/categories", { token: tokenB, profileId: PROF_B1 });
            assert.equal(menuB1.status, 200);
            assert.equal(menuB1.json.data.categories[0].name, "Ca Phe B1");
            console.log("PASS [2, 6]: Menu isolation across A1, A2, and B1 verified");
        }

        // 3 & 4 & 17. Cross-owner isolation (Owner A -> B1 rejected; Owner B -> A1/A2 rejected)
        {
            const aToB = await api("/api/menu/categories", { token: tokenA, profileId: PROF_B1 });
            assert.equal(aToB.status, 404);
            assert.equal(aToB.json.code, "PROFILE_NOT_FOUND");

            const bToA1 = await api("/api/services", { token: tokenB, profileId: PROF_A1 });
            assert.equal(bToA1.status, 404);

            const bToA2 = await api("/api/restaurant/tables", { token: tokenB, profileId: PROF_A2 });
            assert.equal(bToA2.status, 404);
            console.log("PASS [3, 4, 17]: Cross-owner X-Profile-Id rejected (404 PROFILE_NOT_FOUND)");
        }

        // 7. RestaurantSettings & RestaurantTables separated between A2 and B1
        {
            const setA2 = await api("/api/restaurant/settings", { token: tokenA, profileId: PROF_A2 });
            const setB1 = await api("/api/restaurant/settings", { token: tokenB, profileId: PROF_B1 });
            assert.equal(setA2.status, 200);
            assert.equal(setB1.status, 200);
            assert.equal(setA2.json.data.settings.approvalMode, "AUTO_APPROVE");
            assert.equal(setB1.json.data.settings.approvalMode, "MANUAL_APPROVAL");

            const tblA2 = await api("/api/restaurant/tables", { token: tokenA, profileId: PROF_A2 });
            const tblB1 = await api("/api/restaurant/tables", { token: tokenB, profileId: PROF_B1 });
            assert.equal(tblA2.json.data.tables[0].tableCode, "A2-T1");
            assert.equal(tblB1.json.data.tables[0].tableCode, "B1-T1");
            console.log("PASS [7]: RestaurantSettings & RestaurantTables isolated per Profile");
        }

        // 8. Dashboard & Notifications separated per Profile
        {
            const dashA1 = await api("/api/dashboard/overview", { token: tokenA, profileId: PROF_A1 });
            const dashA2 = await api("/api/dashboard/overview", { token: tokenA, profileId: PROF_A2 });
            assert.equal(dashA1.json.data.statistics.totalBookings, 1);
            assert.equal(dashA2.json.data.statistics.totalBookings, 0);

            const notifA1 = await api("/api/notifications", { token: tokenA, profileId: PROF_A1 });
            const notifA2 = await api("/api/notifications", { token: tokenA, profileId: PROF_A2 });
            assert.equal(notifA1.json.data.notifications.length, 1);
            assert.equal(notifA1.json.data.notifications[0].id.includes(BOOK_A1) || notifA1.json.data.notifications[0].title.includes("Khach A1"), true);
            assert.equal(notifA2.json.data.notifications.length, 1);
            assert.equal(notifA2.json.data.notifications[0].title.includes("Khach Ban A2"), true);
            console.log("PASS [8]: Dashboard & Notifications isolated per Profile");
        }

        // 9 & 10. WebsiteSites, WebsitePages, WebsiteAssets isolated per Profile
        {
            const siteA1 = await api("/api/website/sites/me", { token: tokenA, profileId: PROF_A1 });
            const siteA2 = await api("/api/website/sites/me", { token: tokenA, profileId: PROF_A2 });
            assert.equal(siteA1.json.data.site.id, SITE_A1);
            assert.equal(siteA2.json.data.site.id, SITE_A2);

            const pagesA2 = await api("/api/website/pages", { token: tokenA, profileId: PROF_A2 });
            assert.equal(pagesA2.json.data.pages.length, 1);
            assert.equal(pagesA2.json.data.pages[0].id, PAGE_A2);

            // A2 cannot read A1's page or B1's page
            const crossPageA1 = await api(`/api/website/pages/${PAGE_A1}`, { token: tokenA, profileId: PROF_A2 });
            assert.equal(crossPageA1.status, 404);

            // A2 cannot read A1's or B1's asset
            const assetA2 = await api("/api/website/assets", { token: tokenA, profileId: PROF_A2 });
            assert.equal(assetA2.json.data.assets.length, 1);
            assert.equal(assetA2.json.data.assets[0].id, ASSET_A2);

            const crossAsset = await api(`/api/website/assets/${ASSET_B1}`, { token: tokenA, profileId: PROF_A2 });
            assert.equal(crossAsset.status, 404);
            console.log("PASS [9, 10]: WebsiteSites, WebsitePages, WebsiteAssets isolated per Profile");
        }

        // 11. AI cannot operate on another Profile's pageId/siteId
        {
            const aiCross = await api("/api/website/ai/chat", {
                method: "POST",
                token: tokenA,
                profileId: PROF_A2,
                body: { pageId: PAGE_A1, message: "Đổi màu nền sang xanh" }
            });
            assert.equal(aiCross.status, 404);
            console.log("PASS [11]: AI Assistant rejects cross-profile pageId (404)");
        }

        // 12, 13, 14. Public APIs, Auth APIs, Admin APIs unaffected by X-Profile-Id
        {
            const pub = await api("/api/public/a1-spa/website", { profileId: PROF_B1 });
            assert.equal(pub.status, 200);
            assert.equal(pub.json.data.profile.slug, "a1-spa");

            const authMe = await api("/api/auth/me", { token: tokenA, profileId: PROF_B1 });
            assert.equal(authMe.status, 200);
            assert.equal(authMe.json.data.user.id, OWNER_A);

            const adminOv = await api("/api/admin/overview", { token: tokenAdmin, profileId: PROF_A1 });
            assert.equal(adminOv.status, 200);
            assert.equal(adminOv.json.data.summary.totalShops, 3);
            console.log("PASS [12, 13, 14]: Public, Auth, and Admin APIs unaffected by X-Profile-Id");
        }

        // 15 & 16. Missing X-Profile-Id falls back to A1; invalid X-Profile-Id rejected 400
        {
            const fallback = await api("/api/services", { token: tokenA });
            assert.equal(fallback.status, 200);
            assert.equal(fallback.json.data.services[0].name, "A1 Facial");

            const badHeader = await api("/api/services", { token: tokenA, profileId: "not-a-uuid" });
            assert.equal(badHeader.status, 400);
            assert.equal(badHeader.json.code, "INVALID_PROFILE_ID");
            console.log("PASS [15, 16]: Fallback without X-Profile-Id & 400 rejection for invalid X-Profile-Id");
        }
    } finally {
        server.close();
        dbConfig.getPool = realGetPool;
    }
};

const runLiveSqlIsolationTest = async () => {
    const pool = await realGetPool();
    const tx = pool.transaction();
    await tx.begin();

    const suffix = Date.now().toString(36);
    const accA = "aaaa2000-0000-4000-8000-000000000001";
    const pA1 = "11112000-0000-4000-8000-000000000001";
    const pA2 = "22222000-0000-4000-8000-000000000002";

    dbConfig.getPool = async () => ({
        request: () => tx.request(),
        transaction: () => ({
            begin: async () => {},
            commit: async () => {},
            rollback: async () => {},
            request: () => tx.request()
        })
    });

    delete require.cache[require.resolve("./src/services/serviceService")];
    delete require.cache[require.resolve("./src/services/websiteService")];
    const serviceService = require("./src/services/serviceService");
    const websiteService = require("./src/services/websiteService");

    try {
        await tx
            .request()
            .input("AccA", sql.UniqueIdentifier, accA)
            .input("EmailA", sql.VarChar(255), `p20g3-${suffix}@test.local`)
            .query(`
                INSERT INTO dbo.Accounts (Id, Email, FullName, Role, IsActive, SessionVersion)
                VALUES (@AccA, @EmailA, N'SQL Multi-Store Owner', 'owner', 1, 1);
            `);

        await tx
            .request()
            .input("PA1", sql.UniqueIdentifier, pA1)
            .input("PA2", sql.UniqueIdentifier, pA2)
            .input("AccA", sql.UniqueIdentifier, accA)
            .input("S1", sql.VarChar(100), `g3-s1-${suffix}`)
            .input("S2", sql.VarChar(100), `g3-s2-${suffix}`)
            .query(`
                INSERT INTO dbo.Profiles (Id, AccountId, Slug, ShopName, ThemeColor, IsPro, CreatedAt)
                VALUES
                    (@PA1, @AccA, @S1, N'SQL Store 1', 'pink', 0, '2026-01-01T00:00:00'),
                    (@PA2, @AccA, @S2, N'SQL Store 2', 'blue', 0, '2026-01-02T00:00:00');
            `);

        await serviceService.createService(
            accA,
            "owner",
            { name: "Service Store 1", price: 100000, durationMinutes: 30, isActive: true },
            pA1
        );
        await serviceService.createService(
            accA,
            "owner",
            { name: "Service Store 2", price: 200000, durationMinutes: 45, isActive: true },
            pA2
        );

        const list1 = await serviceService.listServices(accA, "owner", {}, pA1);
        const list2 = await serviceService.listServices(accA, "owner", {}, pA2);
        assert.equal(list1.length, 1);
        assert.equal(list1[0].name, "Service Store 1");
        assert.equal(list2.length, 1);
        assert.equal(list2[0].name, "Service Store 2");

        const site1 = await websiteService.createMySite(accA, "owner", { siteName: "Site 1" }, pA1);
        const site2 = await websiteService.createMySite(accA, "owner", { siteName: "Site 2" }, pA2);
        assert.notEqual(site1.id, site2.id);
        assert.equal(site1.profileId.toLowerCase(), pA1.toLowerCase());
        assert.equal(site2.profileId.toLowerCase(), pA2.toLowerCase());

        console.log("PASS [SQL Live]: Multi-store Services & WebsiteSites isolated on BioBookingDB");
    } finally {
        await tx.rollback();
        dbConfig.getPool = realGetPool;
    }
};

(async () => {
    try {
        await runPropagationTests();
        await runLiveSqlIsolationTest();
        console.log("\nALL PHASE 20 GROUP 20.3 TESTS PASSED.");
        process.exit(0);
    } catch (error) {
        console.error("TEST FAILED:", error);
        process.exit(1);
    }
})();
