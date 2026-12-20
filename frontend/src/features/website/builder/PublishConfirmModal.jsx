import { useState } from "react";
import { FiAlertCircle, FiUploadCloud, FiX } from "react-icons/fi";

function PublishConfirmModal({
    isOpen,
    page,
    isPublishing = false,
    error = "",
    onClose,
    onConfirm
}) {
    const [note, setNote] = useState("");

    if (!isOpen || !page) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isPublishing) return;
        onConfirm?.(note);
    };

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--version"
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-modal-title"
        >
            <div className="wb-modal wb-version-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="publish-modal-title">Xuất bản trang website</h3>
                        <p className="wb-modal__sub">
                            Trang: <strong>{page.name}</strong> · Phiên bản bản nháp: <strong>v{page.draftVersion}</strong>
                        </p>
                    </div>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        disabled={isPublishing}
                        aria-label="Đóng hộp thoại xuất bản"
                    >
                        <FiX />
                    </button>
                </div>

                <div className="wb-info-banner">
                    <FiUploadCloud aria-hidden="true" />
                    <span>
                        Nội dung bản nháp v{page.draftVersion} sẽ được tạo thành một phiên bản xuất bản mới và hiển thị trên website công khai.
                    </span>
                </div>

                {error && (
                    <div className="wb-form-error" role="alert">
                        <FiAlertCircle aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="wb-modal-form">
                    <div className="wb-field">
                        <label htmlFor="publishNoteInput">Ghi chú phiên bản (tuỳ chọn)</label>
                        <input
                            id="publishNoteInput"
                            type="text"
                            maxLength={300}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Ví dụ: Cập nhật bảng giá dịch vụ tháng 12"
                            disabled={isPublishing}
                        />
                    </div>

                    <div className="wb-modal-actions">
                        <button
                            type="button"
                            className="wb-btn-secondary"
                            onClick={onClose}
                            disabled={isPublishing}
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            className="wb-btn-primary"
                            disabled={isPublishing}
                        >
                            <FiUploadCloud aria-hidden="true" />
                            <span>{isPublishing ? "Đang xuất bản..." : "Xác nhận Xuất bản"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default PublishConfirmModal;
