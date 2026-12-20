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

let passed = 0;
let total = 0;

function test(name, fn) {
    total += 1;
    try {
        fn();
        passed += 1;
        console.log(`PASS: ${name}`);
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

try {
    const {
        getModuleNavDefinitions,
        resolveProfileModules
    } = await vite.ssrLoadModule("/src/config/businessModules.js");
    const { default: Sidebar } = await vite.ssrLoadModule("/src/layouts/components/Sidebar.jsx");
    const { AuthContext } = await vite.ssrLoadModule("/src/context/authContextObject.js");
    const { default: api } = await vite.ssrLoadModule("/src/services/api.js");
    const {
        getBusinessTypes,
        updateMyBusinessModules
    } = await vite.ssrLoadModule("/src/services/profileService.js");

    function renderSidebarWithProfile(profile) {
        return renderToStaticMarkup(
            React.createElement(
                AuthContext.Provider,
                {
                    value: {
                        profile,
                        user: { role: "owner" },
                        token: "t",
                        isAuthenticated: true,
                        isCheckingAuth: false
                    }
                },
                React.createElement(
                    MemoryRouter,
                    { initialEntries: ["/dashboard"] },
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
    }

    test("9a. Sidebar renders Spa/Salon modules by default and for spa_salon profile", () => {
        assert.deepEqual(resolveProfileModules(null), ["service_booking"]);
        const htmlLegacy = renderSidebarWithProfile(null);
        assert.ok(htmlLegacy.includes("Dịch vụ"));
        assert.ok(htmlLegacy.includes("Lịch hẹn"));
        assert.ok(htmlLegacy.includes("Khung giờ hoạt động"));
        assert.ok(!htmlLegacy.includes("Thực đơn"));
        assert.ok(!htmlLegacy.includes("Đặt bàn"));

        const htmlSpa = renderSidebarWithProfile({
            businessType: "spa_salon",
            enabledModules: ["service_booking"]
        });
        assert.ok(htmlSpa.includes("Dịch vụ"));
        assert.ok(htmlSpa.includes("Website Builder"));
    });

    test("9b. Sidebar renders Restaurant & Cafe active modules without Sắp có badge", () => {
        const htmlRest = renderSidebarWithProfile({
            businessType: "restaurant",
            enabledModules: ["menu_catalog", "table_reservation"]
        });
        assert.ok(htmlRest.includes("Thực đơn"));
        assert.ok(htmlRest.includes("Quản lý bàn"));
        assert.ok(htmlRest.includes("Đặt bàn"));
        assert.ok(!htmlRest.includes("Sắp có"));
        assert.ok(!htmlRest.includes("Dịch vụ"));
        assert.ok(!htmlRest.includes("Lịch hẹn"));

        const cafeMenuOnly = getModuleNavDefinitions({
            businessType: "cafe",
            enabledModules: ["menu_catalog"]
        });
        assert.equal(cafeMenuOnly.some((i) => i.to === "/dashboard/menu"), true);
        assert.equal(cafeMenuOnly.some((i) => i.to === "/dashboard/tables"), false);
    });

    test("Profile service wrappers call expected multi-business endpoints", () => {
        const calls = [];
        const origGet = api.get;
        const origPatch = api.patch;
        api.get = async (url) => {
            calls.push(["GET", url]);
            return { data: { success: true } };
        };
        api.patch = async (url, body) => {
            calls.push(["PATCH", url, body]);
            return { data: { success: true } };
        };

        try {
            getBusinessTypes();
            updateMyBusinessModules({ businessType: "restaurant", enabledModules: ["menu_catalog"] });
            assert.deepEqual(calls[0], ["GET", "/profiles/business-types"]);
            assert.deepEqual(calls[1], [
                "PATCH",
                "/profiles/me/modules",
                { businessType: "restaurant", enabledModules: ["menu_catalog"] }
            ]);
        } finally {
            api.get = origGet;
            api.patch = origPatch;
        }
    });
} finally {
    await vite.close();
}

console.log(`\nP18_G1_MULTI_BUSINESS_FRONTEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
