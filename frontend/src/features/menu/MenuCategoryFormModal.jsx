import { useState } from "react";
import { FiAlertCircle, FiX } from "react-icons/fi";

function MenuCategoryFormModal({
    isOpen,
    initialCategory = null,
    isSubmitting = false,
    errorMessage = "",
    onClose,
    onSubmit
}) {
    const [name, setName] = useState(initialCategory?.name || "");
    const [description, setDescription] = useState(initialCategory?.description || "");
    const [isActive, setIsActive] = useState(
        initialCategory ? Boolean(initialCategory.isActive) : true
    );
    const [localError, setLocalError] = useState("");

    if (!isOpen) return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!name.trim()) {
            setLocalError("Tên danh mục là bắt buộc.");
            return;
        }
        setLocalError("");
        onSubmit?.({
            name: name.trim(),
            description: description.trim(),
            isActive,
            sortOrder: initialCategory?.sortOrder ?? 0
        });
    };

    const displayError = localError || errorMessage;

    return (
        <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="menu-cat-modal-title">
            <div className="wb-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="menu-cat-modal-title">
                            {initialCategory ? "Chỉnh sửa danh mục" : "Thêm danh mục thực đơn"}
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
                        <label htmlFor="menu-cat-name">Tên danh mục *</label>
                        <input
                            id="menu-cat-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={150}
                            placeholder="VD: Món chính, Trà trái cây..."
                            disabled={isSubmitting}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="menu-cat-desc">Mô tả</label>
                        <textarea
                            id="menu-cat-desc"
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            maxLength={500}
                            placeholder="Mô tả ngắn cho danh mục (tùy chọn)"
                            disabled={isSubmitting}
                        />
                    </div>

                    <label className="pm-module-item">
                        <input
                            type="checkbox"
                            checked={isActive}
                            onChange={(e) => setIsActive(e.target.checked)}
                            disabled={isSubmitting}
                        />
                        <span>Hiển thị danh mục trên thực đơn công khai</span>
                    </label>

                    <div className="wb-modal__actions">
                        <button type="button" className="wb-btn-secondary" onClick={onClose} disabled={isSubmitting}>
                            Hủy
                        </button>
                        <button type="submit" className="wb-btn-primary" disabled={isSubmitting}>
                            {isSubmitting ? "Đang lưu..." : initialCategory ? "Lưu thay đổi" : "Tạo danh mục"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default MenuCategoryFormModal;
