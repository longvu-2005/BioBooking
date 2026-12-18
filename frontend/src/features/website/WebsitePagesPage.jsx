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
import { createMySite, createPage, getMySite, listMyPages } from "../../services/websiteService";
import "./WebsitePagesPage.css";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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
    const [pageType, setPageType] = useState("bio");
    const [pageName, setPageName] = useState("");
    const [pageSlug, setPageSlug] = useState("");
    const [pageSeoDesc, setPageSeoDesc] = useState("");
    const [isHome, setIsHome] = useState(false);
    const [isCreatingPage, setIsCreatingPage] = useState(false);
    const [pageFormError, setPageFormError] = useState("");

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
        const defaultType = hasBioPage ? "landing" : "bio";
        setPageType(defaultType);
        setPageName(defaultType === "bio" ? "Trang đặt lịch chính" : "");
        setPageSlug(defaultType === "bio" ? "home" : "");
        setPageSeoDesc("");
        setIsHome(defaultType === "bio");
        setPageFormError("");
        setShowCreatePage(true);
    };

    const handleCreatePage = async (e) => {
        e.preventDefault();
        setPageFormError("");

        const trimmedName = pageName.trim();
        const normalizedSlug = pageSlug.trim().toLowerCase();

        if (!trimmedName) {
            setPageFormError("Vui lòng nhập tên trang.");
            return;
        }
        if (!normalizedSlug || !SLUG_REGEX.test(normalizedSlug)) {
            setPageFormError("Slug chỉ được chứa chữ thường, số và dấu gạch ngang (ví dụ: khuyen-mai).");
            return;
        }

        setIsCreatingPage(true);
        try {
            const res = await createPage({
                pageType,
                name: trimmedName,
                slug: normalizedSlug,
                seoDescription: pageSeoDesc.trim() || undefined,
                isHome: pageType === "bio" ? isHome : false
            });
            const created = res?.data?.page;
            setShowCreatePage(false);
            if (created?.id) {
                navigate(`/dashboard/website/builder/${created.id}`);
            } else {
                triggerReload();
            }
        } catch (err) {
            setPageFormError(err.response?.data?.message || "Không thể tạo trang mới.");
        } finally {
            setIsCreatingPage(false);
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

            {showCreatePage && (
                <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="create-page-title">
                    <div className="wb-modal">
                        <h3 id="create-page-title">Tạo trang website mới</h3>
                        {pageFormError && (
                            <div className="wb-form-error" role="alert">
                                <FiAlertCircle /> {pageFormError}
                            </div>
                        )}
                        <form onSubmit={handleCreatePage} className="wb-modal-form">
                            <div className="wb-field">
                                <label htmlFor="pageType">Loại trang</label>
                                <select
                                    id="pageType"
                                    value={pageType}
                                    onChange={(e) => {
                                        const next = e.target.value;
                                        setPageType(next);
                                        if (next !== "bio") setIsHome(false);
                                    }}
                                >
                                    {!hasBioPage && <option value="bio">Bio / Booking Page (Mỗi site tối đa 1)</option>}
                                    <option value="landing">Landing Page</option>
                                </select>
                            </div>

                            <div className="wb-field">
                                <label htmlFor="pageName">Tên trang</label>
                                <input
                                    id="pageName"
                                    type="text"
                                    maxLength={200}
                                    value={pageName}
                                    onChange={(e) => setPageName(e.target.value)}
                                    placeholder="Ví dụ: Khuyến mãi mùa hè"
                                    required
                                />
                            </div>

                            <div className="wb-field">
                                <label htmlFor="pageSlug">Slug URL</label>
                                <input
                                    id="pageSlug"
                                    type="text"
                                    maxLength={100}
                                    value={pageSlug}
                                    onChange={(e) => setPageSlug(e.target.value)}
                                    placeholder="vi-du: khuyen-mai-he"
                                    required
                                />
                            </div>

                            <div className="wb-field">
                                <label htmlFor="pageSeoDesc">Mô tả SEO (tuỳ chọn)</label>
                                <input
                                    id="pageSeoDesc"
                                    type="text"
                                    maxLength={500}
                                    value={pageSeoDesc}
                                    onChange={(e) => setPageSeoDesc(e.target.value)}
                                    placeholder="Mô tả ngắn gọn nội dung trang"
                                />
                            </div>

                            {pageType === "bio" && (
                                <label className="wb-checkbox">
                                    <input
                                        type="checkbox"
                                        checked={isHome}
                                        onChange={(e) => setIsHome(e.target.checked)}
                                    />
                                    <span>Đặt làm trang chủ (Home Page)</span>
                                </label>
                            )}

                            <div className="wb-modal-actions">
                                <button
                                    type="button"
                                    className="wb-btn-secondary"
                                    onClick={() => setShowCreatePage(false)}
                                    disabled={isCreatingPage}
                                >
                                    Hủy
                                </button>
                                <button type="submit" className="wb-btn-primary" disabled={isCreatingPage}>
                                    {isCreatingPage ? "Đang tạo..." : "Tạo & Mở Builder"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default WebsitePagesPage;
