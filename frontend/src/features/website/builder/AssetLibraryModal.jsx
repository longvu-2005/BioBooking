import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";
import AssetLibraryPanel from "./AssetLibraryPanel";
import "./WebsiteBuilderPage.css";

function AssetLibraryModal({
    isOpen,
    mode = "modal-single",
    selectedIds = [],
    maxSelection = 24,
    onClose,
    onSelectSingle,
    onConfirmMulti,
    onAssetUploaded,
    onAssetDeleted,
    initialOverrides = null
}) {
    const [isUploading, setIsUploading] = useState(false);

    useEffect(() => {
        if (!isOpen) return undefined;
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !isUploading) {
                onClose?.();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, isUploading, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="wb-modal-backdrop wb-modal-backdrop--asset"
            role="dialog"
            aria-modal="true"
            aria-labelledby="asset-library-modal-title"
        >
            <div className="wb-modal wb-modal--wide wb-asset-modal">
                <div className="wb-modal__head">
                    <div>
                        <h3 id="asset-library-modal-title">Thư viện hình ảnh</h3>
                        <p className="wb-modal__sub">
                            {mode === "modal-multi"
                                ? `Chọn tối đa ${maxSelection} ảnh cho Gallery hoặc tải ảnh mới lên.`
                                : "Chọn một ảnh từ thư viện hoặc tải ảnh mới lên (JPEG, PNG, WebP ≤ 2 MB)."}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        disabled={isUploading}
                        aria-label="Đóng thư viện hình ảnh"
                    >
                        <FiX />
                    </button>
                </div>

                <AssetLibraryPanel
                    mode={mode}
                    selectedIds={selectedIds}
                    maxSelection={maxSelection}
                    onSelectSingle={(asset) => {
                        onSelectSingle?.(asset);
                        onClose?.();
                    }}
                    onConfirmMulti={(ids) => {
                        onConfirmMulti?.(ids);
                        onClose?.();
                    }}
                    onAssetUploaded={onAssetUploaded}
                    onAssetDeleted={onAssetDeleted}
                    onUploadingStateChange={setIsUploading}
                    initialOverrides={initialOverrides}
                />
            </div>
        </div>
    );
}

export default AssetLibraryModal;
