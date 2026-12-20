import { useState } from "react";
import { FiAlertCircle, FiMonitor, FiRefreshCw, FiSmartphone, FiTablet, FiX } from "react-icons/fi";
import WebsiteRenderer from "./renderer/WebsiteRenderer";

const DEVICE_OPTIONS = [
    { id: "desktop", label: "Desktop", icon: FiMonitor },
    { id: "tablet", label: "Tablet", icon: FiTablet },
    { id: "mobile", label: "Mobile", icon: FiSmartphone }
];

function TemplatePreviewModal({
    isOpen,
    template,
    previewData,
    isLoading = false,
    error = "",
    initialDevice = "desktop",
    onRetry,
    onClose,
    onUseTemplate
}) {
    const [device, setDevice] = useState(initialDevice);

    if (!isOpen || !template) return null;

    const resolvedTemplate = previewData?.template || template;
    const document = previewData?.document || null;

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--preview"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tpl-preview-title"
        >
            <div className="wb-tpl-preview-modal">
                <div className="wb-tpl-preview-modal__header">
                    <div className="wb-tpl-preview-modal__title-wrap">
                        <h3 id="tpl-preview-title">{resolvedTemplate.name}</h3>
                        <div className="wb-tpl-preview-modal__badges">
                            <span className={`wb-badge wb-badge--${resolvedTemplate.pageType}`}>
                                {resolvedTemplate.pageType === "bio" ? "Bio Page" : "Landing Page"}
                            </span>
                            {resolvedTemplate.category && (
                                <span className="wb-badge wb-badge--draft">{resolvedTemplate.category}</span>
                            )}
                        </div>
                    </div>

                    <div className="wb-tpl-preview-modal__devices" role="group" aria-label="Chọn thiết bị xem trước">
                        {DEVICE_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            const active = device === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    className={`wb-device-btn ${active ? "is-active" : ""}`}
                                    onClick={() => setDevice(opt.id)}
                                    aria-pressed={active}
                                >
                                    <Icon /> {opt.label}
                                </button>
                            );
                        })}
                    </div>

                    <div className="wb-tpl-preview-modal__actions">
                        <button
                            type="button"
                            className="wb-btn-primary wb-btn-sm"
                            onClick={() => onUseTemplate?.(resolvedTemplate)}
                        >
                            Dùng mẫu này
                        </button>
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            onClick={onClose}
                            aria-label="Đóng xem trước"
                        >
                            <FiX /> Đóng
                        </button>
                    </div>
                </div>

                <div className="wb-tpl-preview-modal__body">
                    {isLoading ? (
                        <div className="wb-tpl-preview-state" aria-busy="true">
                            <p>Đang tải bản xem trước mẫu...</p>
                        </div>
                    ) : error ? (
                        <div className="wb-tpl-preview-state">
                            <div className="wb-form-error" role="alert">
                                <FiAlertCircle /> {error}
                            </div>
                            {onRetry && (
                                <button type="button" className="wb-btn-secondary wb-btn-sm" onClick={onRetry}>
                                    <FiRefreshCw /> Thử lại
                                </button>
                            )}
                        </div>
                    ) : document ? (
                        <div className={`wb-tpl-preview-frame wb-tpl-preview-frame--${device}`}>
                            <WebsiteRenderer document={document} device={device} mode="preview" />
                        </div>
                    ) : (
                        <div className="wb-tpl-preview-state">
                            <p>Không có dữ liệu xem trước cho mẫu này.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default TemplatePreviewModal;
