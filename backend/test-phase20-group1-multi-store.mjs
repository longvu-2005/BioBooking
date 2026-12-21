import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
require(path.join(__dirname, "node_modules/dotenv")).config({
    path: path.join(__dirname, ".env")
});

const { sql, getPool } = require("./src/config/database");
const { resolveOwnerProfileContext } = require("./src/utils/profileContextResolver");
const { createOwnerProfileContextMiddleware } = require("./src/middlewares/profileContextMiddleware");
const { errorHandler } = require("./src/middlewares/errorHandler");

const OWNER_A = "11111111-1111-4111-8111-111111111111";
const OWNER_B = "22222222-2222-4222-8222-222222222222";
const OWNER_EMPTY = "33333333-3333-4333-8333-333333333333";
const ADMIN_ID = "44444444-4444-4444-8444-444444444444";

const PROF_A1 = "aaaa1111-1111-4111-8111-111111111111";
const PROF_A2 = "aaaa2222-2222-4222-8222-222222222222";
const PROF_B1 = "bbbb1111-1111-4111-8111-111111111111";
const NON_EXISTENT_PROF = "99999999-9999-4999-8999-999999999999";

const createMockPool = (profiles) => {
    let queryCount = 0;

    const pool = {
        getQueryCount: () => queryCount,
        request() {
            const inputs = {};
            return {
                input(name, _type, value) {
                    inputs[name] = value;
                    return this;
                },
                async query(sqlText) {
                    queryCount += 1;
                    const normalized = sqlText.replace(/\s+/g, " ").trim();

                    if (normalized.includes("WHERE Id = @ProfileId AND AccountId = @AccountId")) {
                        const match = profiles.find(
                            (p) =>
                                p.Id.toLowerCase() === String(inputs.ProfileId).toLowerCase() &&
                                p.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase()
                        );
                        return { recordset: match ? [match] : [] };
                    }

                    if (
                        normalized.includes("WHERE AccountId = @AccountId") &&
                        normalized.includes("ORDER BY CreatedAt ASC, Id ASC")
                    ) {
                        const matches = profiles
                            .filter(
                                (p) => p.AccountId.toLowerCase() === String(inputs.AccountId).toLowerCase()
                            )
                            .sort((a, b) => {
                                const timeDiff = new Date(a.CreatedAt).getTime() - new Date(b.CreatedAt).getTime();
                                if (timeDiff !== 0) return timeDiff;
                                return a.Id.localeCompare(b.Id);
                            });
                        return { recordset: matches.length > 0 ? [matches[0]] : [] };
                    }

                    throw new Error(`Unexpected SQL in mock pool: ${normalized}`);
                }
            };
        }
    };

    return pool;
};

const runUnitTests = async () => {
    const mockProfiles = [
        {
            Id: PROF_A2,
            AccountId: OWNER_A,
            Slug: "owner-a-second",
            ShopName: "Owner A Store 2",
            ThemeColor: "blue",
            IsPro: false,
            CreatedAt: new Date("2026-02-01T00:00:00.000Z")
        },
        {
            Id: PROF_A1,
            AccountId: OWNER_A,
            Slug: "owner-a-first",
            ShopName: "Owner A Store 1",
            ThemeColor: "pink",
            IsPro: true,
            CreatedAt: new Date("2026-01-01T00:00:00.000Z")
        },
        {
            Id: PROF_B1,
            AccountId: OWNER_B,
            Slug: "owner-b-only",
            ShopName: "Owner B Store 1",
            ThemeColor: "green",
            IsPro: false,
            CreatedAt: new Date("2026-01-15T00:00:00.000Z")
        }
    ];

    // 1. Owner with 1 Profile, no ProfileId -> returns that Profile
    {
        const pool = createMockPool(mockProfiles);
        const ctx = await resolveOwnerProfileContext(pool, OWNER_B, "owner", null);
        assert.equal(ctx.profileId, PROF_B1);
        assert.equal(ctx.accountId, OWNER_B);
        assert.equal(ctx.profile.slug, "owner-b-only");
        console.log("PASS [Unit 1]: Single-profile owner fallback without ProfileId");
    }

    // 2. Owner with multiple Profiles, no ProfileId -> deterministic earliest (CreatedAt ASC, Id ASC)
    {
        const pool = createMockPool(mockProfiles);
        const ctx = await resolveOwnerProfileContext(pool, OWNER_A, "owner", null);
        assert.equal(ctx.profileId, PROF_A1);
        assert.equal(ctx.profile.shopName, "Owner A Store 1");
        console.log("PASS [Unit 2]: Multi-profile owner deterministic fallback (CreatedAt ASC, Id ASC)");
    }

    // 3. Owner passes Profile A1 -> returns Profile A1
    {
        const pool = createMockPool(mockProfiles);
        const ctx = await resolveOwnerProfileContext(pool, OWNER_A, "owner", PROF_A1);
        assert.equal(ctx.profileId, PROF_A1);
        console.log("PASS [Unit 3]: Owner resolves explicit Profile A1");
    }

    // 4. Owner passes Profile A2 -> returns Profile A2
    {
        const pool = createMockPool(mockProfiles);
        const ctx = await resolveOwnerProfileContext(pool, OWNER_A, "owner", PROF_A2);
        assert.equal(ctx.profileId, PROF_A2);
        assert.equal(ctx.profile.shopName, "Owner A Store 2");
        console.log("PASS [Unit 4]: Owner resolves explicit Profile A2");
    }

    // 5. Owner A passes Owner B's ProfileId -> rejected 404 without leaking data
    {
        const pool = createMockPool(mockProfiles);
        await assert.rejects(
            () => resolveOwnerProfileContext(pool, OWNER_A, "owner", PROF_B1),
            (err) => err.statusCode === 404 && err.appCode === "PROFILE_NOT_FOUND"
        );
        console.log("PASS [Unit 5]: Cross-owner ProfileId rejected (404 PROFILE_NOT_FOUND)");
    }

    // 6. Non-existent ProfileId -> 404 PROFILE_NOT_FOUND
    {
        const pool = createMockPool(mockProfiles);
        await assert.rejects(
            () => resolveOwnerProfileContext(pool, OWNER_A, "owner", NON_EXISTENT_PROF),
            (err) => err.statusCode === 404 && err.appCode === "PROFILE_NOT_FOUND"
        );
        console.log("PASS [Unit 6]: Non-existent ProfileId rejected (404 PROFILE_NOT_FOUND)");
    }

    // 7. Invalid ProfileId format -> 400 INVALID_PROFILE_ID, no SQL executed
    {
        const pool = createMockPool(mockProfiles);
        await assert.rejects(
            () => resolveOwnerProfileContext(pool, OWNER_A, "owner", "invalid-uuid-123"),
            (err) => err.statusCode === 400 && err.appCode === "INVALID_PROFILE_ID"
        );
        assert.equal(pool.getQueryCount(), 0, "SQL must not run on invalid UUID format");
        console.log("PASS [Unit 7]: Invalid ProfileId format rejected with 400 and 0 SQL queries");
    }

    // 8. Owner with no Profile -> 404 by default, null with allowMissing: true
    {
        const pool = createMockPool(mockProfiles);
        await assert.rejects(
            () => resolveOwnerProfileContext(pool, OWNER_EMPTY, "owner", null),
            (err) => err.statusCode === 404 && err.appCode === "PROFILE_NOT_FOUND"
        );
        const optional = await resolveOwnerProfileContext(pool, OWNER_EMPTY, "owner", null, {
            allowMissing: true
        });
        assert.equal(optional, null);
        console.log("PASS [Unit 8]: Owner without Profile handled cleanly");
    }

    // 9. Missing/invalid authenticated AccountId -> 401, no SQL executed
    {
        const pool = createMockPool(mockProfiles);
        await assert.rejects(
            () => resolveOwnerProfileContext(pool, null, "owner", PROF_A1),
            (err) => err.statusCode === 401
        );
        assert.equal(pool.getQueryCount(), 0, "SQL must not run without authenticated accountId");
        console.log("PASS [Unit 9]: Missing authenticated AccountId rejected with 401");
    }

    // 10. Admin role does NOT gain Owner Profile access
    {
        const pool = createMockPool(mockProfiles);
        await assert.rejects(
            () => resolveOwnerProfileContext(pool, ADMIN_ID, "admin", PROF_A1),
            (err) => err.statusCode === 403 && err.appCode === "PROFILE_ACCESS_DENIED"
        );
        assert.equal(pool.getQueryCount(), 0, "Admin must be rejected before Profile lookup");
        console.log("PASS [Unit 10]: Admin role cannot bypass Owner profile authorization");
    }

    // 11. Middleware attaches req.profileId / req.profile from X-Profile-Id and formats errors via errorHandler
    {
        const pool = createMockPool(mockProfiles);
        const middleware = createOwnerProfileContextMiddleware({ poolProvider: async () => pool });

        const reqValid = {
            user: { id: OWNER_A, role: "owner" },
            headers: { "x-profile-id": PROF_A2 }
        };
        let nextErr = null;
        await middleware(reqValid, {}, (err) => {
            nextErr = err || null;
        });
        assert.equal(nextErr, null);
        assert.equal(reqValid.profileId, PROF_A2);
        assert.equal(reqValid.profile.slug, "owner-a-second");

        const reqInvalid = {
            user: { id: OWNER_A, role: "owner" },
            headers: { "x-profile-id": "bad-id" }
        };
        let capturedError = null;
        await middleware(reqInvalid, {}, (err) => {
            capturedError = err;
        });
        assert.equal(capturedError?.statusCode, 400);

        let statusOut = null;
        let jsonOut = null;
        const mockRes = {
            status(code) {
                statusOut = code;
                return this;
            },
            json(payload) {
                jsonOut = payload;
                return this;
            }
        };
        errorHandler(capturedError, reqInvalid, mockRes, () => {});
        assert.equal(statusOut, 400);
        assert.equal(jsonOut.code, "INVALID_PROFILE_ID");
        console.log("PASS [Unit 11]: Middleware + errorHandler contract verified");
    }
};

const runSqlIntegrationTests = async () => {
    const pool = await getPool();

    // 1. Verify post-migration schema metadata
    const uqAccountIdx = await pool.request().query(`
        SELECT i.name
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id AND i.index_id = ic.index_id AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 1
          AND i.is_primary_key = 0
        GROUP BY i.name
        HAVING COUNT(*) = 1 AND MAX(c.name) = N'AccountId'
    `);
    assert.equal(uqAccountIdx.recordset.length, 0, "UNIQUE on Profiles(AccountId) must be removed");

    const ixAccount = await pool.request().query(`
        SELECT name, is_unique
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.Profiles')
          AND name = N'IX_Profiles_AccountId'
    `);
    assert.equal(ixAccount.recordset.length, 1, "IX_Profiles_AccountId must exist");
    assert.equal(ixAccount.recordset[0].is_unique, false, "IX_Profiles_AccountId must be non-unique");

    const uqSlug = await pool.request().query(`
        SELECT i.name
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id AND i.index_id = ic.index_id AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.Profiles')
          AND i.is_unique = 1
        GROUP BY i.name
        HAVING COUNT(*) = 1 AND MAX(c.name) = N'Slug'
    `);
    assert.equal(uqSlug.recordset.length, 1, "UNIQUE on Profiles(Slug) must remain");

    const fkAccount = await pool.request().query(`
        SELECT fk.name
        FROM sys.foreign_keys fk
        WHERE fk.parent_object_id = OBJECT_ID(N'dbo.Profiles')
          AND fk.referenced_object_id = OBJECT_ID(N'dbo.Accounts')
    `);
    assert.equal(fkAccount.recordset.length, 1, "FK Profiles.AccountId -> Accounts.Id must remain");

    const uqSite = await pool.request().query(`
        SELECT i.name
        FROM sys.indexes i
        INNER JOIN sys.index_columns ic
            ON i.object_id = ic.object_id AND i.index_id = ic.index_id AND ic.is_included_column = 0
        INNER JOIN sys.columns c
            ON ic.object_id = c.object_id AND ic.column_id = c.column_id
        WHERE i.object_id = OBJECT_ID(N'dbo.WebsiteSites')
          AND i.is_unique = 1
        GROUP BY i.name
        HAVING COUNT(*) = 1 AND MAX(c.name) = N'ProfileId'
    `);
    assert.equal(uqSite.recordset.length, 1, "UQ_WebsiteSites_ProfileId must remain");
    console.log("PASS [SQL 1-6]: Schema constraints and indexes verified on BioBookingDB");

    // 2. Behavioral SQL test inside a rolled-back transaction (leaves BioBookingDB untouched)
    const tx = pool.transaction();
    await tx.begin();
    try {
        const suffix = Date.now().toString(36);
        const accA = "aaaa0000-0000-4000-8000-000000000001";
        const accB = "bbbb0000-0000-4000-8000-000000000002";
        const pA1 = "11110000-0000-4000-8000-000000000001";
        const pA2 = "22220000-0000-4000-8000-000000000002";
        const pB1 = "33330000-0000-4000-8000-000000000003";

        await tx
            .request()
            .input("AccA", sql.UniqueIdentifier, accA)
            .input("AccB", sql.UniqueIdentifier, accB)
            .input("EmailA", sql.VarChar(255), `phase20a-${suffix}@test.local`)
            .input("EmailB", sql.VarChar(255), `phase20b-${suffix}@test.local`)
            .query(`
                INSERT INTO dbo.Accounts (Id, Email, FullName, Role, IsActive, SessionVersion)
                VALUES
                    (@AccA, @EmailA, N'Owner A Test', 'owner', 1, 1),
                    (@AccB, @EmailB, N'Owner B Test', 'owner', 1, 1);
            `);

        // Insert 2 Profiles for the SAME Owner A + 1 Profile for Owner B
        await tx
            .request()
            .input("PA1", sql.UniqueIdentifier, pA1)
            .input("PA2", sql.UniqueIdentifier, pA2)
            .input("PB1", sql.UniqueIdentifier, pB1)
            .input("AccA", sql.UniqueIdentifier, accA)
            .input("AccB", sql.UniqueIdentifier, accB)
            .input("SlugA1", sql.VarChar(100), `p20-a1-${suffix}`)
            .input("SlugA2", sql.VarChar(100), `p20-a2-${suffix}`)
            .input("SlugB1", sql.VarChar(100), `p20-b1-${suffix}`)
            .query(`
                INSERT INTO dbo.Profiles (Id, AccountId, Slug, ShopName, ThemeColor, IsPro, CreatedAt)
                VALUES
                    (@PA1, @AccA, @SlugA1, N'Store A1', 'pink', 0, '2026-01-01T00:00:00'),
                    (@PA2, @AccA, @SlugA2, N'Store A2', 'blue', 0, '2026-01-02T00:00:00'),
                    (@PB1, @AccB, @SlugB1, N'Store B1', 'green', 0, '2026-01-01T00:00:00');
            `);

        // Verify resolver works against live SQL Server transaction
        const fallbackA = await resolveOwnerProfileContext(tx, accA, "owner", null);
        assert.equal(fallbackA.profileId.toLowerCase(), pA1.toLowerCase());

        const explicitA2 = await resolveOwnerProfileContext(tx, accA, "owner", pA2);
        assert.equal(explicitA2.profileId.toLowerCase(), pA2.toLowerCase());

        await assert.rejects(
            () => resolveOwnerProfileContext(tx, accA, "owner", pB1),
            (err) => err.statusCode === 404 && err.appCode === "PROFILE_NOT_FOUND"
        );

        // Verify Slug UNIQUE still rejects duplicates
        await assert.rejects(
            () =>
                tx
                    .request()
                    .input("AccB", sql.UniqueIdentifier, accB)
                    .input("DupSlug", sql.VarChar(100), `p20-a1-${suffix}`)
                    .query(`
                        INSERT INTO dbo.Profiles (Id, AccountId, Slug, ShopName, ThemeColor, IsPro)
                        VALUES (NEWID(), @AccB, @DupSlug, N'Dup Slug', 'pink', 0);
                    `),
            (err) => err.number === 2627 || err.number === 2601
        );

        // Verify FK AccountId still rejects invalid AccountId
        await assert.rejects(
            () =>
                tx
                    .request()
                    .input("FakeAcc", sql.UniqueIdentifier, "ffffffff-ffff-4fff-8fff-ffffffffffff")
                    .input("SlugFk", sql.VarChar(100), `p20-fk-${suffix}`)
                    .query(`
                        INSERT INTO dbo.Profiles (Id, AccountId, Slug, ShopName, ThemeColor, IsPro)
                        VALUES (NEWID(), @FakeAcc, @SlugFk, N'FK Fail', 'pink', 0);
                    `),
            (err) => err.number === 547
        );

        console.log("PASS [SQL 7-8]: Multi-store insert, resolver, Slug UQ, and AccountId FK verified in BioBookingDB");
    } finally {
        await tx.rollback();
    }
};

(async () => {
    try {
        await runUnitTests();
        await runSqlIntegrationTests();
        console.log("\nALL PHASE 20 GROUP 20.1 TESTS PASSED.");
        process.exit(0);
    } catch (error) {
        console.error("TEST FAILED:", error);
        process.exit(1);
    }
})();
