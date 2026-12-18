import { useState } from "react";
import { FiSliders } from "react-icons/fi";
import { getComponentDefinition } from "../registry/componentRegistry";

function PropertyTable({ data, emptyLabel }) {
    const entries = Object.entries(data || {});
    if (entries.length === 0) {
        return <div className="wb-inspector-empty-sub">{emptyLabel}</div>;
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

function BuilderInspector({ selectedNode }) {
    const [activeTab, setActiveTab] = useState("content");

    if (!selectedNode || !selectedNode.node) {
        return (
            <aside className="wb-right-inspector" aria-label="Inspector">
                <div className="wb-inspector-empty">
                    <FiSliders className="wb-inspector-empty__icon" />
                    <h4>Chưa chọn phần tử</h4>
                    <p>Chọn một Section hoặc Component trên Canvas hoặc cây Layers để xem cấu hình chi tiết.</p>
                </div>
            </aside>
        );
    }

    const { kind, id, parentSectionId, node } = selectedNode;
    const isSection = kind === "section";
    const def = isSection ? null : getComponentDefinition(node.type);

    return (
        <aside className="wb-right-inspector" aria-label="Inspector">
            <div className="wb-inspector-header">
                <div className="wb-inspector-header__title">
                    {isSection ? "Section" : def?.label || node.type}
                </div>
                <div className="wb-inspector-header__meta">
                    <span>Type: <strong>{isSection ? "section" : node.type}</strong></span>
                    <span>ID: <code>#{id}</code></span>
                    <span>Parent Section: <code>{parentSectionId ? `#${parentSectionId}` : "Page Root"}</code></span>
                </div>
            </div>

            <div className="wb-panel-tabs" role="tablist">
                {["content", "style", "layout", "advanced"].map((tab) => (
                    <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab}
                        className={`wb-panel-tab ${activeTab === tab ? "is-active" : ""}`}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab === "content" ? "Content" : tab === "style" ? "Style" : tab === "layout" ? "Layout" : "Advanced"}
                    </button>
                ))}
            </div>

            <div className="wb-panel-body">
                <div className="wb-inspector-notice">
                    Chế độ xem thông tin (Inspector Foundation). Chỉnh sửa thuộc tính trực tiếp sẽ mở khóa ở giai đoạn tiếp theo.
                </div>

                {activeTab === "content" && (
                    <div className="wb-inspector-section">
                        <h5>Thuộc tính nội dung (props)</h5>
                        {isSection ? (
                            <div className="wb-inspector-empty-sub">
                                Section chứa {(node.children || []).length} component con trực tiếp.
                            </div>
                        ) : (
                            <PropertyTable data={node.props} emptyLabel="Không có thuộc tính props." />
                        )}
                    </div>
                )}

                {activeTab === "style" && (
                    <div className="wb-inspector-section">
                        <h5>Thuộc tính hiển thị (styles)</h5>
                        <PropertyTable data={node.styles} emptyLabel="Chưa cấu hình styles riêng." />
                    </div>
                )}

                {activeTab === "layout" && (
                    <div className="wb-inspector-section">
                        <h5>Cấu hình bố cục (layout)</h5>
                        <PropertyTable data={node.layout} emptyLabel="Sử dụng bố cục mặc định." />
                    </div>
                )}

                {activeTab === "advanced" && (
                    <div className="wb-inspector-section">
                        <h5>Thông số kỹ thuật & Responsive</h5>
                        <PropertyTable
                            data={{
                                category: isSection ? "section" : def?.category || "unknown",
                                allowChildren: isSection ? true : Boolean(def?.allowChildren),
                                allowedParents: isSection ? "Page Root" : (def?.allowedParents || []).join(", "),
                                responsiveProps: isSection
                                    ? "paddingTop, paddingRight, paddingBottom, paddingLeft, gap, direction, backgroundColor"
                                    : (def?.responsiveProperties || []).join(", "),
                                visibility: node.visibility || { desktop: true, tablet: true, mobile: true }
                            }}
                            emptyLabel="Không có dữ liệu."
                        />
                    </div>
                )}
            </div>
        </aside>
    );
}

export default BuilderInspector;
