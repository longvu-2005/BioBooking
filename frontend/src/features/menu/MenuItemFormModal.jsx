import { useState } from "react";
import { FiAlertCircle, FiImage, FiTrash2, FiX } from "react-icons/fi";
import AssetLibraryModal from "../website/builder/AssetLibraryModal";

function MenuItemFormModal({
    isOpen,
    initialItem = null,
    categories = [],
    isSubmitting = false,
    errorMessage = "",
    onClose,
    onSubmit
}) {
    const [name, setName] = useState(initialItem?.name || "");
    const [categoryId, setCategoryId] = useState(initialItem?.categoryId || "");
    const [price, setPrice] = useState(
        initialItem?.price !== undefined && initialItem?.price !== null ? String(initialItem.price) : ""
    );
    const [description, setDescription] = useState(initialItem?.description || "");
    const [assetId, setAssetId] = useState(initialItem?.assetId || null);
    const [previewUrl, setPreviewUrl] = useState(initialItem?.imageUrl || "");
    const [availabilityStatus, setAvailabilityStatus] = useState(
        initialItem?.availabilityStatus || "available"
    );
    const [isFeatured, setIsFeatured] = useState(Boolean(initialItem?.isFeatured));
    const [isAssetModalOpen, setIsAssetModalOpen] = useState(false);
    const [localError, setLocalError] = useState("");

    if (!isOpen) return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!name.trim()) {
            setLocalError("Tên món là bắt buộc.");
            return;
        }
        const numPrice = Number(price);
        if (price === "" || !Number.isFinite(numPrice) || numPrice < 0) {
            setLocalError("Giá món phải là số hợp lệ >= 0.");
            return;
        }
        setLocalError("");
        onSubmit?.({
            categoryId: categoryId || null,
            name: name.trim(),
            description: description.trim(),
            price: Math.round(numPrice * 100) / 100,
            assetId: assetId || null,
            availabilityStatus,
            isFeatured,
            sortOrder: initialItem?.sortOrder ?? 0
        });
    };

    const displayError = localError || errorMessage;

    return (
        <>
            <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="menu-item-modal-title">
                <div className="wb-modal wb-modal--wide">
                    <div className="wb-modal__head">
                        <div>
                            <h3 id="menu-item-modal-title">
                                {initialItem ? "Chỉnh sửa món ăn / đồ uống" : "Thêm món mới vào thực đơn"}
                            </h3>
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
                            <div className="dash-error-banner" role="alert">
                                <FiAlertCircle /> <span>{displayError}</span>
                            </div>
                        )}

                        <div className="wb-field">
                            <label htmlFor="menu-item-name">Tên món *</label>
                            <input
                                id="menu-item-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={200}
                                placeholder="VD: Trà sữa Ô Long, Bò lúc lắc..."
                                disabled={isSubmitting}
                                required
                            />
                        </div>

                        <div className="wb-field">
                            <label htmlFor="menu-item-category">Danh mục</label>
                            <select
                                id="menu-item-category"
                                value={categoryId}
                                onChange={(e) => setCategoryId(e.target.value)}
                                disabled={isSubmitting}
                            >
                                <option value="">Chưa phân loại</option>
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="wb-field">
                            <label htmlFor="menu-item-price">Giá bán (VNĐ) *</label>
                            <input
                                id="menu-item-price"
                                type="number"
                                min="0"
                                step="1000"
                                value={price}
                                onChange={(e) => setPrice(e.target.value)}
                                placeholder="45000"
                                disabled={isSubmitting}
                                required
                            />
                        </div>

                        <div className="wb-field">
                            <label htmlFor="menu-item-status">Trạng thái bán</label>
                            <select
                                id="menu-item-status"
                                value={availabilityStatus}
                                onChange={(e) => setAvailabilityStatus(e.target.value)}
                                disabled={isSubmitting}
                            >
                                <option value="available">Đang bán</option>
                                <option value="sold_out">Tạm hết</option>
                                <option value="hidden">Đang ẩn</option>
                            </select>
                        </div>

                        <div className="wb-field">
                            <label htmlFor="menu-item-desc">Mô tả</label>
                            <textarea
                                id="menu-item-desc"
                                rows={3}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                maxLength={2000}
                                placeholder="Thành phần, khẩu phần hoặc hương vị nổi bật..."
                                disabled={isSubmitting}
                            />
                        </div>

                        <div className="wb-field">
                            <span>Hình ảnh món</span>
                            <div className="menu-asset-picker">
                                {previewUrl ? (
                                    <img
                                        src={previewUrl}
                                        alt={name || "Ảnh món"}
                                        className="menu-asset-preview"
                                    />
                                ) : (
                                    <div className="menu-item-thumb">
                                        <FiImage size={24} />
                                    </div>
                                )}
                                <button
                                    type="button"
                                    className="wb-btn-secondary"
                                    onClick={() => setIsAssetModalOpen(true)}
                                    disabled={isSubmitting}
                                >
                                    <FiImage /> {assetId ? "Đổi ảnh từ thư viện" : "Chọn / Tải ảnh lên"}
                                </button>
                                {assetId && (
                                    <button
                                        type="button"
                                        className="wb-btn-secondary"
                                        onClick={() => {
                                            setAssetId(null);
                                            setPreviewUrl("");
                                        }}
                                        disabled={isSubmitting}
                                    >
                                        <FiTrash2 /> Gỡ ảnh
                                    </button>
                                )}
                            </div>
                        </div>

                        <label className="pm-module-item">
                            <input
                                type="checkbox"
                                checked={isFeatured}
                                onChange={(e) => setIsFeatured(e.target.checked)}
                                disabled={isSubmitting}
                            />
                            <span>Đánh dấu là món nổi bật (Featured)</span>
                        </label>

                        <div className="wb-modal__actions">
                            <button type="button" className="wb-btn-secondary" onClick={onClose} disabled={isSubmitting}>
                                Hủy
                            </button>
                            <button type="submit" className="wb-btn-primary" disabled={isSubmitting}>
                                {isSubmitting ? "Đang lưu..." : initialItem ? "Lưu thay đổi" : "Thêm món"}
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
                        setAssetId(asset.id || asset.assetId);
                        setPreviewUrl(asset.url || "");
                    }
                    setIsAssetModalOpen(false);
                }}
            />
        </>
    );
}

export default MenuItemFormModal;
