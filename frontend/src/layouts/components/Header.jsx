import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiBell, FiChevronDown, FiLogOut, FiMenu, FiShoppingBag } from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";

function Header({ pageTitle, onOpenMobileMenu, onLogout }) {
    const { user, profile } = useAuth();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [avatarError, setAvatarError] = useState(false);
    const dropdownRef = useRef(null);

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
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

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
                <button
                    type="button"
                    className="dash-header__notif-btn"
                    title="Thông báo sẽ sớm được cập nhật"
                    aria-label="Thông báo (sắp ra mắt)"
                >
                    <FiBell />
                </button>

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
