import { useState } from "react";
import { FiCheck, FiCopy, FiEye, FiX } from "react-icons/fi";
import { useAuth } from "../../../hooks/useAuth";
import { resolveMediaUrl } from "../../../services/galleryService";
import ProfilePreview from "../../onboarding/components/ProfilePreview";

function PublicBioCard() {
    const { profile } = useAuth();
    const [copyStatus, setCopyStatus] = useState("idle");
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [avatarError, setAvatarError] = useState(false);

    const shopName = profile?.shopName || "Cửa hàng của bạn";
    const slug = profile?.slug || "";
    const previewUrl =
        slug && typeof window !== "undefined" ? `${window.location.origin}/public/${slug}` : "";
    const initial = shopName.trim().charAt(0).toUpperCase() || "L";
    const resolvedAvatar = resolveMediaUrl(profile?.avatarUrl);
    const showAvatar = Boolean(resolvedAvatar) && !avatarError;

    const handleCopyUrl = async () => {
        if (!previewUrl) return;
        try {
            await navigator.clipboard.writeText(previewUrl);
            setCopyStatus("copied");
            window.setTimeout(() => setCopyStatus("idle"), 2000);
        } catch {
            setCopyStatus("error");
            window.setTimeout(() => setCopyStatus("idle"), 2500);
        }
    };

    return (
        <>
            <section className="dash-card public-bio-card">
                <div className="dash-card__header">
                    <h2 className="dash-card__title">Trang Bio công khai</h2>
                    <a
                        href={previewUrl || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="dash-pill-note"
                        style={{ textDecoration: "none" }}
                    >
                        Mở trang
                    </a>
                </div>

                <div className="public-bio-identity">
                    <div className="public-bio-avatar">
                        {showAvatar ? (
                            <img
                                src={resolvedAvatar}
                                alt={shopName}
                                onError={() => setAvatarError(true)}
                            />
                        ) : (
                            <span>{initial}</span>
                        )}
                    </div>
                    <div className="public-bio-meta">
                        <div className="public-bio-name">{shopName}</div>
                        <div className="public-bio-slug">
                            {slug ? `longbio.vn/${slug}` : "@chua-co-slug"}
                        </div>
                    </div>
                </div>

                <div className="public-bio-url-box">
                    <span className="public-bio-url-label">Đường dẫn công khai</span>
                    <div className="public-bio-url-value" title={previewUrl}>
                        {previewUrl || "Chưa có liên kết"}
                    </div>
                </div>

                <p className="public-bio-hint">
                    Trang Bio công khai của bạn đã sẵn sàng để chia sẻ với khách hàng.
                </p>

                <div className="public-bio-actions">
                    <button
                        type="button"
                        className="dash-btn dash-btn--secondary"
                        onClick={handleCopyUrl}
                        disabled={!previewUrl}
                    >
                        {copyStatus === "copied" ? <FiCheck /> : <FiCopy />}
                        <span>
                            {copyStatus === "copied"
                                ? "Đã sao chép"
                                : copyStatus === "error"
                                    ? "Sao chép lỗi"
                                    : "Copy URL"}
                        </span>
                    </button>

                    <button
                        type="button"
                        className="dash-btn dash-btn--primary"
                        onClick={() => setIsPreviewOpen(true)}
                        disabled={!profile}
                    >
                        <FiEye />
                        <span>Xem trước</span>
                    </button>
                </div>
            </section>

            {isPreviewOpen && (
                <div
                    className="dash-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Xem trước trang Bio"
                    onClick={() => setIsPreviewOpen(false)}
                >
                    <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="dash-modal__header">
                            <h3 className="dash-modal__title">Xem trước Bio Page</h3>
                            <button
                                type="button"
                                className="dash-modal__close"
                                onClick={() => setIsPreviewOpen(false)}
                                aria-label="Đóng xem trước"
                            >
                                <FiX />
                            </button>
                        </div>
                        <p className="dash-modal__note">
                            Đây là bản xem trước giao diện dựa trên dữ liệu Profile hiện tại của bạn.
                        </p>
                        <ProfilePreview
                            shopName={profile?.shopName || ""}
                            slug={profile?.slug || ""}
                            bio={profile?.bio || ""}
                            avatarUrl={profile?.avatarUrl || ""}
                            themeColor={profile?.themeColor || "pink"}
                            address={profile?.address || ""}
                            phone={profile?.phone || ""}
                        />
                    </div>
                </div>
            )}
        </>
    );
}

export default PublicBioCard;
