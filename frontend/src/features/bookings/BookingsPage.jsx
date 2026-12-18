import { useCallback, useEffect, useRef, useState } from "react";
import {
    FiAlertCircle,
    FiCalendar,
    FiCheck,
    FiCheckCircle,
    FiRefreshCw,
    FiSearch,
    FiX
} from "react-icons/fi";
import { getBookings, updateBookingStatus } from "../../services/bookingService";
import "./BookingsPage.css";

const STATUS_TABS = [
    { value: "all", label: "Tất cả" },
    { value: "pending", label: "Chờ duyệt" },
    { value: "confirmed", label: "Đã xác nhận" },
    { value: "completed", label: "Hoàn thành" },
    { value: "cancelled", label: "Đã hủy" }
];

const STATUS_BADGE = {
    pending: { label: "Chờ duyệt", className: "status-badge--pending" },
    confirmed: { label: "Đã xác nhận", className: "status-badge--confirmed" },
    completed: { label: "Hoàn thành", className: "status-badge--completed" },
    cancelled: { label: "Đã hủy", className: "status-badge--cancelled" }
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const parts = String(dateStr).slice(0, 10).split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
};

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function BookingsPage() {
    const [bookings, setBookings] = useState([]);
    const [statusFilter, setStatusFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [busyId, setBusyId] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const requestIdRef = useRef(0);
    const pendingPreserveErrorRef = useRef(false);

    useEffect(() => {
        const requestId = requestIdRef.current + 1;
        requestIdRef.current = requestId;
        const preserveErrorForThisRequest = pendingPreserveErrorRef.current;
        pendingPreserveErrorRef.current = false;
        const controller = new AbortController();

        const timerId = window.setTimeout(async () => {
            try {
                const res = await getBookings(
                    {
                        status: statusFilter,
                        date: dateFilter,
                        search: searchQuery.trim()
                    },
                    controller.signal
                );
                if (controller.signal.aborted || requestId !== requestIdRef.current) {
                    return;
                }
                setBookings(res?.data?.bookings || []);
                if (!preserveErrorForThisRequest) {
                    setErrorMessage("");
                }
            } catch (error) {
                if (
                    error.name === "CanceledError" ||
                    error.code === "ERR_CANCELED" ||
                    controller.signal.aborted ||
                    requestId !== requestIdRef.current
                ) {
                    return;
                }
                setErrorMessage(
                    error.response?.data?.message || "Không thể tải danh sách lịch hẹn."
                );
            } finally {
                if (!controller.signal.aborted && requestId === requestIdRef.current) {
                    setIsLoading(false);
                }
            }
        }, 250);

        return () => {
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [statusFilter, dateFilter, searchQuery, reloadKey]);

    const handleRetry = useCallback(() => {
        pendingPreserveErrorRef.current = false;
        setIsLoading(true);
        setErrorMessage("");
        setReloadKey((p) => p + 1);
    }, []);

    const handleStatusAction = async (booking, nextStatus) => {
        setBusyId(booking.id);
        setErrorMessage("");
        try {
            const res = await updateBookingStatus(booking.id, nextStatus);
            const updated = res?.data?.booking;
            if (updated) {
                setBookings((prev) =>
                    prev.map((item) => (item.id === booking.id ? updated : item))
                );
            }
        } catch (error) {
            if (error.response?.status === 409) {
                requestIdRef.current += 1;
                pendingPreserveErrorRef.current = true;
                setReloadKey((p) => p + 1);
            }
            setErrorMessage(
                error.response?.data?.message || "Không thể cập nhật trạng thái lịch hẹn."
            );
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="bk-page">
            <div className="bk-tabs" role="tablist">
                {STATUS_TABS.map((tab) => (
                    <button
                        key={tab.value}
                        type="button"
                        role="tab"
                        aria-selected={statusFilter === tab.value}
                        className={`bk-tab ${statusFilter === tab.value ? "is-active" : ""}`}
                        onClick={() => setStatusFilter(tab.value)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="bk-toolbar">
                <div className="svc-search-box">
                    <FiSearch />
                    <input
                        type="text"
                        placeholder="Tìm theo tên hoặc số điện thoại..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>

                <div className="bk-date-wrap">
                    <input
                        type="date"
                        className="bk-date-input"
                        value={dateFilter}
                        onChange={(e) => setDateFilter(e.target.value)}
                        aria-label="Lọc theo ngày"
                    />
                    {dateFilter && (
                        <button
                            type="button"
                            className="bk-clear-date"
                            onClick={() => setDateFilter("")}
                        >
                            Xóa ngày
                        </button>
                    )}
                </div>
            </div>

            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    <button
                        type="button"
                        className="dash-btn dash-btn--secondary dash-btn--sm"
                        onClick={handleRetry}
                    >
                        <FiRefreshCw />
                        <span>Thử lại</span>
                    </button>
                </div>
            )}

            <section className="dash-card">
                {isLoading ? (
                    <div className="recent-skeleton">
                        {[1, 2, 3].map((r) => (
                            <div key={r} className="skeleton-line skeleton-line--row" />
                        ))}
                    </div>
                ) : bookings.length === 0 ? (
                    <div className="dash-empty-state">
                        <span className="dash-empty-state__icon">
                            <FiCalendar />
                        </span>
                        <p className="dash-empty-state__title">Không có lịch hẹn nào</p>
                        <p className="dash-empty-state__desc">
                            Thử thay đổi bộ lọc hoặc chia sẻ trang Bio của bạn để nhận lịch hẹn mới.
                        </p>
                    </div>
                ) : (
                    <div className="bk-list">
                        {bookings.map((item) => {
                            const badge = STATUS_BADGE[item.status] || {
                                label: item.status,
                                className: "status-badge--pending"
                            };
                            const isBusy = busyId === item.id;

                            return (
                                <article key={item.id} className="bk-item">
                                    <div className="bk-item__main">
                                        <div className="bk-item__head">
                                            <div>
                                                <h3 className="bk-item__customer">{item.customerName}</h3>
                                                <span className="bk-item__phone">{item.customerPhone}</span>
                                            </div>
                                            <span className={`status-badge ${badge.className}`}>
                                                {badge.label}
                                            </span>
                                        </div>

                                        <div className="bk-item__meta">
                                            <span><strong>Dịch vụ:</strong> {item.serviceName} ({item.durationMinutes} phút)</span>
                                            <span><strong>Thời gian:</strong> {formatDate(item.bookingDate)} · {item.startTime}</span>
                                            <span><strong>Giá:</strong> {formatCurrencyVND(item.totalPrice)}</span>
                                        </div>

                                        {item.customerNote && (
                                            <p className="bk-item__note">Ghi chú: {item.customerNote}</p>
                                        )}
                                    </div>

                                    <div className="bk-item__actions">
                                        {item.status === "pending" && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="bk-act-btn bk-act-btn--confirm"
                                                    onClick={() => handleStatusAction(item, "confirmed")}
                                                    disabled={isBusy}
                                                >
                                                    <FiCheck />
                                                    <span>Xác nhận</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="bk-act-btn bk-act-btn--cancel"
                                                    onClick={() => handleStatusAction(item, "cancelled")}
                                                    disabled={isBusy}
                                                >
                                                    <FiX />
                                                    <span>Hủy</span>
                                                </button>
                                            </>
                                        )}

                                        {item.status === "confirmed" && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="bk-act-btn bk-act-btn--complete"
                                                    onClick={() => handleStatusAction(item, "completed")}
                                                    disabled={isBusy}
                                                >
                                                    <FiCheckCircle />
                                                    <span>Hoàn thành</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="bk-act-btn bk-act-btn--cancel"
                                                    onClick={() => handleStatusAction(item, "cancelled")}
                                                    disabled={isBusy}
                                                >
                                                    <FiX />
                                                    <span>Hủy</span>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

export default BookingsPage;
