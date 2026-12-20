import { useCallback, useEffect, useState } from "react";
import {
    FiAlertCircle,
    FiCalendar,
    FiCheck,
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
    listReservations,
    noShowReservation,
    rejectReservation
} from "../../services/tableReservationService";
import "./RestaurantManagement.css";

const RESERVATION_STATUS_LABELS = {
    pending: "Chờ duyệt",
    confirmed: "Đã xác nhận",
    rejected: "Đã từ chối",
    cancelled: "Đã hủy",
    completed: "Hoàn thành",
    no_show: "Không đến"
};

function RestaurantReservationManagementPage({ initialOverrides = null }) {
    const [reservations, setReservations] = useState(initialOverrides?.reservations || []);
    const [approvalMode, setApprovalMode] = useState(
        initialOverrides?.approvalMode || "MANUAL_APPROVAL"
    );
    const [isLoading, setIsLoading] = useState(
        initialOverrides?.isLoading !== undefined ? initialOverrides.isLoading : true
    );
    const [errorMessage, setErrorMessage] = useState(initialOverrides?.errorMessage || "");
    const [isBusy, setIsBusy] = useState(false);

    const [statusFilter, setStatusFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedReservation, setSelectedReservation] = useState(null);

    const loadData = useCallback(async (signal) => {
        setIsLoading(true);
        setErrorMessage("");
        try {
            const [resvRes, settingsRes] = await Promise.all([
                listReservations(
                    { status: statusFilter, date: dateFilter, search: searchQuery },
                    signal
                ),
                getRestaurantSettings(signal)
            ]);
            if (signal?.aborted) return;
            setReservations(resvRes?.data?.reservations || []);
            if (settingsRes?.data?.settings?.approvalMode) {
                setApprovalMode(settingsRes.data.settings.approvalMode);
            }
        } catch (err) {
            if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
            setErrorMessage(err.response?.data?.message || "Không thể tải danh sách đặt bàn.");
        } finally {
            if (!signal?.aborted) {
                setIsLoading(false);
            }
        }
    }, [statusFilter, dateFilter, searchQuery]);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        (async () => {
            try {
                const [resvRes, settingsRes] = await Promise.all([
                    listReservations(
                        { status: statusFilter, date: dateFilter, search: searchQuery },
                        controller.signal
                    ),
                    getRestaurantSettings(controller.signal)
                ]);
                if (controller.signal.aborted) return;
                setReservations(resvRes?.data?.reservations || []);
                if (settingsRes?.data?.settings?.approvalMode) {
                    setApprovalMode(settingsRes.data.settings.approvalMode);
                }
            } catch (err) {
                if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                setErrorMessage(err.response?.data?.message || "Không thể tải danh sách đặt bàn.");
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        })();
        return () => controller.abort();
    }, [statusFilter, dateFilter, searchQuery, initialOverrides?.skipFetch]);

    const runAction = async (actionFn, id) => {
        setIsBusy(true);
        setErrorMessage("");
        try {
            const res = await actionFn(id);
            const updated = res?.data?.reservation;
            if (updated && selectedReservation?.id === id) {
                setSelectedReservation(updated);
            }
            await loadData();
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể cập nhật trạng thái đặt bàn.");
            if (err.response?.status === 409) {
                await loadData();
            }
        } finally {
            setIsBusy(false);
        }
    };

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
                        onClick={() => loadData()}
                    >
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            )}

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
                            onChange={(e) => setDateFilter(e.target.value)}
                            aria-label="Lọc theo ngày đặt bàn"
                        />

                        <select
                            className="menu-select"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            aria-label="Lọc theo trạng thái đặt bàn"
                        >
                            <option value="all">Tất cả trạng thái</option>
                            {Object.entries(RESERVATION_STATUS_LABELS).map(([val, label]) => (
                                <option key={val} value={val}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {isLoading ? (
                    <p style={{ marginTop: "1rem" }}>Đang tải danh sách đặt bàn...</p>
                ) : reservations.length === 0 ? (
                    <div className="dash-empty-state" style={{ marginTop: "1rem" }}>
                        <p>Chưa có yêu cầu đặt bàn nào phù hợp bộ lọc hiện tại.</p>
                    </div>
                ) : (
                    <div className="menu-cat-list" style={{ marginTop: "1rem" }}>
                        {reservations.map((r) => (
                            <article key={r.id} className="menu-cat-row">
                                <div className="menu-cat-meta">
                                    <div className="menu-item-title-row">
                                        <h4>
                                            {r.customerName} · {r.customerPhone}
                                        </h4>
                                        <span className={`rest-badge rest-badge--${r.status}`}>
                                            {RESERVATION_STATUS_LABELS[r.status] || r.status}
                                        </span>
                                    </div>
                                    <p>
                                        <FiCalendar /> {r.reservationDate} ({r.startTime} – {r.endTime}) ·{" "}
                                        <FiUsers /> {r.partySize} khách
                                        {r.areaPreference ? ` · Khu vực: ${r.areaPreference}` : ""}
                                    </p>
                                    {r.assignedTables?.length > 0 && (
                                        <p>
                                            <strong>Bàn đã gán:</strong>{" "}
                                            {r.assignedTables.map((t) => `${t.tableCode} (${t.capacity} chỗ)`).join(", ")}
                                        </p>
                                    )}
                                    {r.customerNote && <p>Ghi chú: {r.customerNote}</p>}
                                </div>

                                <div className="menu-item-actions">
                                    <button
                                        type="button"
                                        className="wb-btn-secondary wb-btn-sm"
                                        onClick={() => setSelectedReservation(r)}
                                    >
                                        Chi tiết
                                    </button>
                                    {r.status === "pending" && (
                                        <>
                                            <button
                                                type="button"
                                                className="dash-btn dash-btn--primary dash-btn--sm"
                                                onClick={() => runAction(confirmReservation, r.id)}
                                                disabled={isBusy}
                                            >
                                                <FiCheck /> Xác nhận
                                            </button>
                                            <button
                                                type="button"
                                                className="wb-btn-secondary wb-btn-sm"
                                                onClick={() => runAction(rejectReservation, r.id)}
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
                                                onClick={() => runAction(completeReservation, r.id)}
                                                disabled={isBusy}
                                            >
                                                <FiCheck /> Hoàn thành
                                            </button>
                                            <button
                                                type="button"
                                                className="wb-btn-secondary wb-btn-sm"
                                                onClick={() => runAction(noShowReservation, r.id)}
                                                disabled={isBusy}
                                            >
                                                <FiSlash /> No-show
                                            </button>
                                            <button
                                                type="button"
                                                className="wb-btn-secondary wb-btn-sm"
                                                onClick={() => runAction(cancelReservation, r.id)}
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
                )}
            </section>

            {selectedReservation && (
                <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="resv-detail-title">
                    <div className="wb-modal">
                        <div className="wb-modal__head">
                            <h3 id="resv-detail-title">Chi tiết đặt bàn</h3>
                            <button
                                type="button"
                                className="wb-icon-close-btn"
                                onClick={() => setSelectedReservation(null)}
                                aria-label="Đóng"
                            >
                                <FiX />
                            </button>
                        </div>
                        <div className="wb-modal__body">
                            <p><strong>Khách hàng:</strong> {selectedReservation.customerName}</p>
                            <p><strong>Số điện thoại:</strong> {selectedReservation.customerPhone}</p>
                            {selectedReservation.customerEmail && (
                                <p><strong>Email:</strong> {selectedReservation.customerEmail}</p>
                            )}
                            <p>
                                <strong>Thời gian:</strong> {selectedReservation.reservationDate} ·{" "}
                                {selectedReservation.startTime} – {selectedReservation.endTime}
                            </p>
                            <p><strong>Số lượng khách:</strong> {selectedReservation.partySize}</p>
                            <p>
                                <strong>Trạng thái:</strong>{" "}
                                {RESERVATION_STATUS_LABELS[selectedReservation.status] || selectedReservation.status}
                            </p>
                            {selectedReservation.assignedTables?.length > 0 && (
                                <p>
                                    <strong>Bàn được phân bổ:</strong>{" "}
                                    {selectedReservation.assignedTables.map((t) => t.tableCode).join(", ")}
                                </p>
                            )}
                            {selectedReservation.customerNote && (
                                <p><strong>Ghi chú khách:</strong> {selectedReservation.customerNote}</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default RestaurantReservationManagementPage;
