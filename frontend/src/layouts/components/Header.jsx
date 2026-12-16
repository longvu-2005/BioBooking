import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiBell, FiChevronDown, FiLogOut, FiMenu, FiShoppingBag } from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import { getNotifications } from "../../services/notificationService";

function Header({ pageTitle, onOpenMobileMenu, onLogout }) {
    const navigate = useNavigate();
    const { user, profile } = useAuth();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [lastSeenAt, setLastSeenAt] = useState(() => {
        return localStorage.getItem(`notif_seen_${user?.id || "anon"}`) || "";
    });
    const [avatarError, setAvatarError] = useState(false);

    const dropdownRef = useRef(null);
    const notifRef = useRef(null);

    const shopName = profile?.shopName || "Cửa hàng của bạn";
    const fullName = user?.fullName || "Chủ tiệm";
    const email = user?.email || "";
    const avatarUrl = profile?.avatarUrl || "";
    const showAvatar = Boolean(avatarUrl) && !avatarError;
    const initial = shopName.trim().charAt(0).toUpperCase() || "L";

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setDropdownOpen(false);
            }
            if (notifRef.current && !notifRef.current.contains(event.target)) {
                setNotifOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (user?.role !== "owner" || !profile) {
            return undefined;
        }
        const controller = new AbortController();
        getNotifications(controller.signal)
            .then((res) => {
                setNotifications(res?.data?.notifications || []);
            })
            .catch(() => {});
        return () => controller.abort();
    }, [user?.role, profile]);

    const unreadCount = notifications.filter(
        (n) => !lastSeenAt || new Date(n.createdAt).getTime() > new Date(lastSeenAt).getTime()
    ).length;

    const markAllRead = () => {
        const nowIso = new Date().toISOString();
        localStorage.setItem(`notif_seen_${user?.id || "anon"}`, nowIso);
        setLastSeenAt(nowIso);
    };

    return (
        <header className="dash-header">
            <div className="dash-header__left">
                <button
                    type="button"
                    className="dash-header__menu-btn"
                    onClick={onOpenMobileMenu}
                    aria-label="Mở menu điều hướng"
                >
                    <FiMenu />
                </button>
                <div>
                    <h1 className="dash-header__title">{pageTitle}</h1>
                </div>
            </div>

            <div className="dash-header__right">
                <div className="dash-notif-wrap" ref={notifRef}>
                    <button
                        type="button"
                        className="dash-header__notif-btn"
                        onClick={() => setNotifOpen((prev) => !prev)}
                        aria-label="Thông báo"
                        aria-expanded={notifOpen}
                    >
                        <FiBell />
                        {unreadCount > 0 && (
                            <span className="dash-notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
                        )}
                    </button>

                    {notifOpen && (
                        <div className="dash-notif-dropdown">
                            <div className="dash-notif-dropdown__head">
                                <span>Thông báo</span>
                                {unreadCount > 0 && (
                                    <button type="button" onClick={markAllRead}>
                                        Đánh dấu đã đọc
                                    </button>
                                )}
                            </div>
                            {notifications.length === 0 ? (
                                <div className="dash-notif-empty">Chưa có thông báo nào</div>
                            ) : (
                                <div className="dash-notif-list">
                                    {notifications.slice(0, 6).map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className="dash-notif-item"
                                            onClick={() => {
                                                markAllRead();
                                                setNotifOpen(false);
                                                navigate("/dashboard/bookings");
                                            }}
                                        >
                                            <div className="dash-notif-item__title">{item.title}</div>
                                            <div className="dash-notif-item__msg">{item.message}</div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="dash-account-menu" ref={dropdownRef}>
                    <button
                        type="button"
                        className="dash-account-trigger"
                        onClick={() => setDropdownOpen((prev) => !prev)}
                        aria-expanded={dropdownOpen}
                    >
                        <span className="dash-shop-avatar">
                            {showAvatar ? (
                                <img
                                    key={avatarUrl}
                                    src={avatarUrl}
                                    alt={shopName}
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <span>{initial}</span>
                            )}
                        </span>
                        <span className="dash-account-meta">
                            <span className="dash-account-shop">{shopName}</span>
                            <span className="dash-account-user">{fullName}</span>
                        </span>
                        <FiChevronDown className="dash-account-chevron" />
                    </button>

                    {dropdownOpen && (
                        <div className="dash-account-dropdown" role="menu">
                            <div className="dash-account-dropdown__info">
                                <div className="dash-account-dropdown__name">{fullName}</div>
                                {email && <div className="dash-account-dropdown__email">{email}</div>}
                            </div>
                            <Link
                                to="/dashboard/profile"
                                className="dash-account-dropdown__item"
                                onClick={() => setDropdownOpen(false)}
                                role="menuitem"
                            >
                                <FiShoppingBag />
                                <span>Quản lý cửa hàng</span>
                            </Link>
                            <button
                                type="button"
                                className="dash-account-dropdown__item dash-account-dropdown__item--danger"
                                onClick={() => {
                                    setDropdownOpen(false);
                                    onLogout();
                                }}
                                role="menuitem"
                            >
                                <FiLogOut />
                                <span>Đăng xuất</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}

export default Header;
