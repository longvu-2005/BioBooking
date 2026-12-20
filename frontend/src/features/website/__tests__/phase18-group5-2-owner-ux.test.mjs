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

const { default: api } = await vite.ssrLoadModule("/src/services/api.js");
const tableReservationService = await vite.ssrLoadModule("/src/services/tableReservationService.js");
const { default: RestaurantReservationManagementPage } = await vite.ssrLoadModule(
    "/src/features/restaurant/RestaurantReservationManagementPage.jsx"
);
const { default: ReservationDetailModal } = await vite.ssrLoadModule(
    "/src/features/restaurant/ReservationDetailModal.jsx"
);
const { default: ReservationCalendarView } = await vite.ssrLoadModule(
    "/src/features/restaurant/ReservationCalendarView.jsx"
);
const { default: ReservationTableTimeline } = await vite.ssrLoadModule(
    "/src/features/restaurant/ReservationTableTimeline.jsx"
);
const { getCalendarRange } = await vite.ssrLoadModule(
    "/src/features/restaurant/reservationUtils.js"
);

let passed = 0;
async function test(name, fn) {
    try {
        await fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

try {

test("1. Reservation List: loading, empty, error, counts, pagination, and reservation metadata", () => {
    const loadingHtml = renderToStaticMarkup(
        React.createElement(RestaurantReservationManagementPage, {
            initialOverrides: { skipFetch: true, isLoading: true }
        })
    );
    assert.ok(loadingHtml.includes("Đang tải danh sách đặt bàn..."));

    const emptyHtml = renderToStaticMarkup(
        React.createElement(RestaurantReservationManagementPage, {
            initialOverrides: { skipFetch: true, isLoading: false, reservations: [] }
        })
    );
    assert.ok(emptyHtml.includes("Chưa có yêu cầu đặt bàn nào phù hợp bộ lọc hiện tại."));

    const listHtml = renderToStaticMarkup(
        React.createElement(RestaurantReservationManagementPage, {
            initialOverrides: {
                skipFetch: true,
                isLoading: false,
                errorMessage: "Lỗi tải tạm thời",
                counts: { pending: 3, confirmed: 5, completed: 2, cancelled: 1, rejected: 1, noShow: 0 },
                pagination: { page: 2, limit: 20, total: 45, totalPages: 3 },
                reservations: [
                    {
                        id: "abcd1234-1111-4111-8111-111111111111",
                        customerName: "Nguyễn Văn A",
                        customerPhone: "0901234567",
                        reservationDate: "2026-12-21",
                        startTime: "18:00",
                        endTime: "19:30",
                        partySize: 4,
                        status: "confirmed",
                        ownerNote: "Khách VIP",
                        assignedTables: [{ id: "t1", tableCode: "B01", capacity: 4 }],
                        createdAt: "2026-12-20T03:00:00Z"
                    }
                ]
            }
        })
    );
    assert.ok(listHtml.includes("#ABCD1234"));
    assert.ok(listHtml.includes("Nguyễn Văn A"));
    assert.ok(listHtml.includes("B01 (4 chỗ)"));
    assert.ok(listHtml.includes("Khách VIP"));
    assert.ok(listHtml.includes("Trang 2 / 3"));
    assert.ok(listHtml.includes("Tổng 45 lượt"));
    assert.ok(listHtml.includes("Chờ duyệt: 3"));
    assert.ok(listHtml.includes("Hôm nay"));
    assert.ok(listHtml.includes("Đặt lại bộ lọc"));
    assert.ok(listHtml.includes("Lỗi tải tạm thời"));
});

test("2. Detail Modal: displays timestamps/notes, OwnerNote, state-specific actions, busy & 409 error", () => {
    const pendingHtml = renderToStaticMarkup(
        React.createElement(ReservationDetailModal, {
            reservation: {
                id: "abcd1234-1111-4111-8111-111111111111",
                customerName: "Trần Bình",
                customerPhone: "0902222222",
                customerEmail: "binh@example.com",
                reservationDate: "2026-12-21",
                startTime: "18:00",
                endTime: "19:30",
                durationMinutes: 90,
                partySize: 2,
                areaPreference: "Sân vườn",
                customerNote: "Bàn yên tĩnh",
                ownerNote: "Chờ xác nhận",
                status: "pending",
                createdAt: "2026-12-20T02:00:00Z"
            },
            errorMessage: "Không còn bàn phù hợp để xác nhận yêu cầu đặt bàn này.",
            isBusy: true,
            onClose: () => {},
            onAction: () => {}
        })
    );
    assert.ok(pendingHtml.includes("#ABCD1234"));
    assert.ok(pendingHtml.includes("binh@example.com"));
    assert.ok(pendingHtml.includes("Sân vườn"));
    assert.ok(pendingHtml.includes("Bàn yên tĩnh"));
    assert.ok(pendingHtml.includes("Ghi chú vận hành (OwnerNote"));
    assert.ok(pendingHtml.includes("Đang xử lý..."));
    assert.ok(pendingHtml.includes("Từ chối"));
    assert.ok(pendingHtml.includes("Không còn bàn phù hợp"));

    const completedHtml = renderToStaticMarkup(
        React.createElement(ReservationDetailModal, {
            reservation: {
                id: "ffff9999-1111-4111-8111-111111111111",
                customerName: "Lê Chi",
                customerPhone: "0903333333",
                reservationDate: "2026-12-20",
                startTime: "12:00",
                endTime: "13:30",
                partySize: 2,
                status: "completed",
                confirmedAt: "2026-12-20T01:00:00Z"
            },
            onClose: () => {},
            onAction: () => {}
        })
    );
    assert.ok(completedHtml.includes("Xác nhận lúc:"));
    assert.ok(!completedHtml.includes("Ghi chú vận hành (OwnerNote"));
});

test("3. Calendar View: day/week/month range calculation, confirmed vs pending, loading & empty states", () => {
    assert.deepEqual(getCalendarRange("2026-12-23", "day"), { startDate: "2026-12-23", endDate: "2026-12-23" });
    assert.deepEqual(getCalendarRange("2026-12-23", "week"), { startDate: "2026-12-21", endDate: "2026-12-27" });
    assert.deepEqual(getCalendarRange("2026-12-23", "month"), { startDate: "2026-12-01", endDate: "2026-12-31" });

    const calHtml = renderToStaticMarkup(
        React.createElement(ReservationCalendarView, {
            calendarMode: "week",
            anchorDate: "2026-12-21",
            isLoading: false,
            scheduleData: {
                range: { startDate: "2026-12-21", endDate: "2026-12-27", days: 7 },
                reservations: [
                    {
                        reservationId: "r1",
                        customerName: "Nguyễn An",
                        partySize: 4,
                        reservationDate: "2026-12-21",
                        startTime: "18:00",
                        endTime: "19:30",
                        status: "confirmed",
                        isHoldingTable: true,
                        assignedTables: [{ id: "t1", tableCode: "B01" }]
                    },
                    {
                        reservationId: "r2",
                        customerName: "Trần Bình",
                        partySize: 2,
                        reservationDate: "2026-12-22",
                        startTime: "19:00",
                        endTime: "20:30",
                        status: "pending",
                        isHoldingTable: false,
                        assignedTables: []
                    }
                ]
            },
            onChangeMode: () => {},
            onChangeAnchorDate: () => {},
            onSelectReservation: () => {}
        })
    );
    assert.ok(calHtml.includes("Giữ bàn: B01"));
    assert.ok(calHtml.includes("Chưa giữ bàn (chờ duyệt)"));
    assert.ok(calHtml.includes("Nguyễn An"));
    assert.ok(calHtml.includes("Trần Bình"));
});

test("4. Table Timeline: confirmed holds table, pending separate, maintenance/inactive, adjacent reservations & gaps", () => {
    const timelineHtml = renderToStaticMarkup(
        React.createElement(ReservationTableTimeline, {
            selectedDate: "2026-12-21",
            isLoading: false,
            scheduleData: {
                tables: [
                    { id: "t1", tableCode: "B01", tableName: "Cửa sổ", areaName: "Tầng 1", capacity: 4, status: "active" },
                    { id: "t2", tableCode: "B02", tableName: "Góc", areaName: "Tầng 1", capacity: 4, status: "maintenance" },
                    { id: "t3", tableCode: "B03", tableName: "Kho", areaName: "Tầng 2", capacity: 6, status: "inactive" }
                ],
                availabilities: [
                    { dayOfWeek: 1, startTime: "09:00", endTime: "22:00", isDayOff: false }
                ],
                reservations: [
                    {
                        reservationId: "r1",
                        customerName: "Khách Sớm",
                        partySize: 4,
                        reservationDate: "2026-12-21",
                        startTime: "17:00",
                        endTime: "18:30",
                        status: "confirmed",
                        isHoldingTable: true,
                        assignedTables: [{ id: "t1", tableCode: "B01" }]
                    },
                    {
                        reservationId: "r2",
                        customerName: "Khách Liền Kề",
                        partySize: 2,
                        reservationDate: "2026-12-21",
                        startTime: "18:30",
                        endTime: "20:00",
                        status: "confirmed",
                        isHoldingTable: true,
                        assignedTables: [{ id: "t1", tableCode: "B01" }]
                    },
                    {
                        reservationId: "r3",
                        customerName: "Khách Chờ Duyệt",
                        partySize: 2,
                        reservationDate: "2026-12-21",
                        startTime: "19:00",
                        endTime: "20:30",
                        status: "pending",
                        isHoldingTable: false,
                        assignedTables: []
                    }
                ]
            },
            onChangeDate: () => {},
            onSelectReservation: () => {}
        })
    );
    assert.ok(timelineHtml.includes("17:00–18:30"));
    assert.ok(timelineHtml.includes("18:30–20:00"));
    assert.ok(timelineHtml.includes("09:00–17:00, 20:00–22:00"));
    assert.ok(timelineHtml.includes("Bàn không khả dụng (Đang bảo trì)"));
    assert.ok(timelineHtml.includes("Bàn không khả dụng (Ngừng sử dụng)"));
    assert.ok(timelineHtml.includes("Yêu cầu chờ duyệt trong ngày (1) — Chưa giữ bàn"));
});

await test("5. Service wrappers pass pagination and schedule params", async () => {
    const calls = [];
    const origGet = api.get;
    api.get = async (url, cfg) => {
        calls.push({ url, params: cfg?.params });
        return { data: { success: true, data: {} } };
    };
    try {
        await tableReservationService.listReservations({ status: "pending", page: 2, limit: 20 });
        await tableReservationService.getReservationSchedule({ startDate: "2026-12-21", endDate: "2026-12-27" });
        assert.equal(calls[0].url, "/restaurant/reservations");
        assert.deepEqual(calls[0].params, { status: "pending", page: 2, limit: 20 });
        assert.equal(calls[1].url, "/restaurant/reservations/schedule");
        assert.deepEqual(calls[1].params, { startDate: "2026-12-21", endDate: "2026-12-27" });
    } finally {
        api.get = origGet;
    }
});

} finally {
    await vite.close();
}

console.log(`\nP18_G5_2_FRONTEND_SUMMARY: ${passed}/5 PASS`);
