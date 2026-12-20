import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    FiAlertCircle,
    FiCheck,
    FiEye,
    FiFilePlus,
    FiLayout,
    FiRefreshCw,
    FiSearch,
    FiX
} from "react-icons/fi";
import {
    createPage,
    createPageFromTemplate,
    getTemplatePreview,
    getTemplates
} from "../../services/websiteService";
import TemplatePreviewModal from "./TemplatePreviewModal";
import { buildPublicPageUrlPreview, sanitizeManualSlugInput, slugifyVietnamese } from "./slugUtils";

const CATEGORY_OPTIONS = [
    { id: "all", label: "Tất cả" },
    { id: "personal", label: "Cá nhân" },
    { id: "beauty", label: "Làm đẹp" },
    { id: "spa", label: "Spa" },
    { id: "restaurant", label: "Nhà hàng" },
    { id: "photography", label: "Nhiếp ảnh" },
    { id: "portfolio", label: "Portfolio" },
    { id: "business", label: "Doanh nghiệp" }
];

function CreatePageModal({
    isOpen,
    site,
    hasBioPage = false,
    onClose,
    onCreated,
    initialOverrides = null
}) {
    const defaultPageType = initialOverrides?.pageType || (hasBioPage ? "landing" : "bio");

    const [pageType, setPageType] = useState(defaultPageType);
    const [selectionMode, setSelectionMode] = useState(initialOverrides?.selectionMode || "template");
    const [selectedTemplate, setSelectedTemplate] = useState(initialOverrides?.selectedTemplate || null);

    const [category, setCategory] = useState(initialOverrides?.category || "all");
    const [searchInput, setSearchInput] = useState(initialOverrides?.searchInput || "");
    const [debouncedSearch, setDebouncedSearch] = useState(initialOverrides?.searchInput || "");

    const [templates, setTemplates] = useState(() => initialOverrides?.templates ?? []);
    const [isLoadingTemplates, setIsLoadingTemplates] = useState(initialOverrides?.isLoadingTemplates ?? false);
    const [templatesError, setTemplatesError] = useState(initialOverrides?.templatesError || "");
    const [templatesReloadKey, setTemplatesReloadKey] = useState(0);

    const [pageName, setPageName] = useState(initialOverrides?.pageName || "");
    const [pageSlug, setPageSlug] = useState(initialOverrides?.pageSlug || "");
    const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
    const [pageSeoDesc, setPageSeoDesc] = useState(initialOverrides?.pageSeoDesc || "");
    const [isHome, setIsHome] = useState(
        initialOverrides?.isHome !== undefined ? initialOverrides.isHome : defaultPageType === "bio"
    );

    const [formError, setFormError] = useState(initialOverrides?.formError || "");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [previewTemplate, setPreviewTemplate] = useState(null);
    const [previewData, setPreviewData] = useState(null);
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);
    const [previewError, setPreviewError] = useState("");
    const previewRequestIdRef = useRef(0);

    // Debounce search input (300ms)
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    // Fetch system templates when modal is open (unless pre-seeded for static SSR)
    useEffect(() => {
        if (!isOpen || initialOverrides?.skipFetch) return undefined;

        const controller = new AbortController();
        let active = true;

        (async () => {
            setIsLoadingTemplates(true);
            setTemplatesError("");
            try {
                const params = {
                    pageType,
                    limit: 50
                };
                if (category && category !== "all") {
                    params.category = category;
                }
                if (debouncedSearch) {
                    params.search = debouncedSearch;
                }

                const res = await getTemplates(params, { signal: controller.signal });
                if (!active) return;

                const list = res?.data?.templates || [];
                setTemplates(list);
                setSelectedTemplate((prev) => {
                    if (!prev) return null;
                    return list.find((item) => item.id === prev.id) || null;
                });
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                setTemplatesError(err.response?.data?.message || "Không thể tải thư viện mẫu website.");
            } finally {
                if (active) {
                    setIsLoadingTemplates(false);
                }
            }
        })();

        return () => {
            active = false;
            controller.abort();
        };
    }, [isOpen, pageType, category, debouncedSearch, templatesReloadKey, initialOverrides?.skipFetch]);

    const handleChangePageType = (nextType) => {
        if (nextType === "bio" && hasBioPage) return;
        setPageType(nextType);
        setSelectedTemplate(null);
        setFormError("");
        if (nextType !== "bio") {
            setIsHome(false);
        }
    };

    const handleSelectBlank = () => {
        setSelectionMode("blank");
        setSelectedTemplate(null);
        setFormError("");
    };

    const handleSelectTemplate = (tpl) => {
        setSelectionMode("template");
        setSelectedTemplate(tpl);
        setFormError("");
    };

    const handleNameChange = (value) => {
        setPageName(value);
        if (!isSlugManuallyEdited) {
            setPageSlug(slugifyVietnamese(value));
        }
    };

    const handleSlugChange = (value) => {
        setIsSlugManuallyEdited(true);
        setPageSlug(sanitizeManualSlugInput(value));
    };

    const handleResetFilters = () => {
        setCategory("all");
        setSearchInput("");
        setDebouncedSearch("");
    };

    const loadPreview = useCallback(async (tpl) => {
        if (!tpl) return;
        const reqId = ++previewRequestIdRef.current;
        setPreviewTemplate(tpl);
        setPreviewData(null);
        setPreviewError("");
        setIsLoadingPreview(true);

        try {
            const res = await getTemplatePreview(tpl.id);
            if (previewRequestIdRef.current !== reqId) return;
            setPreviewData(res?.data || null);
        } catch (err) {
            if (previewRequestIdRef.current !== reqId) return;
            setPreviewError(err.response?.data?.message || "Không thể tải bản xem trước mẫu.");
        } finally {
            if (previewRequestIdRef.current === reqId) {
                setIsLoadingPreview(false);
            }
        }
    }, []);

    const handleClosePreview = () => {
        previewRequestIdRef.current += 1;
        setPreviewTemplate(null);
        setPreviewData(null);
        setPreviewError("");
        setIsLoadingPreview(false);
    };

    const handleUsePreviewedTemplate = (tpl) => {
        handleSelectTemplate(tpl);
        handleClosePreview();
    };

    const urlPreview = useMemo(
        () => buildPublicPageUrlPreview({ pageType, isHome, slug: pageSlug }),
        [pageType, isHome, pageSlug]
    );

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        const trimmedName = pageName.trim();
        const normalizedSlug = slugifyVietnamese(pageSlug);

        if (!trimmedName) {
            setFormError("Vui lòng nhập tên trang.");
            return;
        }
        if (!normalizedSlug) {
            setFormError("Slug URL không hợp lệ. Chỉ dùng chữ cái không dấu, số và dấu gạch ngang.");
            return;
        }
        if (selectionMode === "template" && !selectedTemplate) {
            setFormError("Vui lòng chọn một mẫu website hoặc chọn Trang trống (Blank Page).");
            return;
        }

        setIsSubmitting(true);
        setFormError("");

        try {
            const basePayload = {
                name: trimmedName,
                slug: normalizedSlug,
                pageType,
                seoDescription: pageSeoDesc.trim() || undefined,
                isHome: pageType === "bio" ? isHome : false
            };

            const res =
                selectionMode === "template" && selectedTemplate
                    ? await createPageFromTemplate({
                          ...basePayload,
                          siteId: site?.id,
                          templateId: selectedTemplate.id
                      })
                    : await createPage(basePayload);

            const created = res?.data?.page;
            if (created?.id) {
                onCreated?.(created);
            } else {
                setFormError("Tạo trang thành công nhưng không nhận được thông tin trang mới.");
            }
        } catch (err) {
            setFormError(err.response?.data?.message || "Không thể tạo trang mới. Vui lòng thử lại.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <>
            <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="create-page-title">
                <div className="wb-modal wb-modal--wide">
                    <div className="wb-modal__head">
                        <div>
                            <h3 id="create-page-title">Tạo trang website mới</h3>
                            <p className="wb-modal__sub">
                                Chọn loại trang, bắt đầu từ mẫu thiết kế sẵn hoặc trang trắng.
                            </p>
                        </div>
                        <button
                            type="button"
                            className="wb-icon-close-btn"
                            onClick={onClose}
                            disabled={isSubmitting}
                            aria-label="Đóng hộp thoại tạo trang"
                        >
                            <FiX />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="wb-create-flow">
                        <div className="wb-create-section">
                            <span className="wb-create-section__label">1. Loại trang</span>
                            <div className="wb-type-switch" role="radiogroup" aria-label="Loại trang">
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={pageType === "bio"}
                                    disabled={hasBioPage}
                                    className={`wb-type-option ${pageType === "bio" ? "is-active" : ""}`}
                                    onClick={() => handleChangePageType("bio")}
                                >
                                    <strong>Bio Page</strong>
                                    <span>{hasBioPage ? "Website đã có Bio Page" : "Trang Bio & đặt lịch chính"}</span>
                                </button>
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={pageType === "landing"}
                                    className={`wb-type-option ${pageType === "landing" ? "is-active" : ""}`}
                                    onClick={() => handleChangePageType("landing")}
                                >
                                    <strong>Landing Page</strong>
                                    <span>Trang giới thiệu dịch vụ hoặc khuyến mãi</span>
                                </button>
                            </div>
                        </div>

                        <div className="wb-create-section">
                            <div className="wb-create-section__head">
                                <span className="wb-create-section__label">2. Chọn mẫu hoặc Trang trống</span>
                                <div className="wb-tpl-search-wrap">
                                    <FiSearch className="wb-tpl-search-wrap__icon" />
                                    <input
                                        type="text"
                                        value={searchInput}
                                        onChange={(e) => setSearchInput(e.target.value)}
                                        placeholder="Tìm mẫu..."
                                        aria-label="Tìm kiếm mẫu website"
                                    />
                                    {searchInput && (
                                        <button
                                            type="button"
                                            className="wb-tpl-search-wrap__clear"
                                            onClick={() => setSearchInput("")}
                                            aria-label="Xóa từ khóa tìm kiếm"
                                        >
                                            <FiX />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="wb-tpl-categories" role="tablist" aria-label="Danh mục mẫu">
                                {CATEGORY_OPTIONS.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={category === cat.id}
                                        className={`wb-cat-chip ${category === cat.id ? "is-active" : ""}`}
                                        onClick={() => setCategory(cat.id)}
                                    >
                                        {cat.label}
                                    </button>
                                ))}
                            </div>

                            <div className="wb-tpl-gallery">
                                <button
                                    type="button"
                                    className={`wb-tpl-card wb-tpl-card--blank ${
                                        selectionMode === "blank" ? "is-selected" : ""
                                    }`}
                                    onClick={handleSelectBlank}
                                >
                                    <div className="wb-tpl-card__thumb wb-tpl-card__thumb--blank">
                                        <FiFilePlus />
                                        <span>Blank Page</span>
                                    </div>
                                    <div className="wb-tpl-card__body">
                                        <div className="wb-tpl-card__title-row">
                                            <strong>Trang trống (Blank Page)</strong>
                                            {selectionMode === "blank" && (
                                                <span className="wb-tpl-selected-pill">
                                                    <FiCheck /> Đã chọn
                                                </span>
                                            )}
                                        </div>
                                        <p>Tự thiết kế từ đầu bằng cách kéo thả các thành phần trong Builder.</p>
                                    </div>
                                </button>

                                {isLoadingTemplates ? (
                                    <>
                                        <div className="wb-tpl-skeleton" aria-busy="true" aria-label="Đang tải mẫu" />
                                        <div className="wb-tpl-skeleton" aria-hidden="true" />
                                    </>
                                ) : templatesError ? (
                                    <div className="wb-tpl-state-box">
                                        <div className="wb-form-error" role="alert">
                                            <FiAlertCircle /> {templatesError}
                                        </div>
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            onClick={() => setTemplatesReloadKey((k) => k + 1)}
                                        >
                                            <FiRefreshCw /> Thử lại
                                        </button>
                                    </div>
                                ) : templates.length === 0 ? (
                                    <div className="wb-tpl-state-box">
                                        <p>Không có mẫu phù hợp với bộ lọc hiện tại.</p>
                                        {(category !== "all" || searchInput) && (
                                            <button
                                                type="button"
                                                className="wb-btn-secondary wb-btn-sm"
                                                onClick={handleResetFilters}
                                            >
                                                Xóa bộ lọc
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    templates.map((tpl) => {
                                        const isSelected =
                                            selectionMode === "template" && selectedTemplate?.id === tpl.id;
                                        return (
                                            <div
                                                key={tpl.id}
                                                className={`wb-tpl-card ${isSelected ? "is-selected" : ""}`}
                                            >
                                                <div className="wb-tpl-card__thumb">
                                                    {tpl.thumbnailUrl ? (
                                                        <img src={tpl.thumbnailUrl} alt={tpl.name} />
                                                    ) : (
                                                        <div className="wb-tpl-card__placeholder">
                                                            <FiLayout />
                                                            <span>{tpl.category || "template"}</span>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="wb-tpl-card__body">
                                                    <div className="wb-tpl-card__title-row">
                                                        <strong>{tpl.name}</strong>
                                                        {isSelected && (
                                                            <span className="wb-tpl-selected-pill">
                                                                <FiCheck /> Đã chọn
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p>{tpl.description || "Mẫu giao diện chuẩn LongBio."}</p>
                                                    <div className="wb-tpl-card__actions">
                                                        <button
                                                            type="button"
                                                            className="wb-btn-secondary wb-btn-sm"
                                                            onClick={() => loadPreview(tpl)}
                                                        >
                                                            <FiEye /> Xem trước
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="wb-btn-primary wb-btn-sm"
                                                            onClick={() => handleSelectTemplate(tpl)}
                                                        >
                                                            {isSelected ? "Đang chọn" : "Chọn mẫu"}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        <div className="wb-create-section">
                            <span className="wb-create-section__label">
                                3. Thông tin trang ·{" "}
                                <em>
                                    {selectionMode === "blank"
                                        ? "Trang trống"
                                        : selectedTemplate
                                        ? `Mẫu: ${selectedTemplate.name}`
                                        : "Chưa chọn mẫu"}
                                </em>
                            </span>

                            {formError && (
                                <div className="wb-form-error" role="alert">
                                    <FiAlertCircle /> {formError}
                                </div>
                            )}

                            <div className="wb-create-fields-grid">
                                <div className="wb-field">
                                    <label htmlFor="pageName">Tên trang</label>
                                    <input
                                        id="pageName"
                                        type="text"
                                        maxLength={200}
                                        value={pageName}
                                        onChange={(e) => handleNameChange(e.target.value)}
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
                                        onChange={(e) => handleSlugChange(e.target.value)}
                                        placeholder="vi-du: khuyen-mai-he"
                                        required
                                    />
                                    <span className="wb-field__hint">Đường dẫn dự kiến: {urlPreview}</span>
                                </div>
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
                        </div>

                        <div className="wb-modal-actions">
                            <button
                                type="button"
                                className="wb-btn-secondary"
                                onClick={onClose}
                                disabled={isSubmitting}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="wb-btn-primary"
                                disabled={
                                    isSubmitting || (selectionMode === "template" && !selectedTemplate)
                                }
                            >
                                {isSubmitting ? "Đang tạo..." : "Tạo & Mở Builder"}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <TemplatePreviewModal
                isOpen={Boolean(previewTemplate)}
                template={previewTemplate}
                previewData={previewData}
                isLoading={isLoadingPreview}
                error={previewError}
                onRetry={() => loadPreview(previewTemplate)}
                onClose={handleClosePreview}
                onUseTemplate={handleUsePreviewedTemplate}
            />
        </>
    );
}

export default CreatePageModal;
