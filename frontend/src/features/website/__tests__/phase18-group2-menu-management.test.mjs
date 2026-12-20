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
    const { default: MenuManagementPage } = await vite.ssrLoadModule("/src/features/menu/MenuManagementPage.jsx");
    const { default: MenuCategoryFormModal } = await vite.ssrLoadModule("/src/features/menu/MenuCategoryFormModal.jsx");
    const { default: MenuItemFormModal } = await vite.ssrLoadModule("/src/features/menu/MenuItemFormModal.jsx");
    const { AuthContext } = await vite.ssrLoadModule("/src/context/authContextObject.js");
    const { default: api } = await vite.ssrLoadModule("/src/services/api.js");
    const menuService = await vite.ssrLoadModule("/src/services/menuService.js");
    const { getPublicMenu } = await vite.ssrLoadModule("/src/services/publicService.js");

    test("Sidebar shows Thực đơn without Sắp có for restaurant/cafe and hides it for spa_salon", () => {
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
        assert.ok(restHtml.includes("Thực đơn"));
        assert.ok(!restHtml.includes("Thực đơn<span class=\"dash-nav-item__badge\">Sắp có</span>"));

        const spaHtml = renderSidebar({
            businessType: "spa_salon",
            enabledModules: ["service_booking"]
        });
        assert.ok(!spaHtml.includes("Thực đơn"));
    });

    test("ModuleProtectedRoute blocks spa_salon and renders MenuManagementPage for menu_catalog", () => {
        const renderWithAuth = (profile) =>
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
                        { initialEntries: ["/dashboard/menu"] },
                        React.createElement(
                            ModuleProtectedRoute,
                            { requiredModule: "menu_catalog" },
                            React.createElement("div", null, "MENU_ALLOWED")
                        )
                    )
                )
            );

        const spaBlocked = renderWithAuth({ businessType: "spa_salon", enabledModules: ["service_booking"] });
        assert.ok(!spaBlocked.includes("MENU_ALLOWED"));

        const cafeAllowed = renderWithAuth({ businessType: "cafe", enabledModules: ["menu_catalog"] });
        assert.ok(cafeAllowed.includes("MENU_ALLOWED"));
    });

    test("MenuManagementPage renders items, categories, search/filter controls, loading & error states", () => {
        const loadingHtml = renderToStaticMarkup(
            React.createElement(MenuManagementPage, {
                initialOverrides: { skipFetch: true, isLoading: true }
            })
        );
        assert.ok(loadingHtml.includes("Đang tải thực đơn..."));

        const errHtml = renderToStaticMarkup(
            React.createElement(MenuManagementPage, {
                initialOverrides: { skipFetch: true, isLoading: false, errorMessage: "Lỗi tải thực đơn" }
            })
        );
        assert.ok(errHtml.includes("Lỗi tải thực đơn"));
        assert.ok(errHtml.includes("Thử lại"));

        const itemsHtml = renderToStaticMarkup(
            React.createElement(MenuManagementPage, {
                initialOverrides: {
                    skipFetch: true,
                    isLoading: false,
                    activeTab: "items",
                    categories: [{ id: "c1", name: "Trà sữa", isActive: true, itemCount: 1 }],
                    items: [
                        {
                            id: "i1",
                            categoryId: "c1",
                            categoryName: "Trà sữa",
                            name: "Ô Long Kem Cheese",
                            price: 49000,
                            availabilityStatus: "sold_out",
                            isFeatured: true
                        }
                    ]
                }
            })
        );
        assert.ok(itemsHtml.includes("Ô Long Kem Cheese"));
        assert.ok(itemsHtml.includes("Nổi bật"));
        assert.ok(itemsHtml.includes("Tìm kiếm theo tên món..."));

        const catsHtml = renderToStaticMarkup(
            React.createElement(MenuManagementPage, {
                initialOverrides: {
                    skipFetch: true,
                    isLoading: false,
                    activeTab: "categories",
                    categories: [{ id: "c1", name: "Trà sữa", isActive: true, itemCount: 2 }],
                    items: []
                }
            })
        );
        assert.ok(catsHtml.includes("Trà sữa"));
        assert.ok(catsHtml.includes("2 món"));
    });

    test("MenuCategoryFormModal & MenuItemFormModal render cleanly with Asset Library picker", () => {
        const catModalHtml = renderToStaticMarkup(
            React.createElement(MenuCategoryFormModal, {
                isOpen: true,
                initialCategory: { id: "c1", name: "Món chính", isActive: true }
            })
        );
        assert.ok(catModalHtml.includes("Chỉnh sửa danh mục"));
        assert.ok(catModalHtml.includes("Món chính"));

        const itemModalHtml = renderToStaticMarkup(
            React.createElement(MenuItemFormModal, {
                isOpen: true,
                categories: [{ id: "c1", name: "Món chính" }],
                initialItem: { id: "i1", name: "Bún bò", price: 55000, availabilityStatus: "available" }
            })
        );
        assert.ok(itemModalHtml.includes("Chỉnh sửa món ăn / đồ uống"));
        assert.ok(itemModalHtml.includes("Chọn / Tải ảnh lên"));
    });

    test("Menu service & Public Menu API wrappers call expected endpoints", () => {
        const calls = [];
        const origGet = api.get;
        const origPost = api.post;
        const origPatch = api.patch;
        api.get = async (url, cfg) => {
            calls.push(["GET", url, cfg?.params]);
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
            menuService.listMenuCategories();
            menuService.listMenuItems({ categoryId: "c1", status: "available", search: "phở" });
            menuService.createMenuItem({ name: "Phở", price: 50000 });
            menuService.updateMenuItemAvailability("i1", "sold_out");
            getPublicMenu("pho-ngon");

            assert.equal(calls[0][1], "/menu/categories");
            assert.equal(calls[1][1], "/menu/items");
            assert.deepEqual(calls[1][2], { categoryId: "c1", status: "available", search: "phở" });
            assert.equal(calls[2][1], "/menu/items");
            assert.equal(calls[3][1], "/menu/items/i1/availability");
            assert.equal(calls[4][1], "/public/pho-ngon/menu");
        } finally {
            api.get = origGet;
            api.post = origPost;
            api.patch = origPatch;
        }
    });
} finally {
    await vite.close();
}

console.log(`\nP18_G2_MENU_FRONTEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
