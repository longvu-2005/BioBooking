import { useState } from "react";
import { FiBox, FiEye, FiEyeOff, FiFileText, FiImage, FiInfo, FiLayers } from "react-icons/fi";
import { COMPONENT_LIST } from "../registry/componentRegistry";
import { isNodeVisibleOnDevice } from "../renderer/styleUtils";
import AssetLibraryPanel from "./AssetLibraryPanel";

function LayerTreeNode({
    node,
    parentSectionId,
    depth,
    device,
    selectedNodeId,
    onSelectNode
}) {
    if (!node || typeof node !== "object") return null;
    const isSelected = selectedNodeId === node.id;
    const isVisible = isNodeVisibleOnDevice(node.visibility, device);
    const children = Array.isArray(node.children) ? node.children : [];

    return (
        <div className="wb-layer-group">
            <button
                type="button"
                className={`wb-layer-item ${isSelected ? "is-selected" : ""} ${!isVisible ? "is-hidden-on-device" : ""}`}
                style={{ paddingLeft: `${12 + depth * 14}px` }}
                onClick={() =>
                    onSelectNode({
                        kind: "component",
                        id: node.id,
                        parentSectionId,
                        node
                    })
                }
            >
                <span className="wb-layer-item__type">{node.type}</span>
                <span className="wb-layer-item__meta">
                    <span className="wb-layer-item__id">#{node.id}</span>
                    {!isVisible ? (
                        <span
                            className="wb-layer-vis-badge wb-layer-vis-badge--hidden"
                            title={`Đang ẩn trên ${device}`}
                        >
                            <FiEyeOff aria-hidden="true" />
                            <span>Ẩn</span>
                        </span>
                    ) : (
                        <span className="wb-layer-vis-badge wb-layer-vis-badge--visible" title={`Hiển thị trên ${device}`}>
                            <FiEye aria-hidden="true" />
                        </span>
                    )}
                </span>
            </button>

            {children.map((child, idx) => (
                <LayerTreeNode
                    key={child?.id || `${node.id}_child_${idx}`}
                    node={child}
                    parentSectionId={parentSectionId}
                    depth={depth + 1}
                    device={device}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={onSelectNode}
                />
            ))}
        </div>
    );
}

function BuilderLeftSidebar({
    document,
    device = "desktop",
    defaultTab = "elements",
    selectedNodeId,
    onSelectNode,
    onStartDragPalette,
    onEndDrag,
    canInsertAssetToSelected = false,
    onInsertAssetToSelected,
    onAssetUploaded,
    onAssetDeleted
}) {
    const [activeTab, setActiveTab] = useState(defaultTab);
    const [elementNotice, setElementNotice] = useState("");

    const sections = Array.isArray(document?.sections) ? document.sections : [];

    return (
        <aside className="wb-left-sidebar" aria-label="Builder Sidebar">
            <div className="wb-panel-tabs" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "elements"}
                    className={`wb-panel-tab ${activeTab === "elements" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("elements")}
                >
                    <FiBox />
                    <span>Elements</span>
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "layers"}
                    className={`wb-panel-tab ${activeTab === "layers" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("layers")}
                >
                    <FiLayers />
                    <span>Layers</span>
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "assets"}
                    className={`wb-panel-tab ${activeTab === "assets" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("assets")}
                >
                    <FiImage />
                    <span>Assets</span>
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "templates"}
                    className={`wb-panel-tab ${activeTab === "templates" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("templates")}
                >
                    <FiFileText />
                    <span>Templates</span>
                </button>
            </div>

            <div className="wb-panel-body">
                {activeTab === "elements" && (
                    <div className="wb-elements-pane">
                        <div className="wb-info-banner">
                            <FiInfo />
                            <span>Kéo component từ danh sách bên dưới và thả vào Section hoặc Columns/Grid trên Canvas.</span>
                        </div>

                        {elementNotice && (
                            <div className="wb-info-banner">
                                <FiInfo />
                                <span>{elementNotice}</span>
                            </div>
                        )}

                        <div className="wb-elements-list">
                            {COMPONENT_LIST.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <div
                                        key={item.type}
                                        className="wb-element-card"
                                        draggable
                                        onDragStart={(e) => {
                                            e.dataTransfer.effectAllowed = "copy";
                                            e.dataTransfer.setData(
                                                "application/x-longbio-dnd",
                                                JSON.stringify({ source: "palette", componentType: item.type })
                                            );
                                            if (onStartDragPalette) {
                                                onStartDragPalette(item.type);
                                            }
                                        }}
                                        onDragEnd={() => {
                                            if (onEndDrag) onEndDrag();
                                        }}
                                        onClick={() =>
                                            setElementNotice(
                                                `Kéo "${item.label}" (${item.type}) và thả vào vùng Drop Indicator trên Canvas để thêm.`
                                            )
                                        }
                                        role="button"
                                        tabIndex={0}
                                    >
                                        <span className="wb-element-card__icon">
                                            <Icon />
                                        </span>
                                        <div className="wb-element-card__info">
                                            <div className="wb-element-card__title">{item.label}</div>
                                            <div className="wb-element-card__desc">{item.description}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {activeTab === "layers" && (
                    <div className="wb-layers-pane">
                        <div className="wb-layers-root">
                            <strong>Page:</strong> {document?.pageMeta?.title || "Untitled Page"}
                        </div>

                        {sections.length === 0 ? (
                            <div className="wb-panel-empty">Trang chưa có Section nào.</div>
                        ) : (
                            <div className="wb-layers-tree">
                                {sections.map((sec, idx) => {
                                    const isSelected = selectedNodeId === sec.id;
                                    const isSecVisible = isNodeVisibleOnDevice(sec.visibility, device);
                                    const children = Array.isArray(sec.children) ? sec.children : [];
                                    return (
                                        <div key={sec.id || `layer_sec_${idx}`} className="wb-layer-section">
                                            <button
                                                type="button"
                                                className={`wb-layer-item wb-layer-item--section ${isSelected ? "is-selected" : ""} ${!isSecVisible ? "is-hidden-on-device" : ""}`}
                                                onClick={() =>
                                                    onSelectNode({
                                                        kind: "section",
                                                        id: sec.id,
                                                        parentSectionId: null,
                                                        node: sec
                                                    })
                                                }
                                            >
                                                <span className="wb-layer-item__type">Section {idx + 1}</span>
                                                <span className="wb-layer-item__meta">
                                                    <span className="wb-layer-item__id">#{sec.id}</span>
                                                    {!isSecVisible ? (
                                                        <span
                                                            className="wb-layer-vis-badge wb-layer-vis-badge--hidden"
                                                            title={`Đang ẩn trên ${device}`}
                                                        >
                                                            <FiEyeOff aria-hidden="true" />
                                                            <span>Ẩn</span>
                                                        </span>
                                                    ) : (
                                                        <span className="wb-layer-vis-badge wb-layer-vis-badge--visible" title={`Hiển thị trên ${device}`}>
                                                            <FiEye aria-hidden="true" />
                                                        </span>
                                                    )}
                                                </span>
                                            </button>

                                            {children.map((child, cIdx) => (
                                                <LayerTreeNode
                                                    key={child?.id || `layer_child_${idx}_${cIdx}`}
                                                    node={child}
                                                    parentSectionId={sec.id}
                                                    depth={1}
                                                    device={device}
                                                    selectedNodeId={selectedNodeId}
                                                    onSelectNode={onSelectNode}
                                                />
                                            ))}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === "assets" && (
                    <div className="wb-assets-pane">
                        <AssetLibraryPanel
                            mode="sidebar"
                            canInsertToSelected={canInsertAssetToSelected}
                            onInsertToSelected={onInsertAssetToSelected}
                            onAssetUploaded={onAssetUploaded}
                            onAssetDeleted={onAssetDeleted}
                        />
                    </div>
                )}

                {activeTab === "templates" && (
                    <div className="wb-templates-pane">
                        <div className="wb-template-card">
                            <div className="wb-template-card__top">
                                <strong>Thư viện mẫu Website</strong>
                                <span className="wb-badge wb-badge--bio">Tạo trang mới</span>
                            </div>
                            <p>
                                Chọn mẫu dựng sẵn hoặc Trang trống khi tạo Bio Page / Landing Page tại mục Quản lý Trang Website.
                            </p>
                        </div>

                        <div className="wb-template-card wb-template-card--soon">
                            <div className="wb-template-card__top">
                                <strong>Áp dụng mẫu lên trang đang mở</strong>
                                <span className="wb-badge wb-badge--draft">Backlog</span>
                            </div>
                            <p>
                                Chức năng thay thế trực tiếp bố cục trang hiện tại bằng mẫu sẽ được bổ sung ở phiên bản sau để bảo vệ bản nháp hiện có.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
}

export default BuilderLeftSidebar;
