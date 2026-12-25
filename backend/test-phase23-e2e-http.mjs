import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const bcrypt = require("bcryptjs");
const { sql, getPool } = require("./src/config/database.js");

const BASE_URL = "http://127.0.0.1:5000/api";
const suffix = crypto.randomBytes(4).toString("hex");
const emailReg = `qa_p23_reg_${suffix}@example.com`;
const emailOnb = `qa_p23_onb_${suffix}@example.com`;
const password = `QaTest!${suffix}`;
const regSlug = `qa-reg-${suffix}`;
const onbSlug = `qa-onb-${suffix}`;

const accountIds = [];
const profileIds = [];
let passed = 0;

const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
};

const api = async (path, { method = "GET", token = null, body = null } = {}) => {
    const headers = { "Content-Type": "application/json" };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
};

try {
    await test("1a. Register standard account (POST /api/auth/register) creates account + initial Bio", async () => {
        const res = await api("/auth/register", {
            method: "POST",
            body: {
                shopName: "QA Standard Bio",
                slug: regSlug,
                email: emailReg,
                password
            }
        });
        assert.equal(res.status, 201, JSON.stringify(res.data));
        accountIds.push(res.data.data.user.id);
        profileIds.push(res.data.data.profile.id);
        assert.equal(res.data.data.profile.slug, regSlug);
    });

    // Seed an owner account with 0 profiles (simulating Google sign-in / fresh owner needing First Bio Onboarding)
    const pool = await getPool();
    const onbAccountId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);
    await pool
        .request()
        .input("Id", sql.UniqueIdentifier, onbAccountId)
        .input("Email", sql.NVarChar(255), emailOnb)
        .input("PasswordHash", sql.NVarChar(255), passwordHash)
        .input("FullName", sql.NVarChar(150), "QA First Bio Owner")
        .input("Role", sql.VarChar(20), "owner")
        .query(`
            INSERT INTO dbo.Accounts (Id, Email, PasswordHash, FullName, Role, IsActive)
            VALUES (@Id, @Email, @PasswordHash, @FullName, @Role, 1)
        `);
    accountIds.push(onbAccountId);

    let token = null;

    await test("1b. Owner without profile logs in with profiles=[] (triggers /onboarding)", async () => {
        const loginRes = await api("/auth/login", {
            method: "POST",
            body: { email: emailOnb, password }
        });
        assert.equal(loginRes.status, 200, JSON.stringify(loginRes.data));
        token = loginRes.data.data.token;

        const listRes = await api("/profiles", { token });
        assert.equal(listRes.status, 200);
        assert.equal(listRes.data.data.profiles.length, 0);
    });

    await test("2. Check slug availability before creating draft (GET /api/profiles/check-slug/:slug)", async () => {
        const res = await api(`/profiles/check-slug/${onbSlug}`, { token });
        assert.equal(res.status, 200);
        assert.equal(res.data.data.available, true);
    });

    let draftProfileId = null;

    await test("3-4. Create draft Bio profile (POST /api/profiles) for personal_brand", async () => {
        const res = await api("/profiles", {
            method: "POST",
            token,
            body: {
                shopName: "QA E2E Studio",
                slug: onbSlug,
                businessType: "personal_brand",
                enabledModules: [],
                bio: "Giới thiệu ban đầu",
                address: "100 Lê Lợi, Q1",
                themeColor: "purple",
                onboardingStatus: "in_progress",
                onboardingStep: 4
            }
        });
        assert.equal(res.status, 201, JSON.stringify(res.data));
        draftProfileId = res.data.data.profile.id;
        profileIds.push(draftProfileId);
        assert.equal(res.data.data.profile.slug, onbSlug);
        assert.equal(res.data.data.profile.onboardingStatus, "in_progress");
        assert.equal(res.data.data.profile.onboardingStep, 4);
    });

    await test("Task 2: Asset Library returns 200 empty list (not 404) for new Profile without WebsiteSites", async () => {
        const res = await fetch(`${BASE_URL}/website/assets?page=1&limit=12`, {
            headers: {
                Authorization: `Bearer ${token}`,
                "X-Profile-Id": draftProfileId
            }
        });
        const data = await res.json();
        assert.equal(res.status, 200, JSON.stringify(data));
        assert.equal(data.success, true);
        assert.deepEqual(data.data.assets, []);
        assert.equal(data.data.pagination.total, 0);
    });

    await test("6-8. Re-login (POST /api/auth/login) & fetch draft profile from SQL Server (GET /api/profiles)", async () => {
        const loginRes = await api("/auth/login", {
            method: "POST",
            body: { email: emailOnb, password }
        });
        assert.equal(loginRes.status, 200);
        token = loginRes.data.data.token;

        const listRes = await api("/profiles", { token });
        assert.equal(listRes.status, 200);
        assert.equal(listRes.data.data.profiles.length, 1);
        assert.equal(listRes.data.data.profiles[0].id, draftProfileId);
    });

    await test("9-10. Update draft Avatar/Cover & Bio without creating duplicate Profile (PUT /api/profiles/:profileId)", async () => {
        const updateRes = await api(`/profiles/${draftProfileId}`, {
            method: "PUT",
            token,
            body: {
                shopName: "QA E2E Studio Updated",
                slug: onbSlug,
                bio: "Mô tả sau khi chỉnh sửa",
                address: "100 Lê Lợi, Q1",
                avatarUrl: "https://example.com/avatar.png",
                coverImageUrl: "https://example.com/cover.png",
                themeColor: "blue",
                onboardingStatus: "completed",
                onboardingStep: null
            }
        });
        assert.equal(updateRes.status, 200, JSON.stringify(updateRes.data));
        assert.equal(updateRes.data.data.profile.onboardingStatus, "completed");
        assert.equal(updateRes.data.data.profile.onboardingStep, null);
        assert.equal(updateRes.data.data.profile.avatarUrl, "https://example.com/avatar.png");
        assert.equal(updateRes.data.data.profile.coverImageUrl, "https://example.com/cover.png");

        const listRes = await api("/profiles", { token });
        assert.equal(listRes.data.data.profiles.length, 1);
    });

    await test("12-13. Public Bio endpoint returns published content (GET /api/public/:slug)", async () => {
        const pubRes = await api(`/public/${onbSlug}`);
        assert.equal(pubRes.status, 200, JSON.stringify(pubRes.data));
        assert.equal(pubRes.data.data.profile.shopName, "QA E2E Studio Updated");
        assert.equal(pubRes.data.data.profile.avatarUrl, "https://example.com/avatar.png");
        assert.equal(pubRes.data.data.profile.coverImageUrl, "https://example.com/cover.png");
    });

    await test("Multi-Store: Creating 2nd profile (restaurant) keeps both profiles isolated", async () => {
        const res2 = await api("/profiles", {
            method: "POST",
            token,
            body: {
                shopName: "QA Second Store",
                slug: `${onbSlug}-2`,
                businessType: "restaurant",
                enabledModules: ["menu_catalog", "table_reservation"]
            }
        });
        assert.equal(res2.status, 201, JSON.stringify(res2.data));
        profileIds.push(res2.data.data.profile.id);

        const listRes = await api("/profiles", { token });
        assert.equal(listRes.data.data.profiles.length, 2);
    });

    console.log(`ALL PHASE 23 HTTP E2E TESTS PASSED (${passed}/${passed})`);
} finally {
    const pool = await getPool();
    for (const pid of profileIds) {
        await pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, pid)
            .query(`
                DELETE FROM dbo.ProfileModules WHERE ProfileId = @ProfileId;
                DELETE FROM dbo.Profiles WHERE Id = @ProfileId;
            `)
            .catch(() => {});
    }
    for (const aid of accountIds) {
        await pool
            .request()
            .input("AccountId", sql.UniqueIdentifier, aid)
            .query(`DELETE FROM dbo.Accounts WHERE Id = @AccountId;`)
            .catch(() => {});
    }
    await pool.close().catch(() => {});
}
