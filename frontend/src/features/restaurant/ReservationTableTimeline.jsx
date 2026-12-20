import { FiClock, FiUsers } from "react-icons/fi";
import {
    TABLE_STATUS_LABELS,
    formatDateVi,
    minutesToTime,
    timeToMinutes
} from "./reservationUtils";

function computeDayWindow(availabilities = [], dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const match = availabilities.find((a) => Number(a.dayOfWeek) === dow);
    if (!match || match.isDayOff) {
        return { isDayOff: Boolean(match?.isDayOff), openMins: 8 * 60, closeMins: 22 * 60 };
    }
    const openMins = timeToMinutes(match.startTime);
    const closeMins = timeToMinutes(match.endTime);
    if (closeMins <= openMins) {
        return { isDayOff: false, openMins: 8 * 60, closeMins: 22 * 60 };
    }
    return { isDayOff: false, openMins, closeMins };
}

function computeFreeGaps(confirmedBlocks, openMins, closeMins) {
    const sorted = [...confirmedBlocks].sort((a, b) => a.startMins - b.startMins);
    const gaps = [];
    let cursor = openMins;

    for (const block of sorted) {
        if (block.startMins > cursor) {
            gaps.push({
                startTime: minutesToTime(cursor),
                endTime: minutesToTime(block.startMins)
            });
        }
        if (block.endMins > cursor) {
            cursor = block.endMins;
        }
    }

    if (cursor < closeMins) {
        gaps.push({
            startTime: minutesToTime(cursor),
            endTime: minutesToTime(closeMins)
        });
    }
    return gaps;
}

function ReservationTableTimeline({
    selectedDate,
    scheduleData,
    isLoading,
    errorMessage,
    onChangeDate,
    onSelectReservation
}) {
    const tables = scheduleData?.tables || [];
    const reservations = scheduleData?.reservations || [];
    const availabilities = scheduleData?.availabilities || [];

    const dayWindow = computeDayWindow(availabilities, selectedDate);
    const totalSpan = Math.max(60, dayWindow.closeMins - dayWindow.openMins);

    const confirmedByTable = new Map();
    const pendingRequests = [];

    for (const r of reservations) {
        if (r.isHoldingTable && r.status === "confirmed") {
            const startMins = timeToMinutes(r.startTime);
            const endMins = timeToMinutes(r.endTime);
            for (const tbl of r.assignedTables || []) {
                const key = String(tbl.id).toLowerCase();
                if (!confirmedByTable.has(key)) confirmedByTable.set(key, []);
                confirmedByTable.get(key).push({ ...r, startMins, endMins });
            }
        } else if (r.status === "pending") {
            pendingRequests.push(r);
        }
    }

    return (
        <section className="dash-card">
            <div className="rest-cal-toolbar">
                <div>
                    <h3 style={{ margin: 0, fontSize: "1rem" }}>
                        Tình trạng bàn ngày {formatDateVi(selectedDate)}
                    </h3>
                    <p className="rest-sub">
                        {dayWindow.isDayOff
                            ? "Ngày nghỉ theo lịch hoạt động."
                            : `Giờ mở cửa tham chiếu: ${minutesToTime(dayWindow.openMins)} – ${minutesToTime(dayWindow.closeMins)}`}
                    </p>
                </div>

                <input
                    type="date"
                    className="menu-select"
                    value={selectedDate}
                    onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                    aria-label="Chọn ngày xem tình trạng bàn"
                />
            </div>

            {errorMessage && (
                <div className="dash-error-banner" role="alert" style={{ marginTop: "0.75rem" }}>
                    <span>{errorMessage}</span>
                </div>
            )}

            {isLoading ? (
                <p style={{ marginTop: "1rem" }}>Đang tải tình trạng bàn...</p>
            ) : tables.length === 0 ? (
                <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                    <p>Cửa hàng chưa có bàn nào được cấu hình.</p>
                </div>
            ) : (
                <>
                    <div className="rest-timeline-legend">
                        <span className="rest-legend-item">
                            <span className="rest-legend-dot rest-legend-dot--confirmed" /> Đang giữ bàn (Confirmed)
                        </span>
                        <span className="rest-legend-item">
                            <span className="rest-legend-dot rest-legend-dot--free" /> Khoảng trống chưa có đơn Confirmed
                        </span>
                        <span className="rest-legend-item">
                            <span className="rest-legend-dot rest-legend-dot--unavailable" /> Bảo trì / Ngừng sử dụng
                        </span>
                    </div>

                    <div className="rest-timeline-scroll">
                        <div className="rest-timeline-board">
                            {tables.map((table) => {
                                const tableId = String(table.id).toLowerCase();
                                const isAvailableStatus = table.status === "active";
                                const blocks = (confirmedByTable.get(tableId) || []).sort(
                                    (a, b) => a.startMins - b.startMins
                                );
                                const freeGaps = isAvailableStatus
                                    ? computeFreeGaps(blocks, dayWindow.openMins, dayWindow.closeMins)
                                    : [];

                                return (
                                    <div
                                        key={tableId}
                                        className={`rest-timeline-lane ${
                                            !isAvailableStatus ? "is-unavailable" : ""
                                        }`}
                                    >
                                        <div className="rest-timeline-lane__meta">
                                            <div className="rest-timeline-lane__title">
                                                <strong>{table.tableCode}</strong>
                                                {table.tableName ? ` · ${table.tableName}` : ""}
                                            </div>
                                            <div className="rest-timeline-lane__sub">
                                                <span>
                                                    <FiUsers /> {table.capacity} chỗ
                                                </span>
                                                {table.areaName && <span>· {table.areaName}</span>}
                                                <span className={`rest-badge rest-badge--${table.status}`}>
                                                    {TABLE_STATUS_LABELS[table.status] || table.status}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="rest-timeline-lane__track-wrap">
                                            {!isAvailableStatus ? (
                                                <div className="rest-timeline-unavailable-msg">
                                                    Bàn không khả dụng ({TABLE_STATUS_LABELS[table.status] || table.status})
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="rest-timeline-track">
                                                        {blocks.map((b) => {
                                                            const clampedStart = Math.max(
                                                                dayWindow.openMins,
                                                                b.startMins
                                                            );
                                                            const clampedEnd = Math.min(
                                                                dayWindow.closeMins,
                                                                b.endMins
                                                            );
                                                            const leftPct =
                                                                ((clampedStart - dayWindow.openMins) / totalSpan) * 100;
                                                            const widthPct = Math.max(
                                                                6,
                                                                ((clampedEnd - clampedStart) / totalSpan) * 100
                                                            );

                                                            return (
                                                                <button
                                                                    key={b.reservationId}
                                                                    type="button"
                                                                    className="rest-timeline-block"
                                                                    style={{
                                                                        left: `${leftPct}%`,
                                                                        width: `${widthPct}%`
                                                                    }}
                                                                    title={`${b.startTime}–${b.endTime} · ${b.customerName} (${b.partySize} khách)`}
                                                                    onClick={() =>
                                                                        onSelectReservation(b.reservationId)
                                                                    }
                                                                >
                                                                    <span>
                                                                        {b.startTime}–{b.endTime}
                                                                    </span>
                                                                    <span>{b.customerName}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    <div className="rest-timeline-gaps">
                                                        {freeGaps.length > 0 ? (
                                                            <span>
                                                                Khoảng chưa giữ:{" "}
                                                                {freeGaps
                                                                    .map((g) => `${g.startTime}–${g.endTime}`)
                                                                    .join(", ")}
                                                            </span>
                                                        ) : (
                                                            <span>Đã kín toàn bộ khung giờ mở cửa</span>
                                                        )}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {pendingRequests.length > 0 && (
                        <div className="rest-pending-strip">
                            <h4>
                                Yêu cầu chờ duyệt trong ngày ({pendingRequests.length}) — Chưa giữ bàn
                            </h4>
                            <div className="rest-pending-chips">
                                {pendingRequests.map((p) => (
                                    <button
                                        key={p.reservationId}
                                        type="button"
                                        className="rest-pending-chip"
                                        onClick={() => onSelectReservation(p.reservationId)}
                                    >
                                        <FiClock /> {p.startTime}–{p.endTime} · {p.customerName} ({p.partySize}{" "}
                                        khách)
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}

export default ReservationTableTimeline;
