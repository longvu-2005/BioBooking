import { useCallback, useEffect, useRef, useState } from "react";
import {
    FiAlertCircle,
    FiCalendar,
    FiCheck,
    FiCheckCircle,
    FiClock,
    FiGrid,
    FiList,
    FiRefreshCw,
    FiSearch,
    FiSlash,
    FiUsers,
    FiX
} from "react-icons/fi";
import { getRestaurantSettings } from "../../services/restaurantService";
import {
    cancelReservation,
    completeReservation,
    confirmReservation,
    getReservationById,
    getReservationSchedule,
    listReservations,
    noShowReservation,
    rejectReservation
} from "../../services/tableReservationService";
import ReservationCalendarView from "./ReservationCalendarView";
import ReservationDetailModal from "./ReservationDetailModal";
import ReservationTableTimeline from "./ReservationTableTimeline";
import {
    RESERVATION_STATUS_LABELS,
    formatDateTimeVi,
    formatDateVi,
    formatReservationCode,
    getCalendarRange,
    getTodayInHoChiMinh
} from "./reservationUtils";
import "./RestaurantManagement.css";

const DEFAULT_PAGINATION = { page: 1, limit: 20, total: 0, totalPages: 0 };
const DEFAULT_COUNTS = {
    pending: 0,
    confirmed: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
    noShow: 0
};

const ACTION_MAP = {
    confirm: confirmReservation,
    reject: rejectReservation,
    cancel: cancelReservation,
    complete: completeReservation,
    no_show: noShowReservation
};

const ACTION_SUCCESS_MESSAGES = {
    confirm: "Đã xác nhận yêu cầu đặt bàn và phân bổ bàn.",
    reject: "Đã từ chối yêu cầu đặt bàn.",
    cancel: "Đã hủy đặt bàn.",
    complete: "Đã hoàn thành lượt đặt bàn.",
    no_show: "Đã đánh dấu khách không đến (no-show)."
};

function RestaurantReservationManagementPage({ initialOverrides = null }) {
    const [activeView, setActiveView] = useState(initialOverrides?.activeView || "list");
    const [reservations, setReservations] = useState(initialOverrides?.reservations || []);
    const [pagination, setPagination] = useState(
        initialOverrides?.pagination || DEFAULT_PAGINATION
    );
    const [counts, setCounts] = useState(initialOverrides?.counts || DEFAULT_COUNTS);
    const [approvalMode, setApprovalMode] = useState(
        initialOverrides?.approvalMode || "MANUAL_APPROVAL"
    );

    const [isLoading, setIsLoading] = useState(
        initialOverrides?.isLoading !== undefined ? initialOverrides.isLoading : true
    );
    const [errorMessage, setErrorMessage] = useState(initialOverrides?.errorMessage || "");
    const [successMessage, setSuccessMessage] = useState(initialOverrides?.successMessage || "");
    const [isBusy, setIsBusy] = useState(false);

    const [statusFilter, setStatusFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);

    const [calendarMode, setCalendarMode] = useState(initialOverrides?.calendarMode || "day");
    const [anchorDate, setAnchorDate] = useState(
        initialOverrides?.anchorDate || getTodayInHoChiMinh()
    );
    const [scheduleData, setScheduleData] = useState(initialOverrides?.scheduleData || null);
    const [isScheduleLoading, setIsScheduleLoading] = useState(
        initialOverrides?.isScheduleLoading || false
    );
    const [scheduleError, setScheduleError] = useState(initialOverrides?.scheduleError || "");

    const [selectedReservation, setSelectedReservation] = useState(
        initialOverrides?.selectedReservation || null
    );
    const [isDetailLoading, setIsDetailLoading] = useState(false);
    const [modalError, setModalError] = useState(initialOverrides?.modalError || "");
    const [reloadKey, setReloadKey] = useState(0);

    const listRequestIdRef = useRef(0);
    const scheduleRequestIdRef = useRef(0);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
            setPage(1);
        }, 250);
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;
        const reqId = listRequestIdRef.current + 1;
        listRequestIdRef.current = reqId;
        const controller = new AbortController();

        (async () => {
            await Promise.resolve();
            if (controller.signal.aborted || reqId !== listRequestIdRef.current) return;
            setIsLoading(true);
            try {
                const [resvRes, settingsRes] = await Promise.all([
                    listReservations(
                        {
                            status: statusFilter,
                            date: dateFilter,
                            search: debouncedSearch,
                            page,
                            limit: 20
                        },
                        controller.signal
                    ),
                    getRestaurantSettings(controller.signal)
                ]);
                if (controller.signal.aborted || reqId !== listRequestIdRef.current) return;
                const payload = resvRes?.data || {};
                setReservations(payload.reservations || []);
                setPagination(payload.pagination || DEFAULT_PAGINATION);
                setCounts(payload.counts || DEFAULT_COUNTS);
                if (settingsRes?.data?.settings?.approvalMode) {
                    setApprovalMode(settingsRes.data.settings.approvalMode);
                }
                setErrorMessage("");
            } catch (err) {
                if (
                    err.name === "CanceledError" ||
                    err.code === "ERR_CANCELED" ||
                    controller.signal.aborted ||
                    reqId !== listRequestIdRef.current
                ) {
                    return;
                }
                setErrorMessage(
                    err.response?.data?.message || "Không thể tải danh sách đặt bàn."
                );
            } finally {
                if (!controller.signal.aborted && reqId === listRequestIdRef.current) {
                    setIsLoading(false);
                }
            }
        })();

        return () => controller.abort();
    }, [
        statusFilter,
        dateFilter,
        debouncedSearch,
        page,
        reloadKey,
        initialOverrides?.skipFetch
    ]);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;
        if (activeView !== "calendar" && activeView !== "timeline") return undefined;

        const reqId = scheduleRequestIdRef.current + 1;
        scheduleRequestIdRef.current = reqId;
        const controller = new AbortController();

        const effectiveMode = activeView === "timeline" ? "day" : calendarMode;
        const range = getCalendarRange(anchorDate, effectiveMode);

        (async () => {
            await Promise.resolve();
            if (controller.signal.aborted || reqId !== scheduleRequestIdRef.current) return;
            setIsScheduleLoading(true);
            setScheduleError("");
            setScheduleData(null);
            try {
                const res = await getReservationSchedule(range, controller.signal);
                if (controller.signal.aborted || reqId !== scheduleRequestIdRef.current) return;
                setScheduleData(res?.data || null);
            } catch (err) {
                if (
                    err.name === "CanceledError" ||
                    err.code === "ERR_CANCELED" ||
                    controller.signal.aborted ||
                    reqId !== scheduleRequestIdRef.current
                ) {
                    return;
                }
                setScheduleError(
                    err.response?.data?.message || "Không thể tải lịch đặt bàn."
                );
            } finally {
                if (!controller.signal.aborted && reqId === scheduleRequestIdRef.current) {
                    setIsScheduleLoading(false);
                }
            }
        })();

        return () => controller.abort();
    }, [activeView, calendarMode, anchorDate, reloadKey, initialOverrides?.skipFetch]);

    const handleOpenDetailById = useCallback(async (reservationId) => {
        if (!reservationId) return;
        setModalError("");
        setIsDetailLoading(true);
        try {
            const res = await getReservationById(reservationId);
            setSelectedReservation(res?.data?.reservation || null);
        } catch (err) {
            setSelectedReservation(null);
            setErrorMessage(
                err.response?.data?.message ||
                    "Không tìm thấy lượt đặt bàn hoặc bạn không có quyền xem lượt đặt bàn này."
            );
        } finally {
            setIsDetailLoading(false);
        }
    }, []);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;

        const openFromUrl = () => {
            if (typeof window === "undefined") return;
            const params = new URLSearchParams(window.location.search);
            const resvId = params.get("reservationId");
            if (resvId) {
                handleOpenDetailById(resvId);
            }
        };

        openFromUrl();

        const handleDeepLinkEvent = (event) => {
            const resvId = event?.detail?.reservationId;
            if (resvId) {
                handleOpenDetailById(resvId);
            }
        };

        window.addEventListener("popstate", openFromUrl);
        window.addEventListener("longbio:reservation-deeplink", handleDeepLinkEvent);
        return () => {
            window.removeEventListener("popstate", openFromUrl);
            window.removeEventListener("longbio:reservation-deeplink", handleDeepLinkEvent);
        };
    }, [handleOpenDetailById, initialOverrides?.skipFetch]);

    const handleAction = async (actionKey, id, ownerNote = "") => {
        const fn = ACTION_MAP[actionKey];
        if (!fn || isBusy) return;

        setIsBusy(true);
        setErrorMessage("");
        setModalError("");
        setSuccessMessage("");
        try {
            const res = await fn(id, ownerNote);
            const updated = res?.data?.reservation;
            if (updated && selectedReservation?.id === id) {
                setSelectedReservation(updated);
            }
            setSuccessMessage(ACTION_SUCCESS_MESSAGES[actionKey] || "Đã cập nhật đặt bàn.");
            setReloadKey((k) => k + 1);
        } catch (err) {
            const msg =
                err.response?.data?.message || "Không thể cập nhật trạng thái đặt bàn.";
            if (selectedReservation?.id === id) {
                setModalError(msg);
            } else {
                setErrorMessage(msg);
            }
            if (err.response?.status === 409) {
                setReloadKey((k) => k + 1);
            }
        } finally {
            setIsBusy(false);
        }
    };

    const handleResetFilters = () => {
        setStatusFilter("all");
        setDateFilter("");
        setSearchQuery("");
        setDebouncedSearch("");
        setPage(1);
    };

    const todayStr = getTodayInHoChiMinh();

    return (
        <div className="rest-page">
            <div className="rest-header">
                <div>
                    <h2 className="rest-title">Quản lý đặt bàn</h2>
                    <p className="rest-sub">
                        Chế độ duyệt hiện tại:{" "}
                        <strong>
                            {approvalMode === "AUTO_APPROVE"
                                ? "Tự động xác nhận (AUTO_APPROVE)"
                                : "Duyệt thủ công (MANUAL_APPROVAL)"}
                        </strong>
                    </p>
                </div>

                <div className="rest-view-tabs" role="tablist" aria-label="Chế độ xem đặt bàn">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeView === "list"}
                        className={`dash-btn dash-btn--sm ${
                            activeView === "list" ? "dash-btn--primary" : "dash-btn--secondary"
                        }`}
                        onClick={() => setActiveView("list")}
                    >
                        <FiList /> Danh sách
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeView === "calendar"}
                        className={`dash-btn dash-btn--sm ${
                            activeView === "calendar" ? "dash-btn--primary" : "dash-btn--secondary"
                        }`}
                        onClick={() => setActiveView("calendar")}
                    >
                        <FiCalendar /> Lịch đặt bàn
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeView === "timeline"}
                        className={`dash-btn dash-btn--sm ${
                            activeView === "timeline" ? "dash-btn--primary" : "dash-btn--secondary"
                        }`}
                        onClick={() => setActiveView("timeline")}
                    >
                        <FiGrid /> Tình trạng bàn
                    </button>
                </div>
            </div>

            <div className="rest-counts-strip">
                <span className="rest-count-pill rest-badge--pending">
                    Chờ duyệt: {counts.pending}
                </span>
                <span className="rest-count-pill rest-badge--confirmed">
                    Đã xác nhận: {counts.confirmed}
                </span>
                <span className="rest-count-pill rest-badge--completed">
                    Hoàn thành: {counts.completed}
                </span>
                <span className="rest-count-pill rest-badge--cancelled">
                    Đã hủy: {counts.cancelled}
                </span>
                <span className="rest-count-pill rest-badge--rejected">
                    Từ chối: {counts.rejected}
                </span>
                <span className="rest-count-pill rest-badge--no_show">
                    No-show: {counts.noShow}
                </span>
            </div>

            {successMessage && (
                <div className="dash-success-banner" role="status">
                    <FiCheckCircle />
                    <span>{successMessage}</span>
                </div>
            )}

            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    <button
                        type="button"
                        className="dash-btn dash-btn--secondary dash-btn--sm"
                        onClick={() => setReloadKey((k) => k + 1)}
                    >
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            )}

            {activeView === "list" && (
                <section className="dash-card">
                    <div className="menu-toolbar">
                        <div className="menu-filters">
                            <div className="menu-search-box">
                                <FiSearch />
                                <input
                                    type="search"
                                    placeholder="Tìm tên hoặc SĐT khách..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    aria-label="Tìm khách đặt bàn"
                                />
                            </div>

                            <input
                                type="date"
                                className="menu-select"
                                value={dateFilter}
                                onChange={(e) => {
                                    setDateFilter(e.target.value);
                                    setPage(1);
                                }}
                                aria-label="Lọc theo ngày đặt bàn"
                            />

                            <select
                                className="menu-select"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(1);
                                }}
                                aria-label="Lọc theo trạng thái đặt bàn"
                            >
                                <option value="all">Tất cả trạng thái</option>
                                {Object.entries(RESERVATION_STATUS_LABELS).map(([val, label]) => (
                                    <option key={val} value={val}>
                                        {label}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                className={`dash-btn dash-btn--sm ${
                                    dateFilter === todayStr
                                        ? "dash-btn--primary"
                                        : "dash-btn--secondary"
                                }`}
                                onClick={() => {
                                    setDateFilter((prev) => (prev === todayStr ? "" : todayStr));
                                    setPage(1);
                                }}
                            >
                                Hôm nay
                            </button>

                            <button
                                type="button"
                                className={`dash-btn dash-btn--sm ${
                                    statusFilter === "pending"
                                        ? "dash-btn--primary"
                                        : "dash-btn--secondary"
                                }`}
                                onClick={() => {
                                    setStatusFilter((prev) =>
                                        prev === "pending" ? "all" : "pending"
                                    );
                                    setPage(1);
                                }}
                            >
                                Chờ duyệt ({counts.pending})
                            </button>

                            <button
                                type="button"
                                className="wb-btn-secondary wb-btn-sm"
                                onClick={handleResetFilters}
                            >
                                Đặt lại bộ lọc
                            </button>
                        </div>
                    </div>

                    {isLoading ? (
                        <p style={{ marginTop: "1rem" }}>Đang tải danh sách đặt bàn...</p>
                    ) : reservations.length === 0 ? (
                        <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                            <p>Chưa có yêu cầu đặt bàn nào phù hợp bộ lọc hiện tại.</p>
                        </div>
                    ) : (
                        <>
                            <div className="menu-cat-list" style={{ marginTop: "1rem" }}>
                                {reservations.map((r) => (
                                    <article key={r.id} className="menu-cat-row rest-resv-card">
                                        <div className="menu-cat-meta">
                                            <div className="menu-item-title-row">
                                                <span className="rest-resv-code">
                                                    {formatReservationCode(r.id)}
                                                </span>
                                                <h4>
                                                    {r.customerName} · {r.customerPhone}
                                                </h4>
                                                <span className={`rest-badge rest-badge--${r.status}`}>
                                                    {RESERVATION_STATUS_LABELS[r.status] || r.status}
                                                </span>
                                            </div>
                                            <p>
                                                <FiCalendar /> {formatDateVi(r.reservationDate)} (
                                                {r.startTime} – {r.endTime}) · <FiUsers />{" "}
                                                {r.partySize} khách
                                                {r.areaPreference ? ` · Khu vực: ${r.areaPreference}` : ""}
                                            </p>
                                            {r.assignedTables?.length > 0 && (
                                                <p>
                                                    <strong>Bàn đã gán:</strong>{" "}
                                                    {r.assignedTables
                                                        .map((t) => `${t.tableCode} (${t.capacity} chỗ)`)
                                                        .join(", ")}
                                                </p>
                                            )}
                                            {r.customerNote && <p>Ghi chú khách: {r.customerNote}</p>}
                                            {r.ownerNote && <p>Ghi chú cửa hàng: {r.ownerNote}</p>}
                                            {r.createdAt && (
                                                <p className="rest-resv-created">
                                                    <FiClock /> Tạo lúc: {formatDateTimeVi(r.createdAt)}
                                                </p>
                                            )}
                                        </div>

                                        <div className="menu-item-actions">
                                            <button
                                                type="button"
                                                className="wb-btn-secondary wb-btn-sm"
                                                onClick={() => {
                                                    setModalError("");
                                                    setSelectedReservation(r);
                                                }}
                                            >
                                                Chi tiết
                                            </button>
                                            {r.status === "pending" && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="dash-btn dash-btn--primary dash-btn--sm"
                                                        onClick={() => handleAction("confirm", r.id)}
                                                        disabled={isBusy}
                                                    >
                                                        <FiCheck /> Xác nhận
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="wb-btn-secondary wb-btn-sm"
                                                        onClick={() => handleAction("reject", r.id)}
                                                        disabled={isBusy}
                                                    >
                                                        <FiX /> Từ chối
                                                    </button>
                                                </>
                                            )}
                                            {r.status === "confirmed" && (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="dash-btn dash-btn--primary dash-btn--sm"
                                                        onClick={() => handleAction("complete", r.id)}
                                                        disabled={isBusy}
                                                    >
                                                        <FiCheck /> Hoàn thành
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="wb-btn-secondary wb-btn-sm"
                                                        onClick={() => handleAction("no_show", r.id)}
                                                        disabled={isBusy}
                                                    >
                                                        <FiSlash /> No-show
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="wb-btn-secondary wb-btn-sm"
                                                        onClick={() => handleAction("cancel", r.id)}
                                                        disabled={isBusy}
                                                    >
                                                        <FiX /> Hủy
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </article>
                                ))}
                            </div>

                            {pagination.totalPages > 1 && (
                                <div className="rest-pagination">
                                    <span>
                                        Trang {pagination.page} / {pagination.totalPages} · Tổng{" "}
                                        {pagination.total} lượt
                                    </span>
                                    <div className="rest-pagination__btns">
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            disabled={pagination.page <= 1 || isLoading}
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        >
                                            Trang trước
                                        </button>
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            disabled={
                                                pagination.page >= pagination.totalPages || isLoading
                                            }
                                            onClick={() => setPage((p) => p + 1)}
                                        >
                                            Trang sau
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            )}

            {activeView === "calendar" && (
                <ReservationCalendarView
                    calendarMode={calendarMode}
                    anchorDate={anchorDate}
                    scheduleData={scheduleData}
                    isLoading={isScheduleLoading}
                    errorMessage={scheduleError}
                    onChangeMode={setCalendarMode}
                    onChangeAnchorDate={setAnchorDate}
                    onSelectReservation={handleOpenDetailById}
                />
            )}

            {activeView === "timeline" && (
                <ReservationTableTimeline
                    selectedDate={anchorDate}
                    scheduleData={scheduleData}
                    isLoading={isScheduleLoading}
                    errorMessage={scheduleError}
                    onChangeDate={setAnchorDate}
                    onSelectReservation={handleOpenDetailById}
                />
            )}

            <ReservationDetailModal
                key={`${selectedReservation?.id || "none"}:${selectedReservation?.ownerNote || ""}`}
                reservation={selectedReservation}
                isLoading={isDetailLoading}
                isBusy={isBusy}
                errorMessage={modalError}
                onClose={() => {
                    setSelectedReservation(null);
                    setModalError("");
                }}
                onAction={handleAction}
            />
        </div>
    );
}

export default RestaurantReservationManagementPage;
