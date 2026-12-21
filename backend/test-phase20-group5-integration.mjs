import assert from "node:assert/strict";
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

const runLiveSqlFullIsolation = async () => {
    const pool = await realGetPool();
    const tx = pool.transaction();
    await tx.begin();

    const suffix = Date.now().toString(36);
    const ownerA = "aaaa5000-0000-4000-8000-000000000001";
    const ownerB = "bbbb5000-0000-4000-8000-000000000002";
    const storeA = "11115000-0000-4000-8000-000000000001";
    const storeB = "22225000-0000-4000-8000-000000000002";
    const storeOther = "33335000-0000-4000-8000-000000000003";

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

    dbConfig.getPool = async () => ({
        request: makeTxRequest,
        transaction: () => ({
            begin: async () => {},
            commit: async () => {},
            rollback: async () => {},
            request: makeTxRequest
        })
    });

    for (const mod of [
        "./src/services/serviceService",
        "./src/services/availabilityService",
        "./src/services/bookingService",
        "./src/services/dashboardService",
        "./src/services/websiteService"
    ]) {
        delete require.cache[require.resolve(mod)];
    }

    const serviceService = require("./src/services/serviceService");
    const availabilityService = require("./src/services/availabilityService");
    const bookingService = require("./src/services/bookingService");
    const dashboardService = require("./src/services/dashboardService");
    const websiteService = require("./src/services/websiteService");

    try {
        await tx
            .request()
            .input("AccA", sql.UniqueIdentifier, ownerA)
            .input("AccB", sql.UniqueIdentifier, ownerB)
            .input("EmailA", sql.VarChar(255), `p20g5a-${suffix}@test.local`)
            .input("EmailB", sql.VarChar(255), `p20g5b-${suffix}@test.local`)
            .query(`
                INSERT INTO dbo.Accounts (Id, Email, FullName, Role, IsActive, SessionVersion)
                VALUES
                    (@AccA, @EmailA, N'Owner A', 'owner', 1, 1),
                    (@AccB, @EmailB, N'Owner B', 'owner', 1, 1);
            `);

        await tx
            .request()
            .input("SA", sql.UniqueIdentifier, storeA)
            .input("SB", sql.UniqueIdentifier, storeB)
            .input("SO", sql.UniqueIdentifier, storeOther)
            .input("AccA", sql.UniqueIdentifier, ownerA)
            .input("AccB", sql.UniqueIdentifier, ownerB)
            .input("SlugA", sql.VarChar(100), `g5-a-${suffix}`)
            .input("SlugB", sql.VarChar(100), `g5-b-${suffix}`)
            .input("SlugO", sql.VarChar(100), `g5-o-${suffix}`)
            .query(`
                INSERT INTO dbo.Profiles (Id, AccountId, Slug, ShopName, ThemeColor, IsPro, CreatedAt)
                VALUES
                    (@SA, @AccA, @SlugA, N'Store A Spa', 'pink', 0, '2026-01-01T00:00:00'),
                    (@SB, @AccA, @SlugB, N'Store B Bistro', 'blue', 0, '2026-01-02T00:00:00'),
                    (@SO, @AccB, @SlugO, N'Other Owner Cafe', 'green', 0, '2026-01-01T00:00:00');
            `);

        // 1. Services CRUD isolation (GET, POST, PUT, DELETE)
        const svcA = await serviceService.createService(
            ownerA,
            "owner",
            { name: "Spa Massage A", price: 250000, durationMinutes: 60, isActive: true },
            storeA
        );
        const svcB = await serviceService.createService(
            ownerA,
            "owner",
            { name: "VIP Room B", price: 500000, durationMinutes: 90, isActive: true },
            storeB
        );

        await assert.rejects(
            () => serviceService.getServiceById(ownerA, "owner", svcA.id, storeB),
            (err) => err.statusCode === 404
        );
        await assert.rejects(
            () =>
                serviceService.updateService(
                    ownerA,
                    "owner",
                    svcA.id,
                    { name: "Tampered", price: 1, durationMinutes: 10, isActive: true },
                    storeB
                ),
            (err) => err.statusCode === 404
        );
        await assert.rejects(
            () => serviceService.deleteService(ownerA, "owner", svcA.id, storeB),
            (err) => err.statusCode === 404
        );
        await assert.rejects(
            () => serviceService.listServices(ownerA, "owner", {}, storeOther),
            (err) => err.statusCode === 404 && err.appCode === "PROFILE_NOT_FOUND"
        );
        console.log("PASS [SQL 1]: Services GET/POST/PUT/DELETE & cross-owner isolation");

        // 2. Availabilities isolation
        await availabilityService.upsertMyAvailabilities(
            ownerA,
            "owner",
            [{ dayOfWeek: 1, startTime: "09:00", endTime: "18:00", slotInterval: 60, isDayOff: false }],
            storeA
        );
        await availabilityService.upsertMyAvailabilities(
            ownerA,
            "owner",
            [{ dayOfWeek: 1, startTime: "11:00", endTime: "22:00", slotInterval: 30, isDayOff: false }],
            storeB
        );
        const availA = await availabilityService.getMyAvailabilities(ownerA, "owner", storeA);
        const availB = await availabilityService.getMyAvailabilities(ownerA, "owner", storeB);
        assert.equal(availA.find((d) => d.dayOfWeek === 1).startTime, "09:00");
        assert.equal(availB.find((d) => d.dayOfWeek === 1).startTime, "11:00");
        console.log("PASS [SQL 2]: Availabilities isolated between Store A and Store B");

        // 3. Bookings + Dashboard isolation
        const bookAId = "99995000-0000-4000-8000-000000000001";
        await tx
            .request()
            .input("Id", sql.UniqueIdentifier, bookAId)
            .input("ProfileId", sql.UniqueIdentifier, storeA)
            .input("ServiceId", sql.UniqueIdentifier, svcA.id)
            .query(`
                INSERT INTO dbo.Bookings (Id, ProfileId, ServiceId, CustomerName, CustomerPhone, BookingDate, StartTime, TotalPrice, DurationMinutes, Status)
                VALUES (@Id, @ProfileId, @ServiceId, N'Khach A', '0901111111', '2026-12-28', '10:00', 250000, 60, 'pending');
            `);

        const bookingsA = await bookingService.listOwnerBookings(ownerA, "owner", {}, storeA);
        const bookingsB = await bookingService.listOwnerBookings(ownerA, "owner", {}, storeB);
        assert.equal(bookingsA.length, 1);
        assert.equal(bookingsB.length, 0);

        await assert.rejects(
            () => bookingService.updateBookingStatus(ownerA, "owner", bookAId, "confirmed", storeB),
            (err) => err.statusCode === 404
        );

        const dashA = await dashboardService.getOverview(ownerA, "owner", storeA);
        const dashB = await dashboardService.getOverview(ownerA, "owner", storeB);
        assert.equal(dashA.statistics.totalBookings, 1);
        assert.equal(dashB.statistics.totalBookings, 0);
        assert.equal(dashA.statistics.activeServicesCount, 1);
        assert.equal(dashB.statistics.activeServicesCount, 1);
        assert.equal(svcB.name, "VIP Room B");
        console.log("PASS [SQL 3]: Bookings & Dashboard isolated between Store A and Store B");

        // 4. WebsiteSites, Pages, Draft, Publish isolation
        const siteA = await websiteService.createMySite(ownerA, "owner", { siteName: "Site A" }, storeA);
        const siteB = await websiteService.createMySite(ownerA, "owner", { siteName: "Site B" }, storeB);
        assert.notEqual(siteA.id, siteB.id);

        const pageA = await websiteService.createPage(
            ownerA,
            "owner",
            { name: "Home A", slug: "home-a", pageType: "bio" },
            storeA
        );
        const pageB = await websiteService.createPage(
            ownerA,
            "owner",
            { name: "Home B", slug: "home-b", pageType: "bio" },
            storeB
        );

        const pagesInA = await websiteService.listMyPages(ownerA, "owner", storeA);
        const pagesInB = await websiteService.listMyPages(ownerA, "owner", storeB);
        assert.equal(pagesInA.length, 1);
        assert.equal(pagesInA[0].id, pageA.id);
        assert.equal(pagesInB.length, 1);
        assert.equal(pagesInB[0].id, pageB.id);

        // Cross-store Page & Draft & Publish rejection
        await assert.rejects(
            () => websiteService.getPageById(ownerA, "owner", pageA.id, storeB),
            (err) => err.statusCode === 404
        );
        await assert.rejects(
            () =>
                websiteService.savePageDraft(
                    ownerA,
                    "owner",
                    pageA.id,
                    { expectedDraftVersion: 1, draftJson: { schemaVersion: 1, sections: [] } },
                    storeB
                ),
            (err) => err.statusCode === 404
        );
        await assert.rejects(
            () => websiteService.publishPage(ownerA, "owner", pageA.id, { expectedDraftVersion: 1 }, storeB),
            (err) => err.statusCode === 404
        );
        console.log("PASS [SQL 4]: WebsiteSites, Pages, Save Draft, and Publish isolated on BioBookingDB");
    } finally {
        await tx.rollback();
        dbConfig.getPool = realGetPool;
    }
};

(async () => {
    try {
        await runLiveSqlFullIsolation();
        console.log("\nALL PHASE 20 GROUP 20.5 LIVE SQL INTEGRATION TESTS PASSED.");
        process.exit(0);
    } catch (error) {
        console.error("TEST FAILED:", error);
        process.exit(1);
    }
})();
