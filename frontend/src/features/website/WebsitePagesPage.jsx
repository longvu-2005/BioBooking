import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    FiAlertCircle,
    FiEdit3,
    FiGlobe,
    FiLayout,
    FiPlus,
    FiRefreshCw
} from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import { createMySite, getMySite, listMyPages } from "../../services/websiteService";
import CreatePageModal from "./CreatePageModal";
import "./WebsitePagesPage.css";

function WebsitePagesPage() {
    const navigate = useNavigate();
    const { profile } = useAuth();

    const [site, setSite] = useState(null);
    const [pages, setPages] = useState([]);
    const [needsSiteInit, setNeedsSiteInit] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    // Site creation state
    const [siteNameInput, setSiteNameInput] = useState("");
    const [isCreatingSite, setIsCreatingSite] = useState(false);
    const [siteFormError, setSiteFormError] = useState("");

    // Page creation modal state
    const [showCreatePage, setShowCreatePage] = useState(false);

    const hasBioPage = pages.some((p) => p.pageType === "bio");

    const triggerReload = useCallback(() => {
        setIsLoading(true);
        setError("");
        setNeedsSiteInit(false);
        setReloadKey((k) => k + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;

        (async () => {
            try {
                const siteRes = await getMySite({ signal: controller.signal });
                if (!active) return;
                const loadedSite = siteRes?.data?.site || null;
                setSite(loadedSite);

                const pagesRes = await listMyPages({ signal: controller.signal });
                if (!active) return;
                setPages(pagesRes?.data?.pages || []);
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                if (err.response?.status === 404) {
                    setSite(null);
                    setPages([]);
                    setNeedsSiteInit(true);
                    setSiteNameInput(profile?.shopName || "");
                } else {
                    setError(err.response?.data?.message || "Không thể tải thông tin Website. Vui lòng thử lại.");
                }
            } finally {
                if (active) {
                    setIsLoading(false);
                }
            }
        })();

        return () => {
            active = false;
            controller.abort();
        };
    }, [profile?.shopName, reloadKey]);

    const handleCreateSite = async (e) => {
        e.preventDefault();
        setSiteFormError("");
        setIsCreatingSite(true);
        try {
            await createMySite({
                siteName: siteNameInput.trim() || profile?.shopName || "LongBio Site",
                globalTheme: { palette: profile?.themeColor || "purple" }
            });
            triggerReload();
        } catch (err) {
            setSiteFormError(err.response?.data?.message || "Không thể khởi tạo Website Site.");
        } finally {
            setIsCreatingSite(false);
        }
    };

    const handleOpenCreateModal = () => {
        setShowCreatePage(true);
    };

    const handlePageCreated = (created) => {
        setShowCreatePage(false);
        if (created?.id) {
            navigate(`/dashboard/website/builder/${created.id}`);
        } else {
            triggerReload();
        }
    };

    if (isLoading) {
        return (
            <div className="wb-pages-wrap">
                <div className="wb-pages-loading">Đang tải thông tin Website Builder...</div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="wb-pages-wrap">
                <div className="wb-pages-error" role="alert">
                    <FiAlertCircle />
                    <span>{error}</span>
                    <button type="button" className="wb-btn-secondary" onClick={triggerReload}>
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            </div>
        );
    }

    if (needsSiteInit) {
        return (
            <div className="wb-pages-wrap">
                <div className="wb-site-init-card">
                    <div className="wb-site-init-card__icon">
                        <FiGlobe />
                    </div>
                    <h2>Khởi tạo Website cho cửa hàng</h2>
                    <p>
                        Tạo Website Site để quản lý trang Bio đặt lịch và các Landing Page khuyến mãi cho cửa hàng của bạn.
                    </p>

                    {siteFormError && (
                        <div className="wb-form-error" role="alert">
                            <FiAlertCircle /> {siteFormError}
                        </div>
                    )}

                    <form onSubmit={handleCreateSite} className="wb-site-init-form">
                        <label htmlFor="siteNameInput">Tên Website</label>
                        <input
                            id="siteNameInput"
                            type="text"
                            maxLength={200}
                            value={siteNameInput}
                            onChange={(e) => setSiteNameInput(e.target.value)}
                            placeholder="Ví dụ: Mộc Studio"
                            required
                        />
                        <button type="submit" className="wb-btn-primary" disabled={isCreatingSite}>
                            {isCreatingSite ? "Đang khởi tạo..." : "Khởi tạo Website Site"}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="wb-pages-wrap">
            <div className="wb-pages-header">
                <div>
                    <h1 className="wb-pages-header__title">{site?.siteName || "Website Builder"}</h1>
                    <p className="wb-pages-header__sub">
                        Trạng thái Site: <strong>{site?.status === "published" ? "Đã xuất bản" : "Bản nháp"}</strong> · {pages.length} trang
                    </p>
                </div>
                <button type="button" className="wb-btn-primary" onClick={handleOpenCreateModal}>
                    <FiPlus /> Tạo trang mới
                </button>
            </div>

            {pages.length === 0 ? (
                <div className="wb-pages-empty">
                    <FiLayout className="wb-pages-empty__icon" />
                    <h3>Chưa có trang nào trong Website</h3>
                    <p>Hãy tạo trang Bio chính hoặc Landing Page đầu tiên để mở trình chỉnh sửa.</p>
                    <button type="button" className="wb-btn-primary" onClick={handleOpenCreateModal}>
                        <FiPlus /> Tạo trang đầu tiên
                    </button>
                </div>
            ) : (
                <div className="wb-pages-grid">
                    {pages.map((page) => (
                        <div key={page.id} className="wb-page-card">
                            <div className="wb-page-card__top">
                                <span className={`wb-badge wb-badge--${page.pageType}`}>
                                    {page.pageType === "bio" ? "Bio Page" : "Landing Page"}
                                </span>
                                <span className={`wb-badge ${page.isPublished ? "wb-badge--published" : "wb-badge--draft"}`}>
                                    {page.isPublished ? `Published v${page.publishedVersion}` : "Draft"}
                                </span>
                            </div>

                            <h3 className="wb-page-card__title">{page.name}</h3>
                            <p className="wb-page-card__slug">/{page.slug} {page.isHome ? "· Trang chủ" : ""}</p>
                            <p className="wb-page-card__meta">Bản nháp: v{page.draftVersion}</p>

                            <div className="wb-page-card__actions">
                                <button
                                    type="button"
                                    className="wb-btn-primary wb-btn-sm"
                                    onClick={() => navigate(`/dashboard/website/builder/${page.id}`)}
                                >
                                    <FiEdit3 /> Mở Builder
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <CreatePageModal
                isOpen={showCreatePage}
                site={site}
                hasBioPage={hasBioPage}
                onClose={() => setShowCreatePage(false)}
                onCreated={handlePageCreated}
            />
        </div>
    );
}

export default WebsitePagesPage;
