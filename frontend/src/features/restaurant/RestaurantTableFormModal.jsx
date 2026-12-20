import { useState } from "react";
import { FiAlertCircle, FiX } from "react-icons/fi";

function RestaurantTableFormModal({
    isOpen,
    initialTable = null,
    isSubmitting = false,
    errorMessage = "",
    onClose,
    onSubmit
}) {
    const [tableCode, setTableCode] = useState(initialTable?.tableCode || "");
    const [tableName, setTableName] = useState(initialTable?.tableName || "");
    const [areaName, setAreaName] = useState(initialTable?.areaName || "");
    const [capacity, setCapacity] = useState(
        initialTable?.capacity !== undefined ? String(initialTable.capacity) : "4"
    );
    const [allowCombine, setAllowCombine] = useState(Boolean(initialTable?.allowCombine));
    const [status, setStatus] = useState(initialTable?.status || "active");
    const [localError, setLocalError] = useState("");

    if (!isOpen) return null;

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!tableCode.trim()) {
            setLocalError("Mã bàn là bắt buộc.");
            return;
        }
        const parsedCap = Number(capacity);
        if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 500) {
            setLocalError("Sức chứa phải là số nguyên dương (1–500).");
            return;
        }
        setLocalError("");
        onSubmit?.({
            tableCode: tableCode.trim(),
            tableName: tableName.trim(),
            areaName: areaName.trim(),
            capacity: parsedCap,
            allowCombine,
            status,
            sortOrder: initialTable?.sortOrder ?? 0
        });
    };

    const displayError = localError || errorMessage;

    return (
        <div className="wb-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rest-table-modal-title">
            <div className="wb-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="rest-table-modal-title">
                            {initialTable ? "Chỉnh sửa bàn" : "Thêm bàn mới"}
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
                        <label htmlFor="rest-table-code">Mã bàn *</label>
                        <input
                            id="rest-table-code"
                            type="text"
                            value={tableCode}
                            onChange={(e) => setTableCode(e.target.value)}
                            maxLength={50}
                            placeholder="VD: B01, VIP-02"
                            disabled={isSubmitting}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="rest-table-name">Tên bàn</label>
                        <input
                            id="rest-table-name"
                            type="text"
                            value={tableName}
                            onChange={(e) => setTableName(e.target.value)}
                            maxLength={150}
                            placeholder="VD: Bàn cửa sổ, Bàn gia đình"
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="rest-table-area">Khu vực</label>
                        <input
                            id="rest-table-area"
                            type="text"
                            value={areaName}
                            onChange={(e) => setAreaName(e.target.value)}
                            maxLength={100}
                            placeholder="VD: Tầng 1, Sân vườn, Phòng VIP"
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="rest-table-capacity">Sức chứa (số khách) *</label>
                        <input
                            id="rest-table-capacity"
                            type="number"
                            min={1}
                            max={500}
                            value={capacity}
                            onChange={(e) => setCapacity(e.target.value)}
                            disabled={isSubmitting}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="rest-table-status">Trạng thái bàn</label>
                        <select
                            id="rest-table-status"
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            disabled={isSubmitting}
                        >
                            <option value="active">Đang hoạt động</option>
                            <option value="maintenance">Đang bảo trì</option>
                            <option value="inactive">Ngừng sử dụng</option>
                        </select>
                    </div>

                    <label className="pm-module-item">
                        <input
                            type="checkbox"
                            checked={allowCombine}
                            onChange={(e) => setAllowCombine(e.target.checked)}
                            disabled={isSubmitting}
                        />
                        <span>Cho phép ghép bàn này với bàn khác</span>
                    </label>

                    <div className="wb-modal__actions">
                        <button type="button" className="wb-btn-secondary" onClick={onClose} disabled={isSubmitting}>
                            Hủy
                        </button>
                        <button type="submit" className="wb-btn-primary" disabled={isSubmitting}>
                            {isSubmitting ? "Đang lưu..." : initialTable ? "Lưu thay đổi" : "Thêm bàn"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default RestaurantTableFormModal;
