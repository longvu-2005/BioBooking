import { FiArrowDown, FiArrowUp, FiImage, FiPlus, FiTrash2 } from "react-icons/fi";
import { getComponentDefinition } from "../registry/componentRegistry";

const GALLERY_MAX_ITEMS = 24;

function ContentInspector({
    node,
    isSection,
    assetsMap = {},
    onUpdateProps,
    onOpenAssetLibrary
}) {
    if (isSection) {
        return (
            <div className="wb-inspector-empty-sub">
                Section chứa {(node.children || []).length} component con trực tiếp.
            </div>
        );
    }

    const def = getComponentDefinition(node.type);
    const props = { ...(def?.defaultProps || {}), ...(node.props || {}) };

    const resolveAsset = (assetId) => {
        if (!assetId || typeof assetId !== "string") return null;
        return assetsMap[assetId] || assetsMap[assetId.toLowerCase()] || null;
    };

    if (node.type === "Image") {
        const asset = resolveAsset(props.assetId);
        return (
            <div className="wb-content-inspector">
                <div className="wb-content-image-box">
                    {props.assetId && asset?.url ? (
                        <img src={asset.url} alt={props.alt || asset.fileName || "Ảnh đã chọn"} />
                    ) : (
                        <div className="wb-content-image-fallback">
                            <FiImage aria-hidden="true" />
                            <span>
                                {props.assetId
                                    ? "Ảnh không khả dụng hoặc đã bị xóa"
                                    : "Chưa chọn ảnh cho Component"}
                            </span>
                        </div>
                    )}
                </div>

                <div className="wb-content-actions">
                    <button
                        type="button"
                        className="wb-btn-primary wb-btn-sm"
                        onClick={() => onOpenAssetLibrary?.("modal-single")}
                    >
                        <FiImage aria-hidden="true" />
                        <span>{props.assetId ? "Thay ảnh" : "Chọn từ thư viện"}</span>
                    </button>
                    {props.assetId && (
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            onClick={() => onUpdateProps?.(node.id, { assetId: null })}
                        >
                            <FiTrash2 aria-hidden="true" />
                            <span>Gỡ ảnh</span>
                        </button>
                    )}
                </div>

                <div className="wb-field">
                    <label htmlFor={`img-alt-${node.id}`}>Mô tả ảnh (Alt text)</label>
                    <input
                        id={`img-alt-${node.id}`}
                        type="text"
                        maxLength={200}
                        value={props.alt || ""}
                        onChange={(e) => onUpdateProps?.(node.id, { alt: e.target.value })}
                        placeholder="Ví dụ: Không gian tiệm Mộc Studio"
                    />
                </div>

                <div className="wb-field">
                    <label htmlFor={`img-fit-${node.id}`}>Kiểu hiển thị (object-fit)</label>
                    <select
                        id={`img-fit-${node.id}`}
                        value={props.objectFit || "cover"}
                        onChange={(e) => onUpdateProps?.(node.id, { objectFit: e.target.value })}
                    >
                        <option value="cover">Cover (Lấp đầy khung)</option>
                        <option value="contain">Contain (Hiển thị trọn vẹn)</option>
                    </select>
                </div>
            </div>
        );
    }

    if (node.type === "Gallery") {
        const assetIds = Array.isArray(props.assetIds) ? props.assetIds : [];
        const maxItems = def?.allowedProps?.assetIds?.maxItems || GALLERY_MAX_ITEMS;

        const moveGalleryItem = (index, offset) => {
            const target = index + offset;
            if (target < 0 || target >= assetIds.length) return;
            const next = [...assetIds];
            const [item] = next.splice(index, 1);
            next.splice(target, 0, item);
            onUpdateProps?.(node.id, { assetIds: next });
        };

        const removeGalleryItem = (index) => {
            const next = assetIds.filter((_, idx) => idx !== index);
            onUpdateProps?.(node.id, { assetIds: next });
        };

        return (
            <div className="wb-content-inspector">
                <div className="wb-field">
                    <label htmlFor={`gal-title-${node.id}`}>Tiêu đề Gallery</label>
                    <input
                        id={`gal-title-${node.id}`}
                        type="text"
                        maxLength={150}
                        value={props.title || ""}
                        onChange={(e) => onUpdateProps?.(node.id, { title: e.target.value })}
                        placeholder="Ví dụ: Hình ảnh tiệm"
                    />
                </div>

                <div className="wb-content-gallery-head">
                    <span>
                        Danh sách ảnh ({assetIds.length}/{maxItems})
                    </span>
                    <button
                        type="button"
                        className="wb-btn-primary wb-btn-sm"
                        disabled={assetIds.length >= maxItems}
                        onClick={() => onOpenAssetLibrary?.("modal-multi")}
                    >
                        <FiPlus aria-hidden="true" />
                        <span>Chọn / Thêm ảnh</span>
                    </button>
                </div>

                {assetIds.length === 0 ? (
                    <div className="wb-inspector-empty-sub">
                        Chưa có ảnh trong Gallery. Nhấn "Chọn / Thêm ảnh" để thêm từ thư viện.
                    </div>
                ) : (
                    <div className="wb-gallery-inspector-list">
                        {assetIds.map((assetId, idx) => {
                            const asset = resolveAsset(assetId);
                            return (
                                <div key={`${assetId}_${idx}`} className="wb-gallery-inspector-item">
                                    <div className="wb-gallery-inspector-item__thumb">
                                        {asset?.url ? (
                                            <img src={asset.url} alt={asset.fileName || `Ảnh ${idx + 1}`} />
                                        ) : (
                                            <FiImage aria-hidden="true" />
                                        )}
                                    </div>
                                    <div className="wb-gallery-inspector-item__info">
                                        <strong>{asset?.fileName || `Ảnh #${idx + 1}`}</strong>
                                        {!asset?.url && <small>Ảnh không khả dụng</small>}
                                    </div>
                                    <div className="wb-gallery-inspector-item__actions">
                                        <button
                                            type="button"
                                            className="wb-inspector-action-btn"
                                            disabled={idx === 0}
                                            onClick={() => moveGalleryItem(idx, -1)}
                                            aria-label={`Đưa ảnh ${idx + 1} lên`}
                                        >
                                            <FiArrowUp />
                                        </button>
                                        <button
                                            type="button"
                                            className="wb-inspector-action-btn"
                                            disabled={idx === assetIds.length - 1}
                                            onClick={() => moveGalleryItem(idx, 1)}
                                            aria-label={`Đưa ảnh ${idx + 1} xuống`}
                                        >
                                            <FiArrowDown />
                                        </button>
                                        <button
                                            type="button"
                                            className="wb-inspector-delete-btn"
                                            onClick={() => removeGalleryItem(idx)}
                                            aria-label={`Xóa ảnh ${idx + 1} khỏi Gallery`}
                                        >
                                            <FiTrash2 />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    }

    const entries = Object.entries(node.props || {});
    if (entries.length === 0) {
        return <div className="wb-inspector-empty-sub">Không có thuộc tính props.</div>;
    }

    return (
        <div className="wb-prop-list">
            {entries.map(([key, val]) => (
                <div key={key} className="wb-prop-row">
                    <span className="wb-prop-row__key">{key}</span>
                    <span className="wb-prop-row__val">
                        {typeof val === "object" && val !== null ? JSON.stringify(val) : String(val ?? "null")}
                    </span>
                </div>
            ))}
        </div>
    );
}

export default ContentInspector;
