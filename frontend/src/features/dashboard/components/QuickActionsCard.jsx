import { Link } from "react-router-dom";
import { FiCalendar, FiCoffee, FiEdit3, FiGlobe, FiPlusCircle, FiScissors } from "react-icons/fi";
import { useAuth } from "../../../hooks/useAuth";

function QuickActionsCard() {
    const { profile } = useAuth();
    const businessType = profile?.businessType || "spa_salon";
    const enabledModules = Array.isArray(profile?.enabledModules) ? profile.enabledModules : [];
    const isHospitality =
        businessType === "restaurant" ||
        businessType === "cafe" ||
        enabledModules.includes("menu_catalog");
    const isPersonalBrand = businessType === "personal_brand" && !isHospitality;

    return (
        <section className="dash-card">
            <div className="dash-card__header">
                <h2 className="dash-card__title">Thao tác nhanh</h2>
            </div>

            <div className="quick-actions-list">
                <Link to="/dashboard/profile" className="quick-action-btn">
                    <FiEdit3 />
                    <span>Chỉnh sửa Bio &amp; Thư viện ảnh</span>
                </Link>

                {isHospitality ? (
                    <>
                        <Link to="/dashboard/menu" className="quick-action-btn">
                            <FiCoffee />
                            <span>Quản lý thực đơn (Menu)</span>
                        </Link>
                        <Link to="/dashboard/reservations" className="quick-action-btn">
                            <FiCalendar />
                            <span>Xem lịch đặt bàn</span>
                        </Link>
                    </>
                ) : isPersonalBrand ? (
                    <Link to="/dashboard/website" className="quick-action-btn">
                        <FiGlobe />
                        <span>Tùy chỉnh giao diện Website</span>
                    </Link>
                ) : (
                    <>
                        <Link to="/dashboard/services" className="quick-action-btn">
                            <FiScissors />
                            <span>Quản lý dịch vụ</span>
                        </Link>
                        <Link to="/dashboard/bookings" className="quick-action-btn">
                            <FiCalendar />
                            <span>Xem tất cả lịch hẹn</span>
                        </Link>
                    </>
                )}

                {profile?.slug && (
                    <a
                        href={`/public/${profile.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="quick-action-btn"
                    >
                        <FiPlusCircle />
                        <span>Xem trang Bio công khai</span>
                    </a>
                )}
            </div>
        </section>
    );
}

export default QuickActionsCard;
