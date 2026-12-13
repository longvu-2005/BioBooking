import { FiCalendar, FiCheckCircle, FiClock, FiDollarSign, FiScissors } from "react-icons/fi";

const formatCurrencyVND = (amount) => {
    const safeAmount = Number(amount) || 0;
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND"
    }).format(safeAmount);
};

function StatCards({ statistics, isLoading }) {
    if (isLoading) {
        return (
            <section className="stat-grid" aria-label="Đang tải thống kê">
                {[1, 2, 3, 4].map((idx) => (
                    <div key={idx} className="stat-card stat-card--skeleton">
                        <div className="skeleton-line skeleton-line--sm" />
                        <div className="skeleton-line skeleton-line--lg" />
                    </div>
                ))}
            </section>
        );
    }

    const cards = [
        {
            key: "total",
            label: "Tổng lịch hẹn",
            value: statistics?.totalBookings ?? 0,
            icon: FiCalendar,
            tone: "purple"
        },
        {
            key: "pending",
            label: "Lịch hẹn chờ duyệt",
            value: statistics?.pendingBookings ?? 0,
            icon: FiClock,
            tone: "amber"
        },
        {
            key: "confirmed",
            label: "Lịch hẹn đã xác nhận",
            value: statistics?.confirmedBookings ?? 0,
            icon: FiCheckCircle,
            tone: "blue"
        },
        {
            key: "revenue",
            label: "Doanh thu hoàn thành",
            value: formatCurrencyVND(statistics?.completedRevenue ?? 0),
            icon: FiDollarSign,
            tone: "green"
        }
    ];

    return (
        <div className="stat-section">
            <section className="stat-grid" aria-label="Thống kê tổng quan">
                {cards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <article key={card.key} className="stat-card">
                            <div className="stat-card__top">
                                <span className="stat-card__label">{card.label}</span>
                                <span className={`stat-card__icon stat-card__icon--${card.tone}`}>
                                    <Icon />
                                </span>
                            </div>
                            <div className="stat-card__value">{card.value}</div>
                        </article>
                    );
                })}
            </section>

            <div className="stat-secondary-pill">
                <FiScissors />
                <span>
                    Dịch vụ đang hoạt động: <strong>{statistics?.activeServicesCount ?? 0}</strong>
                </span>
            </div>
        </div>
    );
}

export default StatCards;
