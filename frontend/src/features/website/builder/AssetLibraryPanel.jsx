import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    FiAlertCircle,
    FiCheck,
    FiEye,
    FiImage,
    FiRefreshCw,
    FiSearch,
    FiTrash2,
    FiUpload,
    FiX
} from "react-icons/fi";
import {
    deleteAsset,
    formatAssetApiError,
    getAssets,
    uploadAsset
} from "../../../services/websiteService";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const MIME_FILTERS = [
    { id: "", label: "Tất cả" },
    { id: "image/jpeg", label: "JPEG" },
    { id: "image/png", label: "PNG" },
    { id: "image/webp", label: "WebP" }
];

function formatBytes(bytes) {
    const num = Number(bytes || 0);
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMimeShort(mime) {
    if (mime === "image/jpeg") return "JPEG";
    if (mime === "image/png") return "PNG";
    if (mime === "image/webp") return "WebP";
    return String(mime || "IMG").toUpperCase();
}

function formatDateShort(dateVal) {
    if (!dateVal) return "";
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("vi-VN");
}

function validateClientImageFile(file) {
    if (!file) return "Tệp không hợp lệ.";
    const type = String(file.type || "").toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(type)) {
        return "Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP (không hỗ trợ SVG).";
    }
    if (file.size === 0) {
        return "Tệp ảnh rỗng.";
    }
    if (file.size > MAX_FILE_BYTES) {
        return "Kích thước ảnh vượt quá giới hạn 2 MB.";
    }
    return null;
}

function AssetLibraryPanel({
    mode = "sidebar",
    selectedIds = [],
    maxSelection = 24,
    onSelectSingle,
    onConfirmMulti,
    onInsertToSelected,
    canInsertToSelected = false,
    onAssetUploaded,
    onAssetDeleted,
    onUploadingStateChange,
    initialOverrides = null
}) {
    const fileInputRef = useRef(null);
    const [assets, setAssets] = useState(() => initialOverrides?.assets ?? []);
    const [pagination, setPagination] = useState(
        () => initialOverrides?.pagination ?? { page: 1, limit: 12, total: 0, totalPages: 1 }
    );
    const [page, setPage] = useState(1);
    const [mimeFilter, setMimeFilter] = useState(initialOverrides?.mimeFilter || "");
    const [searchQuery, setSearchQuery] = useState(initialOverrides?.searchQuery || "");
    const [isLoading, setIsLoading] = useState(initialOverrides?.isLoading ?? false);
    const [error, setError] = useState(initialOverrides?.error || "");
    const [reloadKey, setReloadKey] = useState(0);

    const [uploadQueue, setUploadQueue] = useState(() => initialOverrides?.uploadQueue ?? []);
    const [actionError, setActionError] = useState("");
    const [deletingId, setDeletingId] = useState(null);
    const [previewAsset, setPreviewAsset] = useState(initialOverrides?.previewAsset || null);

    const [multiPicked, setMultiPicked] = useState(() => new Set(selectedIds.map((id) => String(id).toLowerCase())));

    const isUploading = uploadQueue.some((item) => item.status === "uploading");

    useEffect(() => {
        onUploadingStateChange?.(isUploading);
    }, [isUploading, onUploadingStateChange]);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;

        const controller = new AbortController();
        let active = true;

        (async () => {
            setIsLoading(true);
            setError("");
            try {
                const params = { page, limit: 12 };
                if (mimeFilter) params.mimeType = mimeFilter;
                const res = await getAssets(params, { signal: controller.signal });
                if (!active) return;
                const data = res?.data || {};
                setAssets(Array.isArray(data.assets) ? data.assets : []);
                if (data.pagination) {
                    setPagination(data.pagination);
                }
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                setError(formatAssetApiError(err, "Không thể tải thư viện hình ảnh."));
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
    }, [page, mimeFilter, reloadKey, initialOverrides?.skipFetch]);

    const filteredAssets = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return assets;
        return assets.filter((a) => String(a.fileName || "").toLowerCase().includes(q));
    }, [assets, searchQuery]);

    const uploadSingleTask = useCallback(
        async (task) => {
            setUploadQueue((prev) =>
                prev.map((item) =>
                    item.id === task.id ? { ...item, status: "uploading", progress: 0, error: "" } : item
                )
            );
            try {
                const res = await uploadAsset(task.file, {
                    onUploadProgress: (evt) => {
                        if (!evt.total) return;
                        const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
                        setUploadQueue((prev) =>
                            prev.map((item) => (item.id === task.id ? { ...item, progress: pct } : item))
                        );
                    }
                });
                const created = res?.data?.asset;
                setUploadQueue((prev) =>
                    prev.map((item) => (item.id === task.id ? { ...item, status: "done", progress: 100 } : item))
                );
                if (created) {
                    setAssets((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
                    onAssetUploaded?.(created);
                }
            } catch (err) {
                setUploadQueue((prev) =>
                    prev.map((item) =>
                        item.id === task.id
                            ? { ...item, status: "error", error: formatAssetApiError(err, "Tải lên thất bại.") }
                            : item
                    )
                );
            }
        },
        [onAssetUploaded]
    );

    const handleFilesChosen = async (fileList) => {
        const files = Array.from(fileList || []);
        if (files.length === 0) return;

        const nextTasks = files.map((file, idx) => {
            const validationErr = validateClientImageFile(file);
            return {
                id: `${Date.now()}_${idx}_${file.name}`,
                file,
                name: file.name,
                status: validationErr ? "error" : "pending",
                progress: 0,
                error: validationErr || ""
            };
        });

        setUploadQueue((prev) => [...nextTasks, ...prev].slice(0, 10));

        for (const task of nextTasks) {
            if (task.status === "pending") {
                await uploadSingleTask(task);
            }
        }
    };

    const handleDeleteAsset = async (asset) => {
        if (!asset?.id || deletingId) return;
        setDeletingId(asset.id);
        setActionError("");
        try {
            await deleteAsset(asset.id);
            setAssets((prev) => prev.filter((item) => item.id !== asset.id));
            if (previewAsset?.id === asset.id) {
                setPreviewAsset(null);
            }
            onAssetDeleted?.(asset.id);
        } catch (err) {
            setActionError(formatAssetApiError(err, "Không thể xóa hình ảnh."));
        } finally {
            setDeletingId(null);
        }
    };

    const toggleMultiPick = (asset) => {
        const id = String(asset.id).toLowerCase();
        setMultiPicked((prev) => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else if (next.size < maxSelection) {
                next.add(id);
            } else {
                setActionError(`Chỉ được chọn tối đa ${maxSelection} ảnh cho Gallery.`);
            }
            return next;
        });
    };

    const selectedSet = useMemo(
        () => new Set(selectedIds.map((id) => String(id).toLowerCase())),
        [selectedIds]
    );

    return (
        <div className={`wb-asset-lib ${mode === "sidebar" ? "wb-asset-lib--sidebar" : ""}`}>
            <div className="wb-asset-lib__toolbar">
                <div className="wb-asset-lib__search">
                    <FiSearch aria-hidden="true" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm theo tên ảnh..."
                        aria-label="Tìm kiếm hình ảnh"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            className="wb-asset-lib__clear-btn"
                            onClick={() => setSearchQuery("")}
                            aria-label="Xóa từ khóa tìm kiếm"
                        >
                            <FiX />
                        </button>
                    )}
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    hidden
                    onChange={(e) => {
                        handleFilesChosen(e.target.files);
                        e.target.value = "";
                    }}
                />
                <button
                    type="button"
                    className="wb-btn-primary wb-btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    aria-label="Tải ảnh lên thư viện"
                >
                    <FiUpload aria-hidden="true" />
                    <span>{isUploading ? "Đang tải lên..." : "Upload ảnh"}</span>
                </button>
            </div>

            <div className="wb-asset-lib__filters" role="tablist" aria-label="Lọc theo định dạng ảnh">
                {MIME_FILTERS.map((f) => (
                    <button
                        key={f.id || "all"}
                        type="button"
                        role="tab"
                        aria-selected={mimeFilter === f.id}
                        className={`wb-cat-chip ${mimeFilter === f.id ? "is-active" : ""}`}
                        onClick={() => {
                            setMimeFilter(f.id);
                            setPage(1);
                        }}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {uploadQueue.length > 0 && (
                <div className="wb-asset-upload-list" aria-live="polite">
                    {uploadQueue.map((task) => (
                        <div key={task.id} className={`wb-asset-upload-item is-${task.status}`}>
                            <div className="wb-asset-upload-item__info">
                                <span>{task.name}</span>
                                <small>
                                    {task.status === "uploading"
                                        ? `Đang tải (${task.progress}%)`
                                        : task.status === "done"
                                        ? "Hoàn tất"
                                        : task.error}
                                </small>
                            </div>
                            {task.status === "error" && !validateClientImageFile(task.file) && (
                                <button
                                    type="button"
                                    className="wb-btn-secondary wb-btn-sm"
                                    onClick={() => uploadSingleTask(task)}
                                    aria-label={`Thử tải lại ${task.name}`}
                                >
                                    <FiRefreshCw /> Thử lại
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {actionError && (
                <div className="wb-form-error" role="alert">
                    <FiAlertCircle aria-hidden="true" />
                    <span>{actionError}</span>
                </div>
            )}

            {previewAsset && (
                <div className="wb-asset-preview-box">
                    <img src={previewAsset.url} alt={previewAsset.fileName} />
                    <div className="wb-asset-preview-box__meta">
                        <strong>{previewAsset.fileName}</strong>
                        <span>
                            {formatMimeShort(previewAsset.mimeType)} · {formatBytes(previewAsset.size)}
                            {previewAsset.createdAt ? ` · ${formatDateShort(previewAsset.createdAt)}` : ""}
                        </span>
                    </div>
                    <button
                        type="button"
                        className="wb-asset-lib__clear-btn"
                        onClick={() => setPreviewAsset(null)}
                        aria-label="Đóng xem trước ảnh"
                    >
                        <FiX />
                    </button>
                </div>
            )}

            {isLoading ? (
                <div className="wb-asset-grid" aria-busy="true" aria-label="Đang tải thư viện hình ảnh">
                    <div className="wb-asset-skeleton" />
                    <div className="wb-asset-skeleton" />
                    <div className="wb-asset-skeleton" />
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
            ) : filteredAssets.length === 0 ? (
                <div className="wb-asset-state">
                    <FiImage />
                    <p>
                        {assets.length === 0
                            ? "Chưa có hình ảnh nào trong thư viện."
                            : "Không có ảnh khớp với bộ lọc tìm kiếm."}
                    </p>
                </div>
            ) : (
                <div className="wb-asset-grid">
                    {filteredAssets.map((asset) => {
                        const normalizedId = String(asset.id).toLowerCase();
                        const isPicked =
                            mode === "modal-multi" ? multiPicked.has(normalizedId) : selectedSet.has(normalizedId);

                        return (
                            <div
                                key={asset.id}
                                className={`wb-asset-card ${isPicked ? "is-selected" : ""}`}
                            >
                                <div className="wb-asset-card__thumb">
                                    <img src={asset.url} alt={asset.fileName} loading="lazy" />
                                    {isPicked && (
                                        <span className="wb-asset-card__check" aria-label="Đã chọn">
                                            <FiCheck />
                                        </span>
                                    )}
                                </div>
                                <div className="wb-asset-card__body">
                                    <strong title={asset.fileName}>{asset.fileName}</strong>
                                    <span>
                                        {formatMimeShort(asset.mimeType)} · {formatBytes(asset.size)}
                                    </span>
                                    {asset.createdAt && <small>{formatDateShort(asset.createdAt)}</small>}
                                </div>
                                <div className="wb-asset-card__actions">
                                    <button
                                        type="button"
                                        className="wb-inspector-action-btn"
                                        onClick={() => setPreviewAsset(asset)}
                                        aria-label={`Xem chi tiết ${asset.fileName}`}
                                        title="Xem chi tiết"
                                    >
                                        <FiEye />
                                    </button>
                                    {mode === "modal-single" && (
                                        <button
                                            type="button"
                                            className="wb-btn-primary wb-btn-sm"
                                            onClick={() => onSelectSingle?.(asset)}
                                            aria-label={`Chọn ảnh ${asset.fileName}`}
                                        >
                                            Chọn
                                        </button>
                                    )}
                                    {mode === "modal-multi" && (
                                        <button
                                            type="button"
                                            className={`wb-btn-sm ${isPicked ? "wb-btn-primary" : "wb-btn-secondary"}`}
                                            onClick={() => toggleMultiPick(asset)}
                                            aria-pressed={isPicked}
                                            aria-label={`${isPicked ? "Bỏ chọn" : "Chọn"} ${asset.fileName}`}
                                        >
                                            {isPicked ? "Đã chọn" : "Chọn"}
                                        </button>
                                    )}
                                    {mode === "sidebar" && canInsertToSelected && (
                                        <button
                                            type="button"
                                            className="wb-btn-primary wb-btn-sm"
                                            onClick={() => onInsertToSelected?.(asset)}
                                            aria-label={`Dùng ${asset.fileName} cho component đang chọn`}
                                        >
                                            Dùng
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="wb-inspector-delete-btn"
                                        disabled={deletingId === asset.id}
                                        onClick={() => handleDeleteAsset(asset)}
                                        aria-label={`Xóa ${asset.fileName}`}
                                        title="Xóa ảnh"
                                    >
                                        <FiTrash2 />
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
                        Trang {pagination.page}/{pagination.totalPages}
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

            {mode === "modal-multi" && (
                <div className="wb-asset-lib__footer">
                    <span>
                        Đã chọn {multiPicked.size}/{maxSelection} ảnh
                    </span>
                    <button
                        type="button"
                        className="wb-btn-primary wb-btn-sm"
                        onClick={() => onConfirmMulti?.(Array.from(multiPicked))}
                    >
                        Xác nhận ({multiPicked.size})
                    </button>
                </div>
            )}
        </div>
    );
}

export default AssetLibraryPanel;
