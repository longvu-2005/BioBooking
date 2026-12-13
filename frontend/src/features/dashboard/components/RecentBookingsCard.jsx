import { FiCalendar } from "react-icons/fi";

const STATUS_MAP = {
    pending: { label: "Chờ duyệt", className: "status-badge--pending" },
    confirmed: { label: "Đã xác nhận", className: "status-badge--confirmed" },
    completed: { label: "Hoàn thành", className: "status-badge--completed" },
    cancelled: { label: "Đã hủy", className: "status-badge--cancelled" }
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const parts = String(dateStr).slice(0, 10).split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const formatCurrencyVND = (amount) => {
    const safeAmount = Number(amount) || 0;
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND"
    }).format(safeAmount);
};

function RecentBookingsCard({ bookings, isLoading }) {
    return (
        <section className="dash-card recent-bookings-card">
            <div className="dash-card__header">
                <h2 className="dash-card__title">Lịch hẹn gần đây</h2>
                <span className="dash-card__caption">5 lịch hẹn mới nhất</span>
            </div>

            {isLoading ? (
                <div className="recent-skeleton">
                    {[1, 2, 3].map((row) => (
                        <div key={row} className="skeleton-line skeleton-line--row" />
                    ))}
                </div>
            ) : !bookings || bookings.length === 0 ? (
                <div className="dash-empty-state">
                    <span className="dash-empty-state__icon">
                        <FiCalendar />
                    </span>
                    <p className="dash-empty-state__title">Chưa có lịch hẹn nào</p>
                    <p className="dash-empty-state__desc">
                        Khi khách hàng đặt lịch qua trang Bio của bạn, lịch hẹn mới nhất sẽ xuất hiện tại đây.
                    </p>
                </div>
            ) : (
                <>
                    {/* Desktop Table */}
                    <div className="bookings-table-wrap">
                        <table className="bookings-table">
                            <thead>
                                <tr>
                                    <th>Khách hàng</th>
                                    <th>Dịch vụ</th>
                                    <th>Ngày &amp; Giờ</th>
                                    <th>Tổng tiền</th>
                                    <th>Trạng thái</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bookings.map((item) => {
                                    const statusInfo = STATUS_MAP[item.status] || {
                                        label: item.status || "Không rõ",
                                        className: "status-badge--pending"
                                    };
                                    return (
                                        <tr key={item.id}>
                                            <td>
                                                <div className="booking-customer">{item.customerName || "—"}</div>
                                                <div className="booking-phone">{item.customerPhone || "—"}</div>
                                            </td>
                                            <td>{item.serviceName || "—"}</td>
                                            <td>
                                                <div>{formatDate(item.bookingDate)}</div>
                                                <div className="booking-time">{item.startTime || "—"}</div>
                                            </td>
                                            <td className="booking-price">{formatCurrencyVND(item.totalPrice)}</td>
                                            <td>
                                                <span className={`status-badge ${statusInfo.className}`}>
                                                    {statusInfo.label}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Vertical Cards */}
                    <div className="bookings-mobile-list">
                        {bookings.map((item) => {
                            const statusInfo = STATUS_MAP[item.status] || {
                                label: item.status || "Không rõ",
                                className: "status-badge--pending"
                            };
                            return (
                                <article key={item.id} className="booking-mobile-item">
                                    <div className="booking-mobile-item__top">
                                        <div>
                                            <div className="booking-customer">{item.customerName || "—"}</div>
                                            <div className="booking-phone">{item.customerPhone || "—"}</div>
                                        </div>
                                        <span className={`status-badge ${statusInfo.className}`}>
                                            {statusInfo.label}
                                        </span>
                                    </div>
                                    <div className="booking-mobile-item__meta">
                                        <span>{item.serviceName || "—"}</span>
                                        <span>
                                            {formatDate(item.bookingDate)} · {item.startTime || "—"}
                                        </span>
                                    </div>
                                    <div className="booking-mobile-item__price">
                                        {formatCurrencyVND(item.totalPrice)}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </>
            )}
        </section>
    );
}

export default RecentBookingsCard;
