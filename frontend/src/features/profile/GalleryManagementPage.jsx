import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    FiAlertCircle,
    FiArrowDown,
    FiArrowLeft,
    FiArrowUp,
    FiCheckCircle,
    FiEdit2,
    FiExternalLink,
    FiEye,
    FiEyeOff,
    FiImage,
    FiPlus,
    FiTrash2,
    FiX
} from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import {
    createGalleryItem,
    deleteGalleryItem,
    listGalleryItems,
    reorderGalleryItems,
    resolveMediaUrl,
    updateGalleryItem
} from "../../services/galleryService";
import AssetLibraryModal from "../website/builder/AssetLibraryModal";
import "./ProfileManagement.css";

function GalleryItemModal({
    isOpen,
    initialItem,
    isSubmitting,
    errorMessage,
    onClose,
    onSubmit
}) {
    const [assetId, setAssetId] = useState(initialItem?.assetId || null);
    const [imageUrl, setImageUrl] = useState(initialItem?.imageUrl || "");
    const [previewUrl, setPreviewUrl] = useState(
        initialItem?.imageUrl ? resolveMediaUrl(initialItem.imageUrl) : ""
    );
    const [caption, setCaption] = useState(initialItem?.caption || "");
    const [isActive, setIsActive] = useState(
        initialItem ? Boolean(initialItem.isActive) : true
    );
    const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
    const [localError, setLocalError] = useState("");

    if (!isOpen) return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!assetId && !imageUrl.trim()) {
            setLocalError("Vui lòng chọn một hình ảnh từ Thư viện ảnh.");
            return;
        }
        if (caption.trim().length > 300) {
            setLocalError("Chú thích không được vượt quá 300 ký tự.");
            return;
        }
        setLocalError("");
        onSubmit({
            ...(assetId ? { assetId } : {}),
            ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
            caption: caption.trim(),
            isActive
        });
    };

    const displayError = localError || errorMessage;

    return (
        <>
            <div
                className="wb-modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-labelledby="gallery-item-modal-title"
            >
                <div className="wb-modal">
                    <div className="wb-modal__head">
                        <div>
                            <h3 id="gallery-item-modal-title">
                                {initialItem ? "Chỉnh sửa ảnh Gallery" : "Thêm ảnh vào Gallery"}
                            </h3>
                            <p className="wb-modal__sub">
                                Chọn ảnh từ thư viện của cửa hàng hiện tại và thêm chú thích.
                            </p>
                        </div>
                        <button
                            type="button"
                            className="wb-icon-close-btn"
                            onClick={onClose}
                            disabled={isSubmitting}
                            aria-label="Đóng"
                        >
                            <FiX />
                        </button>
                    </div>

                    <form onSubmit={handleFormSubmit} className="wb-modal__body">
                        {displayError && (
                            <div className="pm-alert pm-alert--error" role="alert">
                                <FiAlertCircle />
                                <span>{displayError}</span>
                            </div>
                        )}

                        <div className="pm-field">
                            <span className="pm-label">
                                Hình ảnh <span className="pm-required">*</span>
                            </span>
                            <div className="pm-gal-modal-media">
                                {previewUrl ? (
                                    <img
                                        src={previewUrl}
                                        alt={caption || "Ảnh xem trước"}
                                        className="pm-gal-modal-preview"
                                    />
                                ) : (
                                    <div className="pm-gal-modal-empty">
                                        <FiImage size={28} />
                                        <span>Chưa chọn hình ảnh</span>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    className="pm-btn pm-btn--secondary pm-btn--sm"
                                    onClick={() => setIsAssetModalOpen(true)}
                                    disabled={isSubmitting}
                                >
                                    <FiImage />
                                    <span>{previewUrl ? "Đổi ảnh từ thư viện" : "Chọn từ thư viện"}</span>
                                </button>
                            </div>
                        </div>

                        <div className="pm-field">
                            <label htmlFor="pm-gal-caption" className="pm-label">
                                Chú thích ảnh (tùy chọn)
                            </label>
                            <div className="pm-textarea-box">
                                <textarea
                                    id="pm-gal-caption"
                                    className="pm-textarea"
                                    rows={3}
                                    maxLength={300}
                                    placeholder="Mô tả ngắn về hình ảnh hoặc dự án..."
                                    value={caption}
                                    onChange={(e) => setCaption(e.target.value)}
                                    disabled={isSubmitting}
                                />
                            </div>
                            <p className="pm-helper-text">{caption.length}/300 ký tự</p>
                        </div>

                        <label className="pm-module-item">
                            <input
                                type="checkbox"
                                checked={isActive}
                                onChange={(e) => setIsActive(e.target.checked)}
                                disabled={isSubmitting}
                            />
                            <span>Hiển thị ảnh này trên trang Bio công khai</span>
                        </label>

                        <div className="wb-modal__actions">
                            <button
                                type="button"
                                className="pm-btn pm-btn--secondary pm-btn--sm"
                                onClick={onClose}
                                disabled={isSubmitting}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="pm-btn pm-btn--primary pm-btn--sm"
                                disabled={isSubmitting}
                            >
                                {isSubmitting
                                    ? "Đang lưu..."
                                    : initialItem
                                        ? "Lưu thay đổi"
                                        : "Thêm ảnh"}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <AssetLibraryModal
                isOpen={isAssetModalOpen}
                mode="modal-single"
                selectedIds={assetId ? [assetId] : []}
                onClose={() => setIsAssetModalOpen(false)}
                onSelectSingle={(asset) => {
                    if (asset) {
                        const selectedId = asset.id || asset.assetId;
                        setAssetId(selectedId);
                        setImageUrl(`/api/public/assets/${selectedId}`);
                        setPreviewUrl(asset.url || resolveMediaUrl(`/api/public/assets/${selectedId}`));
                        setLocalError("");
                    }
                    setIsAssetModalOpen(false);
                }}
            />
        </>
    );
}

function GalleryManagementPage() {
    const { activeProfileId, profile } = useAuth();
    const [items, setItems] = useState([]);
    const [isLoading, setIsLoading] = useState(() => Boolean(activeProfileId));
    const [isReordering, setIsReordering] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [modalState, setModalState] = useState({ open: false, item: null });
    const [isSubmittingModal, setIsSubmittingModal] = useState(false);
    const [modalError, setModalError] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [draggedId, setDraggedId] = useState(null);
    const [failedImages, setFailedImages] = useState({});
    const fetchSeqRef = useRef(0);

    useEffect(() => {
        if (!activeProfileId) {
            return undefined;
        }
        let isMounted = true;
        const seq = ++fetchSeqRef.current;

        listGalleryItems()
            .then((res) => {
                if (!isMounted || seq !== fetchSeqRef.current) return;
                setItems(Array.isArray(res?.items) ? res.items : []);
                setErrorMessage("");
            })
            .catch((error) => {
                if (!isMounted || seq !== fetchSeqRef.current) return;
                setErrorMessage(
                    error.response?.data?.message || "Không thể tải danh sách thư viện ảnh."
                );
            })
            .finally(() => {
                if (isMounted && seq === fetchSeqRef.current) {
                    setIsLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [activeProfileId]);

    const handleSaveModal = async (payload) => {
        setIsSubmittingModal(true);
        setModalError("");
        setSuccessMessage("");
        try {
            if (modalState.item) {
                const res = await updateGalleryItem(modalState.item.id, payload);
                const updated = res?.item;
                if (updated) {
                    setItems((prev) =>
                        prev.map((it) => (it.id === updated.id ? updated : it))
                    );
                }
                setSuccessMessage("Đã cập nhật ảnh Gallery.");
            } else {
                const res = await createGalleryItem(payload);
                const created = res?.item;
                if (created) {
                    setItems((prev) => [...prev, created]);
                }
                setSuccessMessage("Đã thêm ảnh vào Gallery.");
            }
            setModalState({ open: false, item: null });
        } catch (error) {
            setModalError(
                error.response?.data?.message || "Không thể lưu ảnh Gallery. Vui lòng thử lại."
            );
        } finally {
            setIsSubmittingModal(false);
        }
    };

    const handleToggleVisibility = async (item) => {
        setErrorMessage("");
        setSuccessMessage("");
        try {
            const res = await updateGalleryItem(item.id, { isActive: !item.isActive });
            const updated = res?.item;
            if (updated) {
                setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
            }
            setSuccessMessage(
                updated?.isActive ? "Đã bật hiển thị ảnh trên Bio." : "Đã ẩn ảnh khỏi Bio."
            );
        } catch (error) {
            setErrorMessage(
                error.response?.data?.message || "Không thể cập nhật trạng thái hiển thị."
            );
        }
    };

    const persistOrder = async (nextItems, previousItems) => {
        setItems(nextItems);
        setIsReordering(true);
        setErrorMessage("");
        setSuccessMessage("");
        try {
            const orderedIds = nextItems.map((it) => it.id);
            const res = await reorderGalleryItems(orderedIds);
            if (Array.isArray(res?.items)) {
                setItems(res.items);
            }
            setSuccessMessage("Đã lưu thứ tự hiển thị Gallery.");
        } catch (error) {
            setItems(previousItems);
            setErrorMessage(
                error.response?.data?.message || "Không thể lưu thứ tự mới. Đã khôi phục thứ tự cũ."
            );
        } finally {
            setIsReordering(false);
        }
    };

    const handleMoveByOffset = (index, offset) => {
        const targetIndex = index + offset;
        if (targetIndex < 0 || targetIndex >= items.length || isReordering) return;
        const nextItems = [...items];
        const [moved] = nextItems.splice(index, 1);
        nextItems.splice(targetIndex, 0, moved);
        persistOrder(nextItems, items);
    };

    const handleDropOnItem = (targetId) => {
        if (!draggedId || draggedId === targetId || isReordering) {
            setDraggedId(null);
            return;
        }
        const fromIndex = items.findIndex((it) => it.id === draggedId);
        const toIndex = items.findIndex((it) => it.id === targetId);
        setDraggedId(null);
        if (fromIndex === -1 || toIndex === -1) return;
        const nextItems = [...items];
        const [moved] = nextItems.splice(fromIndex, 1);
        nextItems.splice(toIndex, 0, moved);
        persistOrder(nextItems, items);
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        setErrorMessage("");
        setSuccessMessage("");
        try {
            await deleteGalleryItem(deleteTarget.id);
            setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
            setDeleteTarget(null);
            setSuccessMessage("Đã xóa ảnh khỏi Gallery.");
        } catch (error) {
            setErrorMessage(
                error.response?.data?.message || "Không thể xóa ảnh khỏi Gallery."
            );
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="pm-page">
            <div className="pm-shell">
                <div className="pm-header pm-header--row">
                    <div>
                        <div className="pm-breadcrumb">
                            <Link to="/dashboard/profile" className="pm-breadcrumb__link">
                                <FiArrowLeft size={14} />
                                <span>Quản lý cửa hàng</span>
                            </Link>
                        </div>
                        <h2 className="pm-title">Thư viện ảnh Bio (Gallery)</h2>
                        <p className="pm-subtitle">
                            Quản lý bộ sưu tập hình ảnh hiển thị trên trang Bio của{" "}
                            <strong>{profile?.shopName || "cửa hàng hiện tại"}</strong>.
                        </p>
                    </div>

                    <div className="pm-header-actions">
                        {profile?.slug && (
                            <a
                                href={`/public/${encodeURIComponent(profile.slug)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="pm-btn pm-btn--secondary"
                            >
                                <span>Xem Bio công khai</span>
                                <FiExternalLink />
                            </a>
                        )}
                        <button
                            type="button"
                            className="pm-btn pm-btn--primary"
                            onClick={() => {
                                setModalError("");
                                setModalState({ open: true, item: null });
                            }}
                        >
                            <FiPlus />
                            <span>Thêm ảnh</span>
                        </button>
                    </div>
                </div>

                {errorMessage && (
                    <div className="pm-alert pm-alert--error" role="alert">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                )}

                {successMessage && (
                    <div className="pm-alert pm-alert--success" role="status">
                        <FiCheckCircle />
                        <span>{successMessage}</span>
                    </div>
                )}

                {isLoading ? (
                    <div className="pm-gal-grid" aria-label="Đang tải thư viện ảnh">
                        {[1, 2, 3].map((n) => (
                            <div key={n} className="pm-gal-card pm-gal-card--skeleton" />
                        ))}
                    </div>
                ) : items.length === 0 ? (
                    <div className="pm-gal-empty">
                        <FiImage size={36} />
                        <h3>Chưa có hình ảnh nào trong Gallery</h3>
                        <p>
                            Thêm hình ảnh không gian cửa hàng, sản phẩm hoặc portfolio để khách hàng
                            dễ dàng tin tưởng hơn khi xem trang Bio của bạn.
                        </p>
                        <button
                            type="button"
                            className="pm-btn pm-btn--primary"
                            onClick={() => {
                                setModalError("");
                                setModalState({ open: true, item: null });
                            }}
                        >
                            <FiPlus />
                            <span>Thêm ảnh đầu tiên</span>
                        </button>
                    </div>
                ) : (
                    <div className="pm-gal-grid">
                        {items.map((item, index) => {
                            const mediaSrc = resolveMediaUrl(item.imageUrl);
                            const imgBroken = Boolean(failedImages[item.id]);
                            return (
                                <article
                                    key={item.id}
                                    className={`pm-gal-card ${!item.isActive ? "is-hidden-item" : ""} ${
                                        draggedId === item.id ? "is-dragging" : ""
                                    }`}
                                    draggable={!isReordering}
                                    onDragStart={() => setDraggedId(item.id)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => handleDropOnItem(item.id)}
                                    onDragEnd={() => setDraggedId(null)}
                                >
                                    <div className="pm-gal-card__thumb">
                                        {mediaSrc && !imgBroken ? (
                                            <img
                                                src={mediaSrc}
                                                alt={item.caption || `Ảnh #${index + 1}`}
                                                onError={() =>
                                                    setFailedImages((prev) => ({
                                                        ...prev,
                                                        [item.id]: true
                                                    }))
                                                }
                                            />
                                        ) : (
                                            <div className="pm-gal-card__broken">
                                                <FiImage size={26} />
                                                <span>Không tải được ảnh</span>
                                            </div>
                                        )}
                                        <span className="pm-gal-card__order">#{index + 1}</span>
                                        <span
                                            className={`pm-gal-card__status ${
                                                item.isActive ? "is-active" : "is-inactive"
                                            }`}
                                        >
                                            {item.isActive ? "Đang hiển thị" : "Đang ẩn"}
                                        </span>
                                    </div>

                                    <div className="pm-gal-card__body">
                                        <p className="pm-gal-card__caption">
                                            {item.caption || (
                                                <span className="pm-gal-card__no-caption">
                                                    Chưa có chú thích
                                                </span>
                                            )}
                                        </p>

                                        <div className="pm-gal-card__actions">
                                            <div className="pm-gal-card__reorder">
                                                <button
                                                    type="button"
                                                    className="pm-icon-btn"
                                                    onClick={() => handleMoveByOffset(index, -1)}
                                                    disabled={index === 0 || isReordering}
                                                    title="Di chuyển lên"
                                                    aria-label="Di chuyển ảnh lên"
                                                >
                                                    <FiArrowUp />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="pm-icon-btn"
                                                    onClick={() => handleMoveByOffset(index, 1)}
                                                    disabled={index === items.length - 1 || isReordering}
                                                    title="Di chuyển xuống"
                                                    aria-label="Di chuyển ảnh xuống"
                                                >
                                                    <FiArrowDown />
                                                </button>
                                            </div>

                                            <div className="pm-gal-card__btns">
                                                <button
                                                    type="button"
                                                    className="pm-icon-btn"
                                                    onClick={() => handleToggleVisibility(item)}
                                                    title={item.isActive ? "Ẩn ảnh" : "Hiện ảnh"}
                                                    aria-label={item.isActive ? "Ẩn ảnh" : "Hiện ảnh"}
                                                >
                                                    {item.isActive ? <FiEyeOff /> : <FiEye />}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="pm-icon-btn"
                                                    onClick={() => {
                                                        setModalError("");
                                                        setModalState({ open: true, item });
                                                    }}
                                                    title="Chỉnh sửa"
                                                    aria-label="Chỉnh sửa ảnh"
                                                >
                                                    <FiEdit2 />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="pm-icon-btn pm-icon-btn--danger"
                                                    onClick={() => setDeleteTarget(item)}
                                                    title="Xóa khỏi Gallery"
                                                    aria-label="Xóa khỏi Gallery"
                                                >
                                                    <FiTrash2 />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                <GalleryItemModal
                    key={modalState.item?.id || (modalState.open ? "new" : "closed")}
                    isOpen={modalState.open}
                    initialItem={modalState.item}
                    isSubmitting={isSubmittingModal}
                    errorMessage={modalError}
                    onClose={() => {
                        if (!isSubmittingModal) {
                            setModalState({ open: false, item: null });
                        }
                    }}
                    onSubmit={handleSaveModal}
                />

                {deleteTarget && (
                    <div
                        className="wb-modal-backdrop"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="gallery-delete-title"
                    >
                        <div className="wb-modal">
                            <div className="wb-modal__head">
                                <h3 id="gallery-delete-title">Xóa ảnh khỏi Gallery?</h3>
                                <button
                                    type="button"
                                    className="wb-icon-close-btn"
                                    onClick={() => setDeleteTarget(null)}
                                    disabled={isDeleting}
                                    aria-label="Đóng"
                                >
                                    <FiX />
                                </button>
                            </div>
                            <div className="wb-modal__body">
                                <p className="pm-helper-text" style={{ marginTop: 0 }}>
                                    Thao tác này chỉ gỡ ảnh khỏi Gallery trên trang Bio. Ảnh gốc trong
                                    Thư viện tài nguyên vẫn được giữ nguyên nếu đang dùng ở nơi khác.
                                </p>
                                <div className="wb-modal__actions">
                                    <button
                                        type="button"
                                        className="pm-btn pm-btn--secondary pm-btn--sm"
                                        onClick={() => setDeleteTarget(null)}
                                        disabled={isDeleting}
                                    >
                                        Hủy
                                    </button>
                                    <button
                                        type="button"
                                        className="pm-btn pm-btn--danger pm-btn--sm"
                                        onClick={handleConfirmDelete}
                                        disabled={isDeleting}
                                    >
                                        {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default GalleryManagementPage;
