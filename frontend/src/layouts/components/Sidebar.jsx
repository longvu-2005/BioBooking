import { NavLink } from "react-router-dom";
import {
    FiCalendar,
    FiChevronLeft,
    FiChevronRight,
    FiClock,
    FiGrid,
    FiLayout,
    FiLogOut,
    FiScissors,
    FiSettings,
    FiShoppingBag,
    FiX
} from "react-icons/fi";
import BrandLogo from "../../components/BrandLogo";

const NAV_ITEMS = [
    { to: "/dashboard", label: "Tổng quan", icon: FiGrid, end: true },
    { to: "/dashboard/profile", label: "Quản lý cửa hàng", icon: FiShoppingBag },
    { to: "/dashboard/services", label: "Dịch vụ", icon: FiScissors },
    { to: "/dashboard/bookings", label: "Lịch hẹn", icon: FiCalendar },
    { to: "/dashboard/availability", label: "Khung giờ hoạt động", icon: FiClock },
    { to: "/dashboard/website", label: "Website Builder", icon: FiLayout },
    { to: "/dashboard/settings", label: "Cài đặt", icon: FiSettings }
];

function Sidebar({ isCollapsed, isMobileOpen, onToggleCollapse, onCloseMobile, onLogout }) {
    return (
        <>
            {isMobileOpen && (
                <div
                    className="dash-sidebar-backdrop"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}

            <aside
                className={`dash-sidebar ${isCollapsed ? "is-collapsed" : ""} ${
                    isMobileOpen ? "is-mobile-open" : ""
                }`}
                aria-label="Sidebar Navigation"
            >
                <div className="dash-sidebar__top">
                    <div className="dash-sidebar__brand">
                        {isCollapsed ? (
                            <span className="dash-sidebar__brand-mini" title="LongBio">LB</span>
                        ) : (
                            <BrandLogo />
                        )}
                    </div>

                    <button
                        type="button"
                        className="dash-sidebar__collapse-btn"
                        onClick={onToggleCollapse}
                        aria-label={isCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
                        title={isCollapsed ? "Mở rộng menu" : "Thu gọn menu"}
                    >
                        {isCollapsed ? <FiChevronRight /> : <FiChevronLeft />}
                    </button>

                    <button
                        type="button"
                        className="dash-sidebar__close-mobile"
                        onClick={onCloseMobile}
                        aria-label="Đóng menu"
                    >
                        <FiX />
                    </button>
                </div>

                <nav className="dash-sidebar__nav">
                    {NAV_ITEMS.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                onClick={onCloseMobile}
                                className={({ isActive }) =>
                                    `dash-nav-item ${isActive ? "is-active" : ""}`
                                }
                                title={isCollapsed ? item.label : undefined}
                            >
                                <Icon className="dash-nav-item__icon" />
                                {!isCollapsed && (
                                    <>
                                        <span className="dash-nav-item__label">{item.label}</span>
                                        {item.soon && (
                                            <span className="dash-nav-item__badge">Sắp có</span>
                                        )}
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="dash-sidebar__bottom">
                    <button
                        type="button"
                        className="dash-nav-item dash-nav-item--logout"
                        onClick={onLogout}
                        title={isCollapsed ? "Đăng xuất" : undefined}
                    >
                        <FiLogOut className="dash-nav-item__icon" />
                        {!isCollapsed && <span className="dash-nav-item__label">Đăng xuất</span>}
                    </button>
                </div>
            </aside>
        </>
    );
}

export default Sidebar;
