import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { sql, getPool } = require("./src/config/database.js");
const {
    getBusinessCatalogMetadata,
    resolveEffectiveModules,
    validateBusinessTypeAndModules
} = require("./src/config/businessModules.js");
const {
    checkSlugAvailability,
    createProfile,
    getProfileById,
    updateProfileById
} = require("./src/services/profileService.js");
const { getPublicBioBySlug } = require("./src/services/publicService.js");

const pool = await getPool();
const suffix = crypto.randomBytes(4).toString("hex");
const ownerAEmail = `qa_p23_a_${suffix}@test.local`;
const ownerBEmail = `qa_p23_b_${suffix}@test.local`;
const createdAccountIds = [];
const createdProfileIds = [];

let passed = 0;
const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
};

try {
    for (const email of [ownerAEmail, ownerBEmail]) {
        const id = crypto.randomUUID();
        await pool
            .request()
            .input("Id", sql.UniqueIdentifier, id)
            .input("Email", sql.NVarChar(255), email)
            .input("PasswordHash", sql.NVarChar(255), "TestHashNotUsed")
            .input("FullName", sql.NVarChar(150), "QA Phase 23 Owner")
            .input("Role", sql.VarChar(20), "owner")
            .query(`
                INSERT INTO dbo.Accounts (Id, Email, PasswordHash, FullName, Role, IsActive)
                VALUES (@Id, @Email, @PasswordHash, @FullName, @Role, 1)
            `);
        createdAccountIds.push(id);
    }

    const [ownerAId, ownerBId] = createdAccountIds;

    await test("BusinessType & default modules contract", () => {
        const catalog = getBusinessCatalogMetadata();
        const typeKeys = catalog.businessTypes.map((item) => item.key);
        assert.deepEqual(typeKeys, [
            "spa_salon",
            "restaurant",
            "cafe",
            "personal_brand"
        ]);
        assert.deepEqual(resolveEffectiveModules("spa_salon"), ["service_booking"]);
        assert.deepEqual(resolveEffectiveModules("restaurant"), [
            "menu_catalog",
            "table_reservation"
        ]);
        assert.deepEqual(
            resolveEffectiveModules("personal_brand", [
                { ModuleKey: "service_booking", IsEnabled: false }
            ]),
            []
        );
        const check = validateBusinessTypeAndModules("personal_brand", []);
        assert.equal(check.businessType, "personal_brand");
        assert.deepEqual(check.enabledModules, []);
    });

    const slugA = `qa-bio-${suffix}`;
    let profileAId = null;

    await test("Group 3: Create draft Bio profile via createProfile", async () => {
        const profile = await createProfile(ownerAId, "owner", {
            shopName: "QA First Bio Studio",
            slug: slugA,
            businessType: "personal_brand",
            enabledModules: [],
            bio: "Giới thiệu ngắn",
            address: "123 Nguyễn Huệ",
            themeColor: "purple"
        });
        assert.ok(profile?.id);
        profileAId = profile.id;
        createdProfileIds.push(profileAId);
        assert.equal(profile.slug, slugA);
        assert.equal(profile.businessType, "personal_brand");
        assert.ok(Array.isArray(profile.enabledModules));
    });

    await test("Group 3: Duplicate slug check & excludeProfileId behavior", async () => {
        const takenForNew = await checkSlugAvailability(slugA);
        assert.equal(takenForNew.available, false);

        const allowedForSelf = await checkSlugAvailability(slugA, ownerAId);
        assert.equal(allowedForSelf.available, true);

        await assert.rejects(
            () =>
                createProfile(ownerBId, "owner", {
                    shopName: "Duplicate Slug Shop",
                    slug: slugA,
                    businessType: "spa_salon"
                }),
            (err) => err.statusCode === 409
        );
    });

    await test("Group 3/4: Draft update via updateProfileById does not duplicate profile & enforces owner scoping", async () => {
        const updated = await updateProfileById(ownerAId, "owner", profileAId, {
            shopName: "QA First Bio Studio Updated",
            slug: slugA,
            bio: "Mô tả đã cập nhật",
            coverImageUrl: "https://example.com/cover.jpg"
        });
        assert.equal(updated.id, profileAId);
        assert.equal(updated.shopName, "QA First Bio Studio Updated");
        assert.equal(updated.coverImageUrl, "https://example.com/cover.jpg");

        await assert.rejects(
            () =>
                updateProfileById(ownerBId, "owner", profileAId, {
                    shopName: "Hijack Attempt"
                }),
            (err) => err.statusCode === 403 || err.statusCode === 404
        );

        const fetched = await getProfileById(ownerAId, "owner", profileAId);
        assert.equal(fetched.shopName, "QA First Bio Studio Updated");
    });

    await test("Group 3/5: Public Bio endpoint returns newly published Bio", async () => {
        const publicData = await getPublicBioBySlug(slugA);
        assert.equal(publicData.profile.slug, slugA);
        assert.equal(publicData.profile.shopName, "QA First Bio Studio Updated");
        assert.equal(publicData.profile.businessType, "personal_brand");
    });

    console.log(`ALL PHASE 23 BACKEND TESTS PASSED (${passed}/${passed})`);
} finally {
    for (const profileId of createdProfileIds) {
        await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                DELETE FROM dbo.ProfileModules WHERE ProfileId = @ProfileId;
                DELETE FROM dbo.Profiles WHERE Id = @ProfileId;
            `)
            .catch(() => {});
    }
    for (const accountId of createdAccountIds) {
        await pool
            .request()
            .input("AccountId", sql.UniqueIdentifier, accountId)
            .query(`DELETE FROM dbo.Accounts WHERE Id = @AccountId;`)
            .catch(() => {});
    }
    await pool.close().catch(() => {});
}
