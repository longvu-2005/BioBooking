import { useState } from "react";
import { FiExternalLink, FiGlobe, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import { resolveMediaUrl } from "../../../services/galleryService";

const THEME_STYLES = {
    pink: {
        headerBg: "linear-gradient(135deg, #f472b6 0%, #ec4899 100%)",
        accentBg: "#ec4899",
        softBg: "#fdf2f8",
        accentText: "#be185d"
    },
    purple: {
        headerBg: "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)",
        accentBg: "#7c3aed",
        softBg: "#f5f3ff",
        accentText: "#6d28d9"
    },
    blue: {
        headerBg: "linear-gradient(135deg, #60a5fa 0%, #2563eb 100%)",
        accentBg: "#2563eb",
        softBg: "#eff6ff",
        accentText: "#1d4ed8"
    },
    green: {
        headerBg: "linear-gradient(135deg, #34d399 0%, #059669 100%)",
        accentBg: "#059669",
        softBg: "#ecfdf5",
        accentText: "#047857"
    },
    orange: {
        headerBg: "linear-gradient(135deg, #fb923c 0%, #ea580c 100%)",
        accentBg: "#ea580c",
        softBg: "#fff7ed",
        accentText: "#c2410c"
    }
};

function ProfilePreview({
    shopName = "",
    slug = "",
    bio = "",
    avatarUrl = "",
    coverImageUrl = "",
    themeColor = "pink",
    address = "",
    phone = "",
    publicEmail = "",
    zaloUrl = "",
    facebookUrl = "",
    instagramUrl = "",
    tiktokUrl = "",
    websiteUrl = "",
    businessTypeLabel = "",
    galleryItems = [],
    showPublicLink = false
}) {
    const [failedAvatarSrc, setFailedAvatarSrc] = useState("");
    const [failedCoverSrc, setFailedCoverSrc] = useState("");
    const palette = THEME_STYLES[themeColor] || THEME_STYLES.pink;
    const displayShop = shopName.trim() || "Tên cửa hàng của bạn";
    const initial = displayShop.charAt(0).toUpperCase();

    const resolvedAvatar = resolveMediaUrl(avatarUrl);
    const resolvedCover = resolveMediaUrl(coverImageUrl);
    const showAvatar = Boolean(resolvedAvatar) && failedAvatarSrc !== resolvedAvatar;
    const showCover = Boolean(resolvedCover) && failedCoverSrc !== resolvedCover;

    const socialChips = [
        zaloUrl?.trim() ? { key: "zalo", label: "Zalo" } : null,
        facebookUrl?.trim() ? { key: "fb", label: "Facebook" } : null,
        instagramUrl?.trim() ? { key: "ig", label: "Instagram" } : null,
        tiktokUrl?.trim() ? { key: "tt", label: "TikTok" } : null,
        websiteUrl?.trim() ? { key: "web", label: "Website" } : null
    ].filter(Boolean);

    const activeGallery = Array.isArray(galleryItems)
        ? galleryItems.filter((item) => item && item.isActive !== false).slice(0, 6)
        : [];

    return (
        <div className="bio-preview-card" aria-label="Bio page preview">
            <div
                className={`bio-preview-card__banner ${showCover ? "has-cover" : ""}`}
                style={{ background: palette.headerBg }}
            >
                {showCover && (
                    <img
                        key={resolvedCover}
                        src={resolvedCover}
                        alt={`Ảnh bìa ${displayShop}`}
                        className="bio-preview-card__cover-img"
                        onError={() => setFailedCoverSrc(resolvedCover)}
                    />
                )}
                <div className="bio-preview-card__avatar" style={{ color: palette.accentText }}>
                    {showAvatar ? (
                        <img
                            key={resolvedAvatar}
                            src={resolvedAvatar}
                            alt={displayShop}
                            onError={() => setFailedAvatarSrc(resolvedAvatar)}
                        />
                    ) : (
                        <span>{initial}</span>
                    )}
                </div>
            </div>

            <div className="bio-preview-card__body">
                {businessTypeLabel && (
                    <span
                        className="bio-preview-card__type-badge"
                        style={{ backgroundColor: palette.softBg, color: palette.accentText }}
                    >
                        {businessTypeLabel}
                    </span>
                )}
                <div className="bio-preview-card__title">{displayShop}</div>
                <div
                    className="bio-preview-card__slug"
                    style={{ backgroundColor: palette.softBg, color: palette.accentText }}
                >
                    longbio.vn/{slug || "your-shop"}
                </div>
                {bio.trim() && <p className="bio-preview-card__bio">{bio.trim()}</p>}

                {(address.trim() || phone.trim() || publicEmail.trim()) && (
                    <div className="bio-preview-card__contact-list">
                        {address.trim() && (
                            <span><FiMapPin size={12} /> {address.trim()}</span>
                        )}
                        {phone.trim() && (
                            <span><FiPhone size={12} /> {phone.trim()}</span>
                        )}
                        {publicEmail.trim() && (
                            <span><FiMail size={12} /> {publicEmail.trim()}</span>
                        )}
                    </div>
                )}

                {socialChips.length > 0 && (
                    <div className="bio-preview-card__socials" aria-label="Liên kết mạng xã hội">
                        {socialChips.map((chip) => (
                            <span key={chip.key} className="bio-preview-card__social-pill">
                                <FiGlobe size={11} /> {chip.label}
                            </span>
                        ))}
                    </div>
                )}

                {activeGallery.length > 0 && (
                    <div className="bio-preview-card__gallery" aria-label="Xem trước thư viện ảnh">
                        <div className="bio-preview-card__gallery-title">Thư viện hình ảnh</div>
                        <div className="bio-preview-card__gallery-grid">
                            {activeGallery.map((item) => (
                                <div key={item.id} className="bio-preview-card__gallery-thumb">
                                    <img
                                        src={resolveMediaUrl(item.imageUrl)}
                                        alt={item.caption || "Ảnh thư viện"}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="bio-preview-card__cta" style={{ backgroundColor: palette.accentBg }}>
                    Xem trang Bio &amp; Tương tác
                </div>

                {showPublicLink && slug?.trim() && (
                    <a
                        href={`/public/${slug.trim()}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bio-preview-card__public-link"
                    >
                        <span>Mở trang Bio công khai</span>
                        <FiExternalLink size={13} />
                    </a>
                )}
            </div>
        </div>
    );
}

export default ProfilePreview;
