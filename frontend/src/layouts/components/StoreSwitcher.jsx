import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiCheck, FiChevronDown, FiPlus, FiSettings, FiShoppingBag } from "react-icons/fi";
import { getBusinessTypeConfig, normalizeBusinessType } from "../../config/businessModules";
import { useAuth } from "../../hooks/useAuth";

function StoreSwitcher({ initialOverrides = null, onAfterSwitch = null }) {
    const navigate = useNavigate();
    const auth = useAuth();

    const profiles = initialOverrides?.profiles ?? auth?.profiles ?? [];
    const activeProfile = initialOverrides?.activeProfile ?? auth?.activeProfile ?? auth?.profile ?? null;
    const activeProfileId = initialOverrides?.activeProfileId ?? auth?.activeProfileId ?? activeProfile?.id ?? null;
    const switchProfile = initialOverrides?.switchProfile ?? auth?.switchProfile;

    const [open, setOpen] = useState(Boolean(initialOverrides?.open));
    const containerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    if (!activeProfile && profiles.length === 0) {
        return null;
    }

    const activeBusinessType = getBusinessTypeConfig(normalizeBusinessType(activeProfile?.businessType));
    const activeName = activeProfile?.shopName || "Cửa hàng của bạn";
    const activeInitial = activeName.trim().charAt(0).toUpperCase() || "L";

    const handleSelectStore = (profileId) => {
        setOpen(false);
        if (!profileId || profileId === activeProfileId) {
            return;
        }
        const ok = switchProfile ? switchProfile(profileId) : false;
        if (ok) {
            if (typeof onAfterSwitch === "function") {
                onAfterSwitch(profileId);
            } else {
                navigate("/dashboard", { replace: false });
            }
        }
    };

    return (
        <div className="dash-store-switcher" ref={containerRef}>
            <button
                type="button"
                className="dash-store-trigger"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-label="Chuyển đổi cửa hàng"
            >
                <span className="dash-store-trigger__avatar">
                    {activeProfile?.avatarUrl ? (
                        <img src={activeProfile.avatarUrl} alt={activeName} />
                    ) : (
                        <span>{activeInitial}</span>
                    )}
                </span>
                <span className="dash-store-trigger__meta">
                    <span className="dash-store-trigger__name">{activeName}</span>
                    <span className="dash-store-trigger__type">{activeBusinessType.label}</span>
                </span>
                <FiChevronDown className={`dash-store-trigger__chevron ${open ? "is-open" : ""}`} />
            </button>

            {open && (
                <div className="dash-store-popover" role="listbox" aria-label="Danh sách cửa hàng">
                    <div className="dash-store-popover__header">
                        <FiShoppingBag />
                        <span>Cửa hàng của bạn ({profiles.length})</span>
                    </div>

                    <div className="dash-store-popover__list">
                        {profiles.map((item) => {
                            const isSelected = item.id === activeProfileId;
                            const btConfig = getBusinessTypeConfig(normalizeBusinessType(item.businessType));
                            const initial = (item.shopName || "L").trim().charAt(0).toUpperCase();
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    className={`dash-store-option ${isSelected ? "is-active" : ""}`}
                                    onClick={() => handleSelectStore(item.id)}
                                >
                                    <span className="dash-store-option__avatar">
                                        {item.avatarUrl ? (
                                            <img src={item.avatarUrl} alt={item.shopName} />
                                        ) : (
                                            <span>{initial}</span>
                                        )}
                                    </span>
                                    <span className="dash-store-option__info">
                                        <span className="dash-store-option__name">{item.shopName}</span>
                                        <span className="dash-store-option__sub">
                                            /{item.slug} · {btConfig.label}
                                        </span>
                                    </span>
                                    {isSelected && <FiCheck className="dash-store-option__check" />}
                                </button>
                            );
                        })}
                    </div>

                    <div className="dash-store-popover__footer">
                        <button
                            type="button"
                            className="dash-store-popover__action"
                            onClick={() => {
                                setOpen(false);
                                navigate("/dashboard/profile");
                            }}
                        >
                            <FiSettings />
                            <span>Quản lý cửa hàng</span>
                        </button>
                        <button
                            type="button"
                            className="dash-store-popover__action dash-store-popover__action--primary"
                            onClick={() => {
                                setOpen(false);
                                navigate("/dashboard/profile?action=create");
                            }}
                        >
                            <FiPlus />
                            <span>Tạo cửa hàng mới</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default StoreSwitcher;
