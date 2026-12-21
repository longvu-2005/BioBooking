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

const { default: PublicBioPage } = await vite.ssrLoadModule("/src/features/public/PublicBioPage.jsx");

const renderBio = (overrides) =>
    renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(PublicBioPage, {
                initialOverrides: { skipFetch: true, ...overrides }
            })
        )
    );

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

test("1. Spa/Salon with service_booking enabled renders services, Maps link, hours, and booking CTA", () => {
    const html = renderBio({
        slug: "lan-spa",
        bioData: {
            businessType: "spa_salon",
            enabledModules: ["service_booking"],
            profile: {
                slug: "lan-spa",
                shopName: "Lan Nail Spa",
                bio: "Chăm sóc móng chuyên nghiệp",
                address: "123 Lê Lợi, Q1",
                phone: "0901234567",
                zaloUrl: "https://zalo.me/0901234567",
                themeColor: "pink"
            },
            services: [
                { id: "s1", name: "Sơn Gel", description: "Bền đẹp", price: 150000, durationMinutes: 45 }
            ],
            availabilities: [
                { dayOfWeek: 1, startTime: "09:00", endTime: "18:00", isDayOff: false },
                { dayOfWeek: 0, startTime: "09:00", endTime: "18:00", isDayOff: true }
            ]
        }
    });
    assert.ok(html.includes("Lan Nail Spa"));
    assert.ok(html.includes("Spa / Salon"));
    assert.ok(html.includes("Sơn Gel"));
    assert.ok(html.includes("Đặt lịch ngay"));
    assert.ok(html.includes("https://www.google.com/maps/search/?api=1&amp;query="));
    assert.ok(html.includes("Nghỉ"));
    assert.ok(!html.includes("Đặt bàn trực tuyến"));
});

test("2. Spa/Salon with service_booking disabled hides booking UI cleanly", () => {
    const html = renderBio({
        slug: "lan-spa-off",
        bioData: {
            businessType: "spa_salon",
            enabledModules: [],
            profile: { slug: "lan-spa-off", shopName: "Lan Spa Info", themeColor: "pink" },
            services: [{ id: "s1", name: "Hidden Service", price: 100000, durationMinutes: 30 }],
            availabilities: []
        }
    });
    assert.ok(html.includes("Lan Spa Info"));
    assert.ok(!html.includes("Dịch vụ &amp; Đặt lịch"));
    assert.ok(!html.includes("Hidden Service"));
});

test("3. Restaurant with menu_catalog + table_reservation renders multi-category menu, badges, reservation widget, and NO spa booking", () => {
    const html = renderBio({
        slug: "bistro-saigon",
        bioData: {
            businessType: "restaurant",
            enabledModules: ["menu_catalog", "table_reservation"],
            profile: {
                slug: "bistro-saigon",
                shopName: "Bistro Saigon",
                address: "45 Nguyễn Huệ",
                themeColor: "orange"
            },
            services: [],
            availabilities: [
                { dayOfWeek: 1, startTime: "10:00", endTime: "22:00", isDayOff: false }
            ],
            menu: {
                categories: [
                    { id: "c1", name: "Khai vị", description: "Món nhẹ", sortOrder: 1 },
                    { id: "c2", name: "Món chính", description: null, sortOrder: 2 }
                ],
                items: [
                    { id: "i1", categoryId: "c1", name: "Gỏi cuốn", description: "Tôm thịt tươi", price: 65000, availabilityStatus: "available", isFeatured: true },
                    { id: "i2", categoryId: "c2", name: "Bò lúc lắc", description: "Khoai tây chiên", price: 185000, availabilityStatus: "sold_out", isFeatured: false }
                ]
            },
            reservationOptions: {
                settings: { approvalMode: "AUTO_APPROVE", defaultDiningMinutes: 90, maxPartySize: 12 },
                areas: ["Sân vườn"]
            }
        }
    });
    assert.ok(html.includes("Bistro Saigon"));
    assert.ok(html.includes("Nhà hàng / Quán ăn"));
    assert.ok(html.includes("Tất cả (2)"));
    assert.ok(html.includes("Khai vị (1)"));
    assert.ok(html.includes("Gỏi cuốn"));
    assert.ok(html.includes("Tôm thịt tươi"));
    assert.ok(html.includes("Nổi bật"));
    assert.ok(html.includes("Tạm hết"));
    assert.ok(html.includes("Đặt bàn trực tuyến"));
    assert.ok(!html.includes("Dịch vụ &amp; Đặt lịch"));
});

test("4. Restaurant with table_reservation disabled hides reservation widget", () => {
    const html = renderBio({
        slug: "bistro-menu-only",
        bioData: {
            businessType: "restaurant",
            enabledModules: ["menu_catalog"],
            profile: { slug: "bistro-menu-only", shopName: "Menu Only Bistro", themeColor: "orange" },
            services: [],
            availabilities: [],
            menu: { categories: [], items: [] }
        }
    });
    assert.ok(html.includes("Cửa hàng chưa cập nhật thực đơn công khai."));
    assert.ok(!html.includes("Đặt bàn trực tuyến"));
});

test("5. Cafe without avatar/address renders clean empty states and fallback initial", () => {
    const html = renderBio({
        slug: "cafe-chill",
        bioData: {
            businessType: "cafe",
            enabledModules: ["menu_catalog"],
            profile: { slug: "cafe-chill", shopName: "Chill Cafe", themeColor: "green" },
            services: [],
            availabilities: [],
            menu: {
                categories: [{ id: "c1", name: "Cà phê", sortOrder: 1 }],
                items: [{ id: "i1", categoryId: "c1", name: "Bạc xỉu", price: 39000, availabilityStatus: "available", isFeatured: false }]
            }
        }
    });
    assert.ok(html.includes("Café / Trà sữa"));
    assert.ok(html.includes("Bạc xỉu"));
    assert.ok(!html.includes("Chỉ đường"));
});

test("6. Published Website Builder Bio renders WebsiteRenderer and preserves landing nav", () => {
    const html = renderBio({
        slug: "builder-shop",
        bioData: {
            businessType: "spa_salon",
            enabledModules: ["service_booking"],
            profile: { slug: "builder-shop", shopName: "Builder Shop", themeColor: "blue" },
            services: [],
            availabilities: []
        },
        publishedSitePages: [
            { id: "p1", pageType: "bio", slug: "home", name: "Home", isHome: true },
            { id: "p2", pageType: "landing", slug: "uu-dai", name: "Ưu đãi", isHome: false }
        ],
        publishedBioPage: {
            profile: { slug: "builder-shop", shopName: "Builder Shop" },
            page: {
                id: "p1",
                documentJson: {
                    schemaVersion: 1,
                    sections: [
                        {
                            id: "sec-1",
                            type: "section",
                            props: {},
                            styles: {},
                            children: [
                                { id: "h1", type: "Heading", props: { text: "Builder Published Bio", level: "h1" }, styles: {} }
                            ]
                        }
                    ]
                }
            },
            assetsMap: {}
        }
    });
    assert.ok(html.includes("Builder Published Bio"));
    assert.ok(html.includes("/public/builder-shop/uu-dai"));
    assert.ok(!html.includes("pub-hero-card"));
});

test("7. Loading skeleton & error state render cleanly", () => {
    const loadingHtml = renderBio({ slug: "x", isLoading: true });
    assert.ok(loadingHtml.includes("pub-skeleton"));

    const errorHtml = renderBio({
        slug: "missing",
        isLoading: false,
        loadError: "Trang Bio không tồn tại hoặc tạm ngưng hoạt động."
    });
    assert.ok(errorHtml.includes("Không tìm thấy trang"));
    assert.ok(errorHtml.includes("Trang Bio không tồn tại hoặc tạm ngưng hoạt động."));
});

await vite.close();

if (failed > 0) {
    console.error(`\nPHASE 21.3 TESTS FAILED: ${failed}/${passed + failed}`);
    process.exit(1);
}
console.log(`\nALL PHASE 21.3 PUBLIC BIO FRONTEND TESTS PASSED (${passed}/${passed}).`);
