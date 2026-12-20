import { useEffect, useState } from "react";
import { FiAlertCircle, FiRefreshCw, FiRotateCcw, FiX } from "react-icons/fi";
import { formatVersioningApiError, getPageVersionById } from "../../../services/websiteService";
import WebsiteRenderer from "../renderer/WebsiteRenderer";

function VersionDetailModal({
    isOpen,
    pageId,
    versionSummary,
    assetsMap = {},
    onClose,
    onRequestRestore,
    initialOverrides = null
}) {
    const [detail, setDetail] = useState(initialOverrides?.detail || null);
    const [isLoading, setIsLoading] = useState(initialOverrides?.isLoading ?? false);
    const [error, setError] = useState(initialOverrides?.error || "");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (!isOpen || !pageId || !versionSummary?.id || initialOverrides?.skipFetch) return undefined;

        const controller = new AbortController();
        let active = true;

        (async () => {
            setIsLoading(true);
            setError("");
            try {
                const res = await getPageVersionById(pageId, versionSummary.id, {
                    signal: controller.signal
                });
                if (!active) return;
                setDetail(res?.data || null);
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                setError(formatVersioningApiError(err, "Không thể tải chi tiết phiên bản."));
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
    }, [isOpen, pageId, versionSummary?.id, reloadKey, initialOverrides?.skipFetch]);

    if (!isOpen || !versionSummary) return null;

    const resolved = detail || versionSummary;

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--preview"
            role="dialog"
            aria-modal="true"
            aria-labelledby="version-detail-title"
        >
            <div className="wb-tpl-preview-modal">
                <div className="wb-tpl-preview-modal__header">
                    <div className="wb-tpl-preview-modal__title-wrap">
                        <h3 id="version-detail-title">
                            Snapshot Version {resolved.versionNumber} (Chỉ đọc)
                        </h3>
                        {resolved.note && <span className="wb-badge wb-badge--draft">{resolved.note}</span>}
                    </div>

                    <div className="wb-tpl-preview-modal__actions">
                        <button
                            type="button"
                            className="wb-btn-primary wb-btn-sm"
                            onClick={() => onRequestRestore?.(resolved)}
                        >
                            <FiRotateCcw /> Khôi phục bản này về Draft
                        </button>
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            onClick={onClose}
                            aria-label="Đóng chi tiết phiên bản"
                        >
                            <FiX /> Đóng
                        </button>
                    </div>
                </div>

                <div className="wb-tpl-preview-modal__body">
                    {isLoading ? (
                        <div className="wb-tpl-preview-state" aria-busy="true">
                            <p>Đang tải nội dung snapshot...</p>
                        </div>
                    ) : error ? (
                        <div className="wb-tpl-preview-state">
                            <div className="wb-form-error" role="alert">
                                <FiAlertCircle /> {error}
                            </div>
                            <button
                                type="button"
                                className="wb-btn-secondary wb-btn-sm"
                                onClick={() => setReloadKey((k) => k + 1)}
                            >
                                <FiRefreshCw /> Thử lại
                            </button>
                        </div>
                    ) : detail?.documentJson ? (
                        <div className="wb-tpl-preview-frame wb-tpl-preview-frame--desktop">
                            <WebsiteRenderer
                                document={detail.documentJson}
                                device="desktop"
                                mode="preview"
                                liveData={{ assetsMap }}
                            />
                        </div>
                    ) : (
                        <div className="wb-tpl-preview-state">
                            <p>Không có dữ liệu snapshot cho phiên bản này.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default VersionDetailModal;
