import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const frontendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/frontend");
const require = createRequire(path.join(frontendRoot, "package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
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
    const { default: PublicTableReservationWidget } = await vite.ssrLoadModule("/src/features/public/PublicTableReservationWidget.jsx");
    const { default: PublicMenuCatalogBlock } = await vite.ssrLoadModule("/src/features/public/PublicMenuCatalogBlock.jsx");
    const { default: RestaurantReservationManagementPage } = await vite.ssrLoadModule("/src/features/restaurant/RestaurantReservationManagementPage.jsx");
    const { default: WebsiteRenderer } = await vite.ssrLoadModule("/src/features/website/renderer/WebsiteRenderer.jsx");
    const { default: api } = await vite.ssrLoadModule("/src/services/api.js");
    const publicService = await vite.ssrLoadModule("/src/services/publicService.js");
    const resvService = await vite.ssrLoadModule("/src/services/tableReservationService.js");

    test("PublicTableReservationWidget renders form, AUTO_APPROVE confirmed, MANUAL_APPROVAL pending, and error states", () => {
        const formHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "nha-hang-a",
                initialOverrides: {
                    skipFetch: true,
                    options: { settings: { maxPartySize: 12 }, areas: ["Tầng 1", "VIP"] }
                }
            })
        );
        assert.ok(formHtml.includes("Đặt bàn trực tuyến"));
        assert.ok(formHtml.includes("Tầng 1"));
        assert.ok(formHtml.includes("tối đa 12"));

        const confirmedHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "nha-hang-a",
                initialOverrides: {
                    skipFetch: true,
                    submittedResult: {
                        status: "confirmed",
                        reservationDate: "2027-01-10",
                        startTime: "18:00",
                        partySize: 4,
                        assignedTables: [{ tableCode: "B04", capacity: 4 }]
                    }
                }
            })
        );
        assert.ok(confirmedHtml.includes("Đặt bàn đã được xác nhận!"));
        assert.ok(confirmedHtml.includes("B04 (4 chỗ)"));

        const pendingHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "nha-hang-a",
                initialOverrides: {
                    skipFetch: true,
                    submittedResult: {
                        status: "pending",
                        reservationDate: "2027-01-10",
                        startTime: "18:00",
                        partySize: 4
                    }
                }
            })
        );
        assert.ok(pendingHtml.includes("đang chờ chủ quán duyệt"));

        const errHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "nha-hang-a",
                initialOverrides: {
                    skipFetch: true,
                    submitError: "Hiện không còn bàn phù hợp"
                }
            })
        );
        assert.ok(errHtml.includes("Hiện không còn bàn phù hợp"));
    });

    test("RestaurantReservationManagementPage renders list, filters, actions, and assigned tables", () => {
        const html = renderToStaticMarkup(
            React.createElement(RestaurantReservationManagementPage, {
                initialOverrides: {
                    skipFetch: true,
                    isLoading: false,
                    approvalMode: "AUTO_APPROVE",
                    reservations: [
                        {
                            id: "r1",
                            customerName: "Nguyễn Văn A",
                            customerPhone: "0901234567",
                            reservationDate: "2027-01-10",
                            startTime: "18:00",
                            endTime: "19:30",
                            partySize: 4,
                            status: "pending"
                        },
                        {
                            id: "r2",
                            customerName: "Trần Thị B",
                            customerPhone: "0907654321",
                            reservationDate: "2027-01-10",
                            startTime: "19:00",
                            endTime: "20:30",
                            partySize: 2,
                            status: "confirmed",
                            assignedTables: [{ tableCode: "B02", capacity: 2 }]
                        }
                    ]
                }
            })
        );
        assert.ok(html.includes("AUTO_APPROVE"));
        assert.ok(html.includes("Nguyễn Văn A"));
        assert.ok(html.includes("Xác nhận"));
        assert.ok(html.includes("Từ chối"));
        assert.ok(html.includes("B02 (2 chỗ)"));
        assert.ok(html.includes("Hoàn thành"));
        assert.ok(html.includes("No-show"));
    });

    test("WebsiteRenderer renders MenuCatalog & TableReservation in preview and public modes", () => {
        const doc = {
            schemaVersion: 1,
            pageMeta: { pageType: "landing", title: "F&B Page" },
            globalStyles: {},
            sections: [
                {
                    id: "sec_1",
                    type: "section",
                    children: [
                        { id: "mc_1", type: "MenuCatalog", props: { title: "Menu Quán" } },
                        { id: "tr_1", type: "TableReservation", props: { title: "Đặt Bàn Ngay" } }
                    ]
                }
            ]
        };

        const previewHtml = renderToStaticMarkup(
            React.createElement(WebsiteRenderer, { document: doc, device: "desktop", mode: "preview" })
        );
        assert.ok(previewHtml.includes("Menu Quán"));
        assert.ok(previewHtml.includes("Đặt bàn (Preview Only)"));

        const publicHtml = renderToStaticMarkup(
            React.createElement(WebsiteRenderer, {
                document: doc,
                device: "desktop",
                mode: "public",
                liveData: { profile: { slug: "nha-hang-a" }, services: [], availabilities: [], assetsMap: {} }
            })
        );
        assert.ok(publicHtml.includes("Menu Quán"));
        assert.ok(publicHtml.includes("Đặt Bàn Ngay"));
        assert.ok(publicHtml.includes("Xác nhận đặt bàn"));

        const menuBlockHtml = renderToStaticMarkup(
            React.createElement(PublicMenuCatalogBlock, {
                slug: "nha-hang-a",
                initialOverrides: {
                    skipFetch: true,
                    menuData: { items: [{ id: "m1", name: "Phở Bò", price: 55000, availabilityStatus: "sold_out" }] }
                }
            })
        );
        assert.ok(menuBlockHtml.includes("Phở Bò"));
        assert.ok(menuBlockHtml.includes("Tạm hết"));
    });

    test("Reservation service & public wrappers call expected endpoints", () => {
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
            publicService.getPublicReservationOptions("nha-hang-a");
            publicService.createPublicReservation("nha-hang-a", { partySize: 4 });
            resvService.listReservations({ status: "pending", date: "2027-01-10", search: "An" });
            resvService.confirmReservation("r1");
            resvService.noShowReservation("r2");

            assert.equal(calls[0][1], "/public/nha-hang-a/reservation-options");
            assert.equal(calls[1][1], "/public/nha-hang-a/reservations");
            assert.equal(calls[2][1], "/restaurant/reservations");
            assert.equal(calls[3][1], "/restaurant/reservations/r1/confirm");
            assert.equal(calls[4][1], "/restaurant/reservations/r2/no-show");
        } finally {
            api.get = origGet;
            api.post = origPost;
            api.patch = origPatch;
        }
    });
} finally {
    await vite.close();
}

console.log(`\nP18_G4_RESERVATION_FRONTEND_SUMMARY: ${passed}/${total} PASS`);
if (passed !== total) {
    process.exit(1);
}
