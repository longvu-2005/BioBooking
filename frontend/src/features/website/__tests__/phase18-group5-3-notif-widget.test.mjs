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

const { AuthContext } = await vite.ssrLoadModule("/src/context/authContextObject.js");
const { default: Header } = await vite.ssrLoadModule("/src/layouts/components/Header.jsx");
const { default: PublicTableReservationWidget } = await vite.ssrLoadModule(
    "/src/features/public/PublicTableReservationWidget.jsx"
);
const { buildPublicReservationTimeSlots } = await vite.ssrLoadModule(
    "/src/features/public/publicReservationUtils.js"
);

let passed = 0;
function test(name, fn) {
    try {
        fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

function renderHeader(authVal, initialOverrides) {
    return renderToStaticMarkup(
        React.createElement(
            MemoryRouter,
            null,
            React.createElement(
                AuthContext.Provider,
                { value: authVal },
                React.createElement(Header, {
                    pageTitle: "Dashboard",
                    onOpenMobileMenu: () => {},
                    onLogout: () => {},
                    initialOverrides
                })
            )
        )
    );
}

try {
    test("1. Header Notification UI: Spa/Salon vs Restaurant filtering, status badge, loading, empty, error", () => {
        const spaHtml = renderHeader(
            { user: { id: "u1", role: "owner" }, profile: { businessType: "spa_salon", enabledModules: ["service_booking"] } },
            {
                skipFetch: true,
                notifOpen: true,
                notifications: [
                    { id: "b1", entityType: "booking", status: "pending", title: "Lịch hẹn mới từ Lan", message: "Gội đầu", createdAt: "2026-12-20T03:00:00Z" },
                    { id: "r1", entityType: "table_reservation", status: "pending", title: "Đặt bàn sai loại", message: "4 khách", createdAt: "2026-12-20T03:00:00Z" }
                ]
            }
        );
        assert.ok(spaHtml.includes("Lịch hẹn mới từ Lan"));
        assert.ok(!spaHtml.includes("Đặt bàn sai loại"));

        const restHtml = renderHeader(
            { user: { id: "u2", role: "owner" }, profile: { businessType: "restaurant", enabledModules: ["menu_catalog", "table_reservation"] } },
            {
                skipFetch: true,
                notifOpen: true,
                notifications: [
                    { id: "b1", entityType: "booking", status: "pending", title: "Booking Spa sai loại", message: "Gội đầu", createdAt: "2026-12-20T03:00:00Z" },
                    { id: "resv:123:pending", reservationId: "123", entityType: "table_reservation", status: "pending", title: "Yêu cầu đặt bàn mới từ An", message: "4 khách · 2026-12-21 lúc 18:00", targetUrl: "/dashboard/reservations?reservationId=123", createdAt: "2026-12-20T03:00:00Z" }
                ]
            }
        );
        assert.ok(restHtml.includes("Yêu cầu đặt bàn mới từ An"));
        assert.ok(restHtml.includes("Chờ duyệt"));
        assert.ok(!restHtml.includes("Booking Spa sai loại"));

        const loadingHtml = renderHeader(
            { user: { id: "u2", role: "owner" }, profile: { businessType: "restaurant", enabledModules: ["table_reservation"] } },
            { skipFetch: true, notifOpen: true, isNotifLoading: true }
        );
        assert.ok(loadingHtml.includes("Đang tải thông báo..."));

        const errorHtml = renderHeader(
            { user: { id: "u2", role: "owner" }, profile: { businessType: "restaurant", enabledModules: ["table_reservation"] } },
            { skipFetch: true, notifOpen: true, notifError: "Không thể tải thông báo." }
        );
        assert.ok(errorHtml.includes("Không thể tải thông báo."));
        assert.ok(errorHtml.includes("Thử lại"));

        const emptyHtml = renderHeader(
            { user: { id: "u2", role: "owner" }, profile: { businessType: "restaurant", enabledModules: ["table_reservation"] } },
            { skipFetch: true, notifOpen: true, notifications: [] }
        );
        assert.ok(emptyHtml.includes("Chưa có thông báo nào"));
    });

    test("2. PublicTableReservationWidget: ApprovalMode, opening hours, closed days, past date, slots, double submit & errors", () => {
        const availabilities = [
            { dayOfWeek: 1, startTime: "09:00", endTime: "22:00", isDayOff: false },
            { dayOfWeek: 0, startTime: "09:00", endTime: "22:00", isDayOff: true }
        ];

        const autoHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "pho-nha",
                initialOverrides: {
                    skipFetch: true,
                    reservationDate: "2027-01-11", // Monday
                    options: {
                        settings: { approvalMode: "AUTO_APPROVE", maxPartySize: 10, defaultDiningMinutes: 90 },
                        availabilities,
                        areas: ["Tầng 1"]
                    }
                }
            })
        );
        assert.ok(autoHtml.includes("Xác nhận tự động"));
        assert.ok(autoHtml.includes("Đặt bàn &amp; Xác nhận ngay"));
        assert.ok(autoHtml.includes("09:00 – 22:00"));
        assert.ok(autoHtml.includes("Chủ nhật"));
        assert.ok(autoHtml.includes("90 phút"));

        const manualHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "pho-nha",
                initialOverrides: {
                    skipFetch: true,
                    reservationDate: "2027-01-11",
                    options: {
                        settings: { approvalMode: "MANUAL_APPROVAL", maxPartySize: 10, defaultDiningMinutes: 90 },
                        availabilities,
                        areas: []
                    }
                }
            })
        );
        assert.ok(manualHtml.includes("Duyệt thủ công"));
        assert.ok(manualHtml.includes("Gửi yêu cầu đặt bàn"));

        // Closed day (Sunday 2027-01-10)
        const closedHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "pho-nha",
                initialOverrides: {
                    skipFetch: true,
                    reservationDate: "2027-01-10",
                    options: { settings: { approvalMode: "AUTO_APPROVE" }, availabilities }
                }
            })
        );
        assert.ok(closedHtml.includes("Cửa hàng nghỉ vào ngày đã chọn"));
        assert.ok(closedHtml.includes("disabled"));

        // Past date
        const pastHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "pho-nha",
                initialOverrides: {
                    skipFetch: true,
                    reservationDate: "2020-01-01",
                    options: { settings: { approvalMode: "AUTO_APPROVE" }, availabilities }
                }
            })
        );
        assert.ok(pastHtml.includes("Không thể đặt bàn cho ngày trong quá khứ"));

        // Double submit guard
        const submittingHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "pho-nha",
                initialOverrides: {
                    skipFetch: true,
                    isSubmitting: true,
                    reservationDate: "2027-01-11",
                    options: { settings: { approvalMode: "AUTO_APPROVE" }, availabilities }
                }
            })
        );
        assert.ok(submittingHtml.includes("Đang gửi yêu cầu..."));

        // Options error + retry
        const optErrHtml = renderToStaticMarkup(
            React.createElement(PublicTableReservationWidget, {
                slug: "pho-nha",
                initialOverrides: {
                    skipFetch: true,
                    optionsError: "Không thể tải thông tin giờ hoạt động của cửa hàng."
                }
            })
        );
        assert.ok(optErrHtml.includes("Không thể tải thông tin giờ hoạt động của cửa hàng."));
        assert.ok(optErrHtml.includes("Thử lại"));

        // Slot builder marks past times today as unavailable
        const slotCheck = buildPublicReservationTimeSlots({
            availabilities,
            reservationDate: "2026-12-21",
            defaultDiningMinutes: 90,
            nowInVn: { dateStr: "2026-12-21", minutesOfDay: 12 * 60 }
        });
        assert.equal(slotCheck.slots.find((s) => s.time === "11:30").available, false);
        assert.equal(slotCheck.slots.find((s) => s.time === "12:30").available, true);
        assert.equal(slotCheck.slots.some((s) => s.time === "21:00"), false); // 21:00 + 90m > 22:00
    });
} finally {
    await vite.close();
}

console.log(`\nP18_G5_3_FRONTEND_SUMMARY: ${passed}/2 PASS`);
