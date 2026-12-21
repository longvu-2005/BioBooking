import { NavLink } from "react-router-dom";
import {
    FiBookOpen,
    FiCalendar,
    FiChevronLeft,
    FiChevronRight,
    FiClock,
    FiGrid,
    FiImage,
    FiLayers,
    FiLayout,
    FiLogOut,
    FiScissors,
    FiSettings,
    FiShoppingBag,
    FiSliders,
    FiX
} from "react-icons/fi";
import BrandLogo from "../../components/BrandLogo";
import { getModuleNavDefinitions } from "../../config/businessModules";
import { useAuth } from "../../hooks/useAuth";

const ICON_MAP = {
    grid: FiGrid,
    shop: FiShoppingBag,
    image: FiImage,
    scissors: FiScissors,
    calendar: FiCalendar,
    clock: FiClock,
    book: FiBookOpen,
    layers: FiLayers,
    layout: FiLayout,
    settings: FiSettings,
    sliders: FiSliders
};

function Sidebar({ isCollapsed, isMobileOpen, onToggleCollapse, onCloseMobile, onLogout, profileOverride }) {
    const { profile: authProfile } = useAuth();
    const effectiveProfile = profileOverride !== undefined ? profileOverride : authProfile;
    const navItems = getModuleNavDefinitions(effectiveProfile);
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
                    {navItems.map((item) => {
                        const Icon = ICON_MAP[item.iconKey] || FiGrid;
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
