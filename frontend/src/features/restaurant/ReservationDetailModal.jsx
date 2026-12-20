import { useState } from "react";
import { FiAlertCircle, FiCheck, FiSlash, FiX } from "react-icons/fi";
import {
    RESERVATION_STATUS_LABELS,
    formatDateTimeVi,
    formatDateVi,
    formatReservationCode
} from "./reservationUtils";

function ReservationDetailModal({
    reservation,
    isLoading = false,
    isBusy = false,
    errorMessage = "",
    onClose,
    onAction
}) {
    const [ownerNoteInput, setOwnerNoteInput] = useState(reservation?.ownerNote || "");

    if (!reservation && !isLoading) return null;

    const status = reservation?.status;
    const canOperatePending = status === "pending";
    const canOperateConfirmed = status === "confirmed";
    const hasActions = canOperatePending || canOperateConfirmed;

    return (
        <div
            className="wb-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resv-detail-title"
        >
            <div className="wb-modal rest-detail-modal">
                <div className="wb-modal__head">
                    <h3 id="resv-detail-title">
                        Chi tiết đặt bàn{" "}
                        {reservation?.id ? formatReservationCode(reservation.id) : ""}
                    </h3>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        aria-label="Đóng"
                        disabled={isBusy}
                    >
                        <FiX />
                    </button>
                </div>

                <div className="wb-modal__body">
                    {isLoading ? (
                        <p>Đang tải chi tiết đặt bàn...</p>
                    ) : (
                        <>
                            {errorMessage && (
                                <div className="dash-error-banner" role="alert" style={{ marginBottom: "0.75rem" }}>
                                    <div className="dash-error-banner__msg">
                                        <FiAlertCircle />
                                        <span>{errorMessage}</span>
                                    </div>
                                </div>
                            )}

                            <div className="rest-detail-grid">
                                <p>
                                    <strong>Mã đặt bàn:</strong> {formatReservationCode(reservation.id)}
                                </p>
                                <p>
                                    <strong>Trạng thái:</strong>{" "}
                                    <span className={`rest-badge rest-badge--${status}`}>
                                        {RESERVATION_STATUS_LABELS[status] || status}
                                    </span>
                                </p>
                                <p>
                                    <strong>Khách hàng:</strong> {reservation.customerName}
                                </p>
                                {reservation.customerPhone && (
                                    <p>
                                        <strong>Số điện thoại:</strong> {reservation.customerPhone}
                                    </p>
                                )}
                                {reservation.customerEmail && (
                                    <p>
                                        <strong>Email:</strong> {reservation.customerEmail}
                                    </p>
                                )}
                                <p>
                                    <strong>Thời gian:</strong> {formatDateVi(reservation.reservationDate)} ·{" "}
                                    {reservation.startTime} – {reservation.endTime}
                                    {reservation.durationMinutes ? ` (${reservation.durationMinutes} phút)` : ""}
                                </p>
                                <p>
                                    <strong>Số lượng khách:</strong> {reservation.partySize}
                                </p>
                                {reservation.areaPreference && (
                                    <p>
                                        <strong>Khu vực mong muốn:</strong> {reservation.areaPreference}
                                    </p>
                                )}
                                {reservation.assignedTables?.length > 0 && (
                                    <p>
                                        <strong>Bàn đã phân bổ:</strong>{" "}
                                        {reservation.assignedTables
                                            .map((t) => `${t.tableCode} (${t.capacity} chỗ)`)
                                            .join(", ")}
                                    </p>
                                )}
                                {reservation.customerNote && (
                                    <p>
                                        <strong>Ghi chú khách:</strong> {reservation.customerNote}
                                    </p>
                                )}
                                {reservation.ownerNote && (
                                    <p>
                                        <strong>Ghi chú cửa hàng:</strong> {reservation.ownerNote}
                                    </p>
                                )}
                                {reservation.createdAt && (
                                    <p>
                                        <strong>Thời điểm tạo:</strong> {formatDateTimeVi(reservation.createdAt)}
                                    </p>
                                )}
                                {reservation.confirmedAt && (
                                    <p>
                                        <strong>Xác nhận lúc:</strong> {formatDateTimeVi(reservation.confirmedAt)}
                                    </p>
                                )}
                                {reservation.cancelledAt && (
                                    <p>
                                        <strong>Hủy lúc:</strong> {formatDateTimeVi(reservation.cancelledAt)}
                                    </p>
                                )}
                            </div>

                            {hasActions && onAction && (
                                <div className="rest-owner-note-box">
                                    <label htmlFor="rest-owner-note-input">
                                        Ghi chú vận hành (OwnerNote - tùy chọn)
                                    </label>
                                    <textarea
                                        id="rest-owner-note-input"
                                        rows={2}
                                        maxLength={1000}
                                        value={ownerNoteInput}
                                        onChange={(e) => setOwnerNoteInput(e.target.value)}
                                        placeholder="Ví dụ: Đã sắp xếp bàn gần cửa sổ, khách báo đến muộn 10 phút..."
                                        disabled={isBusy}
                                    />
                                    <div className="rest-modal-actions">
                                        {canOperatePending && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="dash-btn dash-btn--primary dash-btn--sm"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        onAction("confirm", reservation.id, ownerNoteInput)
                                                    }
                                                >
                                                    <FiCheck /> {isBusy ? "Đang xử lý..." : "Xác nhận"}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="wb-btn-secondary wb-btn-sm"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        onAction("reject", reservation.id, ownerNoteInput)
                                                    }
                                                >
                                                    <FiX /> Từ chối
                                                </button>
                                            </>
                                        )}
                                        {canOperateConfirmed && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="dash-btn dash-btn--primary dash-btn--sm"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        onAction("complete", reservation.id, ownerNoteInput)
                                                    }
                                                >
                                                    <FiCheck /> {isBusy ? "Đang xử lý..." : "Hoàn thành"}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="wb-btn-secondary wb-btn-sm"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        onAction("no_show", reservation.id, ownerNoteInput)
                                                    }
                                                >
                                                    <FiSlash /> No-show
                                                </button>
                                                <button
                                                    type="button"
                                                    className="wb-btn-secondary wb-btn-sm"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        onAction("cancel", reservation.id, ownerNoteInput)
                                                    }
                                                >
                                                    <FiX /> Hủy
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ReservationDetailModal;
