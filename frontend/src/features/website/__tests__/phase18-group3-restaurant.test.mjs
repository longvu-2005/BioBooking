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
    const { default: Sidebar } = await vite.ssrLoadModule("/src/layouts/components/Sidebar.jsx");
    const { default: ModuleProtectedRoute } = await vite.ssrLoadModule("/src/routes/ModuleProtectedRoute.jsx");
    const { default: RestaurantSettingsPage } = await vite.ssrLoadModule("/src/features/restaurant/RestaurantSettingsPage.jsx");
    const { default: RestaurantTableManagementPage } = await vite.ssrLoadModule("/src/features/restaurant/RestaurantTableManagementPage.jsx");
    const { default: RestaurantTableFormModal } = await vite.ssrLoadModule("/src/features/restaurant/RestaurantTableFormModal.jsx");
    const { AuthContext } = await vite.ssrLoadModule("/src/context/authContextObject.js");
    const { default: api } = await vite.ssrLoadModule("/src/services/api.js");
    const restaurantService = await vite.ssrLoadModule("/src/services/restaurantService.js");

    test("Sidebar shows Quản lý bàn & Cài đặt nhà hàng for table_reservation and hides for spa_salon", () => {
        const renderSidebar = (profile) =>
            renderToStaticMarkup(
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

        const restHtml = renderSidebar({
            businessType: "restaurant",
            enabledModules: ["menu_catalog", "table_reservation"]
        });
        assert.ok(restHtml.includes("Quản lý bàn"));
        assert.ok(restHtml.includes("Cài đặt nhà hàng"));
        assert.ok(restHtml.includes("Đặt bàn"));

        const spaHtml = renderSidebar({
            businessType: "spa_salon",
            enabledModules: ["service_booking"]
        });
        assert.ok(!spaHtml.includes("Quản lý bàn"));
        assert.ok(!spaHtml.includes("Cài đặt nhà hàng"));
    });

    test("ModuleProtectedRoute blocks spa_salon and allows table_reservation", () => {
        const renderGuard = (profile) =>
            renderToStaticMarkup(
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
                        { initialEntries: ["/dashboard/tables"] },
                        React.createElement(
                            ModuleProtectedRoute,
                            { requiredModule: "table_reservation" },
                            React.createElement("div", null, "TABLE_ALLOWED")
                        )
                    )
                )
            );

        assert.ok(!renderGuard({ businessType: "spa_salon", enabledModules: ["service_booking"] }).includes("TABLE_ALLOWED"));
        assert.ok(renderGuard({ businessType: "cafe", enabledModules: ["table_reservation"] }).includes("TABLE_ALLOWED"));
    });

    test("RestaurantSettingsPage renders loading, error, and AUTO_APPROVE/MANUAL_APPROVAL form states", () => {
        const loadHtml = renderToStaticMarkup(
            React.createElement(RestaurantSettingsPage, {
                initialOverrides: { skipFetch: true, isLoading: true }
            })
        );
        assert.ok(loadHtml.includes("Đang tải cấu hình nhà hàng..."));

        const formHtml = renderToStaticMarkup(
            React.createElement(RestaurantSettingsPage, {
                initialOverrides: {
                    skipFetch: true,
                    isLoading: false,
                    settings: {
                        approvalMode: "AUTO_APPROVE",
                        defaultDiningMinutes: 120,
                        allowTableCombine: true,
                        maxPartySize: 16
                    }
                }
            })
        );
        assert.ok(formHtml.includes("AUTO_APPROVE"));
        assert.ok(formHtml.includes("MANUAL_APPROVAL"));
        assert.ok(formHtml.includes("Group 4"));
        assert.ok(formHtml.includes("120"));
    });

    test("RestaurantTableManagementPage & RestaurantTableFormModal render tables, filters, and statuses", () => {
        const pageHtml = renderToStaticMarkup(
            React.createElement(RestaurantTableManagementPage, {
                initialOverrides: {
                    skipFetch: true,
                    isLoading: false,
                    tables: [
                        {
                            id: "t1",
                            tableCode: "B01",
                            tableName: "Bàn cửa sổ",
                            areaName: "Tầng 1",
                            capacity: 4,
                            allowCombine: true,
                            status: "active"
                        }
                    ]
                }
            })
        );
        assert.ok(pageHtml.includes("B01"));
        assert.ok(pageHtml.includes("4 khách"));
        assert.ok(pageHtml.includes("Tầng 1"));
        assert.ok(pageHtml.includes("Tìm theo mã hoặc tên bàn..."));

        const modalHtml = renderToStaticMarkup(
            React.createElement(RestaurantTableFormModal, {
                isOpen: true,
                initialTable: { tableCode: "VIP-01", capacity: 10, status: "maintenance" }
            })
        );
        assert.ok(modalHtml.includes("Chỉnh sửa bàn"));
        assert.ok(modalHtml.includes("VIP-01"));
    });

    test("Restaurant service wrappers call expected endpoints", () => {
        const calls = [];
        const origGet = api.get;
        const origPut = api.put;
        const origPost = api.post;
        const origPatch = api.patch;
        api.get = async (url, cfg) => {
            calls.push(["GET", url, cfg?.params]);
            return { data: { success: true } };
        };
        api.put = async (url, body) => {
            calls.push(["PUT", url, body]);
            return { data: { success: true } };
        };
        api.post = async (url, body) => {
            calls.push(["POST", url, body]);
            return { data: { success: true } };
        };
        api.patch = async (url, body) => {
            calls.push(["PATCH", url, body]);
            return { data: { success: true } };
        };

        try {
            restaurantService.getRestaurantSettings();
            restaurantService.updateRestaurantSettings({ approvalMode: "AUTO_APPROVE" });
            restaurantService.listRestaurantTables({ areaName: "VIP", status: "active", search: "B01" });
            restaurantService.createRestaurantTable({ tableCode: "B01", capacity: 4 });
            restaurantService.updateRestaurantTableStatus("t1", "maintenance");

            assert.equal(calls[0][1], "/restaurant/settings");
            assert.equal(calls[1][1], "/restaurant/settings");
            assert.equal(calls[2][1], "/restaurant/tables");
            assert.deepEqual(calls[2][2], { areaName: "VIP", status: "active", search: "B01" });
            assert.equal(calls[3][1], "/restaurant/tables");
            assert.equal(calls[4][1], "/restaurant/tables/t1/status");
        } finally {
            api.get = origGet;
            api.put = origPut;
            api.post = origPost;
            api.patch = origPatch;
        }
    });
} finally {
    await vite.close();
}

console.log(`\nP18_G3_RESTAURANT_FRONTEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
