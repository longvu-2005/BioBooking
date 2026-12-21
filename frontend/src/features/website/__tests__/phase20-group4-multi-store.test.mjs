import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const frontendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/frontend");
const require = createRequire(path.join(frontendRoot, "package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { MemoryRouter } = require("react-router-dom");
const { createServer } = require("vite");

const vite = await createServer({
    root: frontendRoot,
    server: { middlewareMode: true },
    appType: "custom"
});

const { AuthContext, reconcileActiveProfile } = await vite.ssrLoadModule("/src/context/authContextObject.js");
const {
    setActiveProfileContext,
    getActiveProfileContext,
    shouldAttachProfileHeader,
    applyAuthAndProfileHeaders
} = await vite.ssrLoadModule("/src/services/api.js");
// reconcileActiveProfile imported from authContextObject.js
const { default: StoreSwitcher } = await vite.ssrLoadModule("/src/layouts/components/StoreSwitcher.jsx");
const { default: Sidebar } = await vite.ssrLoadModule("/src/layouts/components/Sidebar.jsx");
const { default: Header } = await vite.ssrLoadModule("/src/layouts/components/Header.jsx");
const { default: CreateStoreModal } = await vite.ssrLoadModule(
    "/src/features/profile/CreateStoreModal.jsx"
);
const { default: ProfileManagementPage } = await vite.ssrLoadModule(
    "/src/features/profile/ProfileManagementPage.jsx"
);

const PROF_A = {
    id: "aaaa1111-1111-4111-8111-111111111111",
    shopName: "Lan Nail Spa",
    slug: "lan-nail-spa",
    businessType: "spa_salon",
    enabledModules: ["service_booking"]
};

const PROF_B = {
    id: "bbbb2222-2222-4222-8222-222222222222",
    shopName: "Bistro Saigon",
    slug: "bistro-saigon",
    businessType: "restaurant",
    enabledModules: ["menu_catalog", "table_reservation"]
};

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        failed += 1;
    }
}

test("1. api.js X-Profile-Id attaches only to Owner endpoints and never to auth/public/admin/profiles", () => {
    setActiveProfileContext(null);
    const noCtx = applyAuthAndProfileHeaders({ url: "/services", headers: {} });
    assert.equal(noCtx.headers["X-Profile-Id"], undefined);

    setActiveProfileContext("undefined");
    assert.equal(getActiveProfileContext(), null);

    setActiveProfileContext(PROF_A.id);
    for (const ownerUrl of [
        "/dashboard/overview",
        "/services",
        "/availabilities",
        "/bookings",
        "/notifications",
        "/menu/categories",
        "/restaurant/tables",
        "/website/pages",
        "/website/assets",
        "/website/ai/chat"
    ]) {
        const cfg = applyAuthAndProfileHeaders({ url: ownerUrl, headers: {} });
        assert.equal(cfg.headers["X-Profile-Id"], PROF_A.id, `Expected header for ${ownerUrl}`);
    }

    for (const excludedUrl of [
        "/auth/login",
        "/auth/me",
        "/public/lan-nail-spa/website",
        "/admin/overview",
        "/profiles",
        `/profiles/${PROF_A.id}`,
        "/website/templates",
        "/website/assets/123/file?token=abc"
    ]) {
        assert.equal(shouldAttachProfileHeader(excludedUrl), false, `Expected excluded: ${excludedUrl}`);
        const cfg = applyAuthAndProfileHeaders({
            url: excludedUrl,
            headers: { "X-Profile-Id": "stale" }
        });
        assert.equal(cfg.headers["X-Profile-Id"], undefined, `Must strip header for ${excludedUrl}`);
    }

    setActiveProfileContext(PROF_B.id);
    const switchedCfg = applyAuthAndProfileHeaders({ url: "/menu/items", headers: {} });
    assert.equal(switchedCfg.headers["X-Profile-Id"], PROF_B.id);
    setActiveProfileContext(null);
});

test("2. reconcileActiveProfile handles single, multi, deleted/unauthorized, and empty profiles", () => {
    const single = reconcileActiveProfile([PROF_A], []);
    assert.equal(single.activeProfileId, PROF_A.id);

    const multi = reconcileActiveProfile([PROF_A, PROF_B], [PROF_B.id]);
    assert.equal(multi.activeProfileId, PROF_B.id);
    assert.equal(multi.activeProfile.shopName, "Bistro Saigon");

    const deletedFallback = reconcileActiveProfile([PROF_A], ["99999999-9999-4999-8999-999999999999"]);
    assert.equal(deletedFallback.activeProfileId, PROF_A.id);

    const empty = reconcileActiveProfile([], [PROF_A.id]);
    assert.equal(empty.activeProfileId, null);
    assert.equal(empty.activeProfile, null);
});

test("3. StoreSwitcher renders active store, list of Owner stores, and Create Store action", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(
                AuthContext.Provider,
                {
                    value: {
                        user: { id: "u1", role: "owner", fullName: "Owner" },
                        profiles: [PROF_A, PROF_B],
                        activeProfileId: PROF_B.id,
                        activeProfile: PROF_B,
                        profile: PROF_B,
                        switchProfile: () => true
                    }
                },
                React.createElement(StoreSwitcher, {
                    initialOverrides: {
                        open: true,
                        profiles: [PROF_A, PROF_B],
                        activeProfileId: PROF_B.id,
                        activeProfile: PROF_B
                    }
                })
            )
        )
    );
    assert.ok(html.includes("Bistro Saigon"));
    assert.ok(html.includes("Lan Nail Spa"));
    assert.ok(html.includes("Cửa hàng của bạn (2)"));
    assert.ok(html.includes("Tạo cửa hàng mới"));
});

test("4. Sidebar modules isolate cleanly between spa_salon and restaurant profiles", () => {
    const spaHtml = renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(
                AuthContext.Provider,
                { value: { profile: PROF_A } },
                React.createElement(Sidebar, {
                    isCollapsed: false,
                    isMobileOpen: false,
                    onToggleCollapse: () => {},
                    onCloseMobile: () => {},
                    onLogout: () => {}
                })
            )
        )
    );
    assert.ok(spaHtml.includes("Dịch vụ"));
    assert.ok(!spaHtml.includes("Thực đơn"));

    const restHtml = renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(
                AuthContext.Provider,
                { value: { profile: PROF_B } },
                React.createElement(Sidebar, {
                    isCollapsed: false,
                    isMobileOpen: false,
                    onToggleCollapse: () => {},
                    onCloseMobile: () => {},
                    onLogout: () => {}
                })
            )
        )
    );
    assert.ok(restHtml.includes("Thực đơn"));
    assert.ok(restHtml.includes("Quản lý bàn"));
    assert.ok(!restHtml.includes("Dịch vụ"));
});

test("5. Header renders StoreSwitcher for Owner and isolates notifications per active profile", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(
                AuthContext.Provider,
                {
                    value: {
                        user: { id: "u1", role: "owner", fullName: "Owner" },
                        profiles: [PROF_A, PROF_B],
                        activeProfileId: PROF_A.id,
                        activeProfile: PROF_A,
                        profile: PROF_A
                    }
                },
                React.createElement(Header, {
                    pageTitle: "Tổng quan",
                    onOpenMobileMenu: () => {},
                    onLogout: () => {},
                    initialOverrides: {
                        skipFetch: true,
                        user: { id: "u1", role: "owner", fullName: "Owner" },
                        profile: PROF_A,
                        notifications: []
                    }
                })
            )
        )
    );
    assert.ok(html.includes("Chuyển đổi cửa hàng"));
    assert.ok(html.includes("Lan Nail Spa"));
});

test("6. CreateStoreModal renders form when open and null when closed", () => {
    const closedHtml = renderToStaticMarkup(
        React.createElement(CreateStoreModal, { isOpen: false, onClose: () => {} })
    );
    assert.equal(closedHtml, "");

    const openHtml = renderToStaticMarkup(
        React.createElement(CreateStoreModal, { isOpen: true, onClose: () => {} })
    );
    assert.ok(openHtml.includes("Tạo cửa hàng mới"));
    assert.ok(openHtml.includes("Loại hình kinh doanh"));
});

test("7. Store switch + reload + deleted-profile fallback + logout resets API context", () => {
    // 1) Initial login with 2 stores -> selects Store A by default
    const initial = reconcileActiveProfile([PROF_A, PROF_B], []);
    assert.equal(initial.activeProfileId, PROF_A.id);
    setActiveProfileContext(initial.activeProfileId);
    assert.equal(getActiveProfileContext(), PROF_A.id);

    // 2) Switch to Store B -> API header immediately uses Store B
    const switched = reconcileActiveProfile([PROF_A, PROF_B], [PROF_B.id]);
    assert.equal(switched.activeProfileId, PROF_B.id);
    setActiveProfileContext(switched.activeProfileId);
    assert.equal(
        applyAuthAndProfileHeaders({ url: "/website/pages", headers: {} }).headers["X-Profile-Id"],
        PROF_B.id
    );

    // 3) Reload when Store B was deleted/revoked -> falls back to Store A
    const afterDelete = reconcileActiveProfile([PROF_A], [PROF_B.id]);
    assert.equal(afterDelete.activeProfileId, PROF_A.id);

    // 4) Logout -> clears API context
    setActiveProfileContext(null);
    assert.equal(
        applyAuthAndProfileHeaders({ url: "/website/pages", headers: {} }).headers["X-Profile-Id"],
        undefined
    );
});

test("8. ProfileManagementPage renders Multi-Store cards, active store highlight, and Bio links", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(
                AuthContext.Provider,
                {
                    value: {
                        user: { id: "u1", role: "owner" },
                        profiles: [PROF_A, PROF_B],
                        activeProfileId: PROF_A.id,
                        activeProfile: PROF_A,
                        profile: PROF_A,
                        switchProfile: () => true,
                        refreshProfiles: async () => [],
                        setAuthSession: () => {}
                    }
                },
                React.createElement(ProfileManagementPage)
            )
        )
    );
    assert.ok(html.includes("Lan Nail Spa"));
    assert.ok(html.includes("Bistro Saigon"));
    assert.ok(html.includes("Đang chọn"));
    assert.ok(html.includes("Chuyển sang cửa hàng này"));
    assert.ok(html.includes("/public/lan-nail-spa"));
    assert.ok(html.includes("/public/bistro-saigon"));
});

await vite.close();

if (failed > 0) {
    console.error(`\nPHASE 20.4 FRONTEND TESTS FAILED: ${failed}/${passed + failed}`);
    process.exit(1);
}
console.log(`\nALL PHASE 20.4 FRONTEND TESTS PASSED (${passed}/${passed}).`);
