import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiBell, FiChevronDown, FiLogOut, FiMenu, FiRefreshCw, FiShoppingBag } from "react-icons/fi";
import { resolveProfileModules } from "../../config/businessModules";
import { useAuth } from "../../hooks/useAuth";
import { getNotifications } from "../../services/notificationService";
import StoreSwitcher from "./StoreSwitcher";

const NOTIF_STATUS_LABELS = {
    pending: "Chờ duyệt",
    confirmed: "Đã xác nhận",
    rejected: "Từ chối",
    cancelled: "Đã hủy",
    completed: "Hoàn thành",
    no_show: "No-show"
};

function Header({ pageTitle, onOpenMobileMenu, onLogout, initialOverrides = null }) {
    const navigate = useNavigate();
    const auth = useAuth();
    const user = initialOverrides?.user ?? auth?.user;
    const profile = initialOverrides?.profile ?? auth?.profile;

    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [notifOpen, setNotifOpen] = useState(Boolean(initialOverrides?.notifOpen));
    const [notifications, setNotifications] = useState(initialOverrides?.notifications || []);
    const [isNotifLoading, setIsNotifLoading] = useState(Boolean(initialOverrides?.isNotifLoading));
    const [notifError, setNotifError] = useState(initialOverrides?.notifError || "");
    const [reloadNotifKey, setReloadNotifKey] = useState(0);
    const notifStorageKey = `notif_seen_${user?.id || "anon"}_${profile?.id || "none"}`;
    const [lastSeenAt, setLastSeenAt] = useState(() => {
        if (typeof window === "undefined") return "";
        return localStorage.getItem(notifStorageKey) || "";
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
        if (initialOverrides?.skipFetch || user?.role !== "owner" || !profile?.id) {
            return undefined;
        }
        const controller = new AbortController();
        const activeNotifKey = `notif_seen_${user?.id || "anon"}_${profile.id}`;
        (async () => {
            await Promise.resolve();
            if (controller.signal.aborted) return;
            setNotifications([]);
            setNotifError("");
            setNotifOpen(false);
            setAvatarError(false);
            if (typeof window !== "undefined") {
                setLastSeenAt(localStorage.getItem(activeNotifKey) || "");
            }
            setIsNotifLoading(true);
            try {
                const res = await getNotifications(controller.signal);
                if (!controller.signal.aborted) {
                    setNotifications(res?.data?.notifications || []);
                }
            } catch (err) {
                if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED" || controller.signal.aborted) {
                    return;
                }
                setNotifError("Không thể tải thông báo.");
            } finally {
                if (!controller.signal.aborted) {
                    setIsNotifLoading(false);
                }
            }
        })();
        return () => controller.abort();
    }, [user?.id, user?.role, profile?.id, reloadNotifKey, initialOverrides?.skipFetch]);

    const enabledModules = useMemo(() => resolveProfileModules(profile), [profile]);
    const isTableReservationMode = enabledModules.includes("table_reservation");

    const visibleNotifications = useMemo(() => {
        return notifications.filter((item) => {
            if (!item?.entityType) return true;
            if (isTableReservationMode) {
                return item.entityType === "table_reservation";
            }
            return item.entityType === "booking";
        });
    }, [notifications, isTableReservationMode]);

    const unreadCount = visibleNotifications.filter(
        (n) => !lastSeenAt || new Date(n.createdAt).getTime() > new Date(lastSeenAt).getTime()
    ).length;

    const markAllRead = () => {
        const nowIso = new Date().toISOString();
        if (typeof window !== "undefined") {
            localStorage.setItem(notifStorageKey, nowIso);
        }
        setLastSeenAt(nowIso);
    };

    const resolveTargetUrl = useCallback(
        (item) => {
            if (typeof item?.targetUrl === "string" && item.targetUrl.startsWith("/dashboard/")) {
                return item.targetUrl;
            }
            if (item?.entityType === "table_reservation" || isTableReservationMode) {
                return item?.reservationId
                    ? `/dashboard/reservations?reservationId=${encodeURIComponent(item.reservationId)}`
                    : "/dashboard/reservations";
            }
            return "/dashboard/bookings";
        },
        [isTableReservationMode]
    );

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
                {user?.role === "owner" && <StoreSwitcher />}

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
                            {isNotifLoading ? (
                                <div className="dash-notif-empty">Đang tải thông báo...</div>
                            ) : notifError ? (
                                <div className="dash-notif-empty">
                                    <p style={{ margin: "0 0 8px" }}>{notifError}</p>
                                    <button
                                        type="button"
                                        className="dash-btn dash-btn--secondary dash-btn--sm"
                                        onClick={() => setReloadNotifKey((k) => k + 1)}
                                    >
                                        <FiRefreshCw /> Thử lại
                                    </button>
                                </div>
                            ) : visibleNotifications.length === 0 ? (
                                <div className="dash-notif-empty">Chưa có thông báo nào</div>
                            ) : (
                                <div className="dash-notif-list">
                                    {visibleNotifications.slice(0, 8).map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className="dash-notif-item"
                                            onClick={() => {
                                                markAllRead();
                                                setNotifOpen(false);
                                                const targetUrl = resolveTargetUrl(item);
                                                navigate(targetUrl);
                                                if (
                                                    typeof window !== "undefined" &&
                                                    item?.reservationId &&
                                                    targetUrl.startsWith("/dashboard/reservations")
                                                ) {
                                                    window.dispatchEvent(
                                                        new CustomEvent("longbio:reservation-deeplink", {
                                                            detail: { reservationId: item.reservationId }
                                                        })
                                                    );
                                                }
                                            }}
                                        >
                                            <div className="dash-notif-item__top">
                                                <span className="dash-notif-item__title">{item.title}</span>
                                                {item.status && (
                                                    <span className={`rest-badge rest-badge--${item.status}`}>
                                                        {NOTIF_STATUS_LABELS[item.status] || item.status}
                                                    </span>
                                                )}
                                            </div>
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
