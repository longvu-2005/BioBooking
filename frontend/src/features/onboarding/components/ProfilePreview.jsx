import { useState } from "react";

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

function ProfilePreview({ shopName, slug, bio, avatarUrl, themeColor, address = "", phone = "" }) {
    const [imgError, setImgError] = useState(false);
    const palette = THEME_STYLES[themeColor] || THEME_STYLES.pink;
    const displayShop = shopName.trim() || "Your Shop Name";
    const initial = displayShop.charAt(0).toUpperCase();
    const showAvatar = Boolean(avatarUrl.trim()) && !imgError;

    return (
        <div className="bio-preview-card" aria-label="Bio page preview">
            <div className="bio-preview-card__banner" style={{ background: palette.headerBg }}>
                <div className="bio-preview-card__avatar" style={{ color: palette.accentText }}>
                    {showAvatar ? (
                        <img
                            key={avatarUrl.trim()}
                            src={avatarUrl.trim()}
                            alt={displayShop}
                            onError={() => setImgError(true)}
                        />
                    ) : (
                        <span>{initial}</span>
                    )}
                </div>
            </div>

            <div className="bio-preview-card__body">
                <div className="bio-preview-card__title">{displayShop}</div>
                <div
                    className="bio-preview-card__slug"
                    style={{ backgroundColor: palette.softBg, color: palette.accentText }}
                >
                    longbio.vn/{slug || "your-shop"}
                </div>
                {bio.trim() && <p className="bio-preview-card__bio">{bio.trim()}</p>}
                {(address.trim() || phone.trim()) && (
                    <div
                        style={{
                            marginTop: "10px",
                            fontSize: "12px",
                            color: "#475569",
                            display: "flex",
                            flexDirection: "column",
                            gap: "3px"
                        }}
                    >
                        {address.trim() && <span>📍 {address.trim()}</span>}
                        {phone.trim() && <span>📞 {phone.trim()}</span>}
                    </div>
                )}
                <div className="bio-preview-card__cta" style={{ backgroundColor: palette.accentBg }}>
                    Book Appointment
                </div>
            </div>
        </div>
    );
}

export default ProfilePreview;
