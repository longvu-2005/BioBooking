import { FiChevronLeft, FiChevronRight, FiClock, FiUsers } from "react-icons/fi";
import {
    RESERVATION_STATUS_LABELS,
    addDaysToDateStr,
    enumerateDateRange,
    formatDateVi
} from "./reservationUtils";

const MODE_LABELS = {
    day: "Ngày",
    week: "Tuần",
    month: "Tháng"
};

function ReservationCalendarView({
    calendarMode,
    anchorDate,
    scheduleData,
    isLoading,
    errorMessage,
    onChangeMode,
    onChangeAnchorDate,
    onSelectReservation
}) {
    const range = scheduleData?.range || { startDate: anchorDate, endDate: anchorDate };
    const reservations = scheduleData?.reservations || [];

    const handleStep = (direction) => {
        if (calendarMode === "day") {
            onChangeAnchorDate(addDaysToDateStr(anchorDate, direction));
            return;
        }
        if (calendarMode === "week") {
            onChangeAnchorDate(addDaysToDateStr(anchorDate, direction * 7));
            return;
        }
        const [y, m] = anchorDate.split("-").map(Number);
        const nextMonth = new Date(Date.UTC(y, m - 1 + direction, 1));
        onChangeAnchorDate(nextMonth.toISOString().slice(0, 10));
    };

    const groupedByDate = new Map();
    for (const r of reservations) {
        if (!groupedByDate.has(r.reservationDate)) {
            groupedByDate.set(r.reservationDate, []);
        }
        groupedByDate.get(r.reservationDate).push(r);
    }

    const datesToRender = enumerateDateRange(range.startDate, range.endDate);

    return (
        <section className="dash-card">
            <div className="rest-cal-toolbar">
                <div className="rest-cal-modes" role="group" aria-label="Chế độ lịch">
                    {Object.entries(MODE_LABELS).map(([modeKey, label]) => (
                        <button
                            key={modeKey}
                            type="button"
                            className={`dash-btn dash-btn--sm ${
                                calendarMode === modeKey ? "dash-btn--primary" : "dash-btn--secondary"
                            }`}
                            onClick={() => onChangeMode(modeKey)}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="rest-cal-nav">
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => handleStep(-1)}
                        aria-label="Khoảng trước"
                    >
                        <FiChevronLeft />
                    </button>
                    <input
                        type="date"
                        className="menu-select"
                        value={anchorDate}
                        onChange={(e) => e.target.value && onChangeAnchorDate(e.target.value)}
                        aria-label="Chọn ngày xem lịch"
                    />
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => handleStep(1)}
                        aria-label="Khoảng sau"
                    >
                        <FiChevronRight />
                    </button>
                </div>

                <div className="rest-cal-range-label">
                    {range.startDate === range.endDate
                        ? formatDateVi(range.startDate)
                        : `${formatDateVi(range.startDate)} – ${formatDateVi(range.endDate)}`}
                </div>
            </div>

            {errorMessage && (
                <div className="dash-error-banner" role="alert" style={{ marginTop: "0.75rem" }}>
                    <span>{errorMessage}</span>
                </div>
            )}

            {isLoading ? (
                <p style={{ marginTop: "1rem" }}>Đang tải lịch đặt bàn...</p>
            ) : reservations.length === 0 ? (
                <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                    <p>Không có yêu cầu đặt bàn nào trong khoảng thời gian này.</p>
                </div>
            ) : (
                <div className={`rest-cal-grid rest-cal-grid--${calendarMode}`}>
                    {datesToRender.map((dateStr) => {
                        const dayItems = groupedByDate.get(dateStr) || [];
                        if (calendarMode === "month" && dayItems.length === 0) {
                            return (
                                <div key={dateStr} className="rest-cal-day rest-cal-day--empty">
                                    <div className="rest-cal-day__head">{formatDateVi(dateStr)}</div>
                                    <span className="rest-cal-empty-text">Trống</span>
                                </div>
                            );
                        }
                        return (
                            <div key={dateStr} className="rest-cal-day">
                                <div className="rest-cal-day__head">
                                    <span>{formatDateVi(dateStr)}</span>
                                    <span className="rest-cal-count">{dayItems.length} lượt</span>
                                </div>
                                {dayItems.length === 0 ? (
                                    <p className="rest-cal-empty-text">Chưa có đặt bàn</p>
                                ) : (
                                    <div className="rest-cal-items">
                                        {dayItems.map((r) => (
                                            <button
                                                key={r.reservationId}
                                                type="button"
                                                className={`rest-cal-item rest-cal-item--${r.status}`}
                                                onClick={() => onSelectReservation(r.reservationId)}
                                            >
                                                <div className="rest-cal-item__top">
                                                    <strong>
                                                        <FiClock /> {r.startTime} – {r.endTime}
                                                    </strong>
                                                    <span className={`rest-badge rest-badge--${r.status}`}>
                                                        {RESERVATION_STATUS_LABELS[r.status] || r.status}
                                                    </span>
                                                </div>
                                                <div className="rest-cal-item__meta">
                                                    <span>{r.customerName}</span>
                                                    <span>
                                                        <FiUsers /> {r.partySize} khách
                                                    </span>
                                                </div>
                                                <div className="rest-cal-item__tables">
                                                    {r.isHoldingTable ? (
                                                        r.assignedTables?.length > 0 ? (
                                                            <span>
                                                                Giữ bàn:{" "}
                                                                {r.assignedTables
                                                                    .map((t) => t.tableCode)
                                                                    .join(", ")}
                                                            </span>
                                                        ) : (
                                                            <span>Đang giữ bàn</span>
                                                        )
                                                    ) : (
                                                        <span className="rest-cal-nohold">
                                                            Chưa giữ bàn (chờ duyệt)
                                                        </span>
                                                    )}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}

export default ReservationCalendarView;
