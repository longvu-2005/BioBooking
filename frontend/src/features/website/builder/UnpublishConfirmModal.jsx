import { FiAlertCircle, FiEyeOff, FiX } from "react-icons/fi";

function UnpublishConfirmModal({
    isOpen,
    page,
    isUnpublishing = false,
    error = "",
    onClose,
    onConfirm
}) {
    if (!isOpen || !page) return null;

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--version"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unpublish-modal-title"
        >
            <div className="wb-modal wb-version-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="unpublish-modal-title">Hủy xuất bản trang website</h3>
                        <p className="wb-modal__sub">
                            Trang: <strong>{page.name}</strong> · Phiên bản đang xuất bản:{" "}
                            <strong>v{page.publishedVersion}</strong>
                        </p>
                    </div>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        disabled={isUnpublishing}
                        aria-label="Đóng hộp thoại hủy xuất bản"
                    >
                        <FiX />
                    </button>
                </div>

                <div className="wb-info-banner">
                    <FiEyeOff aria-hidden="true" />
                    <span>
                        Trang sẽ <strong>không còn truy cập công khai</strong>. Bản nháp (Draft) và lịch sử phiên bản vẫn được giữ nguyên.
                    </span>
                </div>

                {error && (
                    <div className="wb-form-error" role="alert">
                        <FiAlertCircle aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="wb-modal-actions">
                    <button
                        type="button"
                        className="wb-btn-secondary"
                        onClick={onClose}
                        disabled={isUnpublishing}
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        className="wb-btn-primary"
                        disabled={isUnpublishing}
                        onClick={() => onConfirm?.()}
                    >
                        <FiEyeOff aria-hidden="true" />
                        <span>{isUnpublishing ? "Đang hủy xuất bản..." : "Xác nhận Hủy xuất bản"}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export default UnpublishConfirmModal;
