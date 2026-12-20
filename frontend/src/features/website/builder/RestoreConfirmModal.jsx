import { FiAlertCircle, FiRotateCcw, FiX } from "react-icons/fi";

function RestoreConfirmModal({
    isOpen,
    version,
    isRestoring = false,
    error = "",
    onClose,
    onConfirm
}) {
    if (!isOpen || !version) return null;

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--preview"
            role="dialog"
            aria-modal="true"
            aria-labelledby="restore-modal-title"
        >
            <div className="wb-modal wb-version-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="restore-modal-title">Khôi phục Version {version.versionNumber}</h3>
                        <p className="wb-modal__sub">
                            Nội dung bản nháp hiện tại sẽ được thay thế bằng bản chụp Version {version.versionNumber}.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        disabled={isRestoring}
                        aria-label="Đóng hộp thoại khôi phục"
                    >
                        <FiX />
                    </button>
                </div>

                <div className="wb-info-banner">
                    <FiRotateCcw aria-hidden="true" />
                    <span>
                        Website công khai đang xuất bản sẽ <strong>không bị thay đổi</strong>. Bạn cần tự nhấn Xuất bản sau khi kiểm tra lại bản nháp.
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
                        disabled={isRestoring}
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        className="wb-btn-primary"
                        disabled={isRestoring}
                        onClick={() => onConfirm?.(version)}
                    >
                        <FiRotateCcw aria-hidden="true" />
                        <span>{isRestoring ? "Đang khôi phục..." : "Xác nhận Khôi phục"}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export default RestoreConfirmModal;
