import { useEffect, useState } from "react";
import { FiAlertCircle, FiClock, FiEye, FiRefreshCw, FiRotateCcw, FiX } from "react-icons/fi";
import { formatVersioningApiError, listPageVersions } from "../../../services/websiteService";

function formatDateTime(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("vi-VN");
}

function VersionHistoryModal({
    isOpen,
    pageId,
    publishedVersion = null,
    onClose,
    onViewDetail,
    onRequestRestore,
    initialOverrides = null
}) {
    const [items, setItems] = useState(() => initialOverrides?.items ?? []);
    const [pagination, setPagination] = useState(
        () => initialOverrides?.pagination ?? { page: 1, limit: 10, totalItems: 0, totalPages: 1 }
    );
    const [page, setPage] = useState(1);
    const [isLoading, setIsLoading] = useState(initialOverrides?.isLoading ?? false);
    const [error, setError] = useState(initialOverrides?.error || "");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (!isOpen || !pageId || initialOverrides?.skipFetch) return undefined;

        const controller = new AbortController();
        let active = true;

        (async () => {
            setIsLoading(true);
            setError("");
            try {
                const res = await listPageVersions(pageId, { page, limit: 10 }, { signal: controller.signal });
                if (!active) return;
                const data = res?.data || {};
                setItems(Array.isArray(data.items) ? data.items : []);
                if (data.pagination) {
                    setPagination(data.pagination);
                }
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                setError(formatVersioningApiError(err, "Không thể tải lịch sử phiên bản."));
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
    }, [isOpen, pageId, page, reloadKey, initialOverrides?.skipFetch]);

    if (!isOpen) return null;

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--version"
            role="dialog"
            aria-modal="true"
            aria-labelledby="version-history-title"
        >
            <div className="wb-modal wb-modal--wide wb-version-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="version-history-title">Lịch sử phiên bản (Published Versions)</h3>
                        <p className="wb-modal__sub">
                            Các bản chụp bất biến được tạo mỗi lần Xuất bản.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        aria-label="Đóng lịch sử phiên bản"
                    >
                        <FiX />
                    </button>
                </div>

                {isLoading ? (
                    <div className="wb-version-list" aria-busy="true" aria-label="Đang tải lịch sử phiên bản">
                        <div className="wb-version-skeleton" />
                        <div className="wb-version-skeleton" />
                    </div>
                ) : error ? (
                    <div className="wb-asset-state" role="alert">
                        <FiAlertCircle />
                        <p>{error}</p>
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            onClick={() => setReloadKey((k) => k + 1)}
                        >
                            <FiRefreshCw /> Thử lại
                        </button>
                    </div>
                ) : items.length === 0 ? (
                    <div className="wb-asset-state">
                        <FiClock />
                        <p>Trang này chưa có phiên bản xuất bản nào.</p>
                    </div>
                ) : (
                    <div className="wb-version-list">
                        {items.map((ver) => {
                            const isCurrentPub =
                                publishedVersion !== null && Number(ver.versionNumber) === Number(publishedVersion);
                            return (
                                <div key={ver.id} className="wb-version-row">
                                    <div className="wb-version-row__main">
                                        <div className="wb-version-row__title">
                                            <strong>Version {ver.versionNumber}</strong>
                                            {isCurrentPub && (
                                                <span className="wb-badge wb-badge--published">Đang xuất bản</span>
                                            )}
                                        </div>
                                        <p className="wb-version-row__note">
                                            {ver.note || "Không có ghi chú"}
                                        </p>
                                        <small className="wb-version-row__meta">
                                            {formatDateTime(ver.createdAt)}
                                            {ver.createdByName ? ` · Bởi ${ver.createdByName}` : ""}
                                        </small>
                                    </div>
                                    <div className="wb-version-row__actions">
                                        <button
                                            type="button"
                                            className="wb-btn-secondary wb-btn-sm"
                                            onClick={() => onViewDetail?.(ver)}
                                        >
                                            <FiEye /> Xem chi tiết
                                        </button>
                                        <button
                                            type="button"
                                            className="wb-btn-primary wb-btn-sm"
                                            onClick={() => onRequestRestore?.(ver)}
                                        >
                                            <FiRotateCcw /> Khôi phục
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {pagination.totalPages > 1 && (
                    <div className="wb-asset-pagination">
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                            Trước
                        </button>
                        <span>
                            Trang {pagination.page}/{pagination.totalPages} ({pagination.totalItems} phiên bản)
                        </span>
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            disabled={page >= pagination.totalPages}
                            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                        >
                            Sau
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default VersionHistoryModal;
