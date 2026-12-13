import { Link } from "react-router-dom";
import { FiArrowRight, FiCalendar, FiPlusCircle, FiShoppingBag } from "react-icons/fi";

function QuickActionsCard() {
    return (
        <section className="dash-card quick-actions-card">
            <div className="dash-card__header">
                <h2 className="dash-card__title">Thao tác nhanh</h2>
            </div>

            <div className="quick-actions-list">
                <Link to="/dashboard/profile" className="quick-action-item quick-action-item--primary">
                    <span className="quick-action-item__icon">
                        <FiShoppingBag />
                    </span>
                    <span className="quick-action-item__text">Cập nhật thông tin cửa hàng</span>
                    <FiArrowRight className="quick-action-item__arrow" />
                </Link>

                <Link to="/dashboard/services" className="quick-action-item">
                    <span className="quick-action-item__icon">
                        <FiPlusCircle />
                    </span>
                    <span className="quick-action-item__text">Thêm dịch vụ</span>
                    <span className="quick-action-item__badge">Sắp ra mắt</span>
                </Link>

                <Link to="/dashboard/bookings" className="quick-action-item">
                    <span className="quick-action-item__icon">
                        <FiCalendar />
                    </span>
                    <span className="quick-action-item__text">Xem lịch hẹn</span>
                    <span className="quick-action-item__badge">Sắp ra mắt</span>
                </Link>
            </div>
        </section>
    );
}

export default QuickActionsCard;
