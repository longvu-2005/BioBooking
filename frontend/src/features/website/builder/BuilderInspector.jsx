import { useMemo, useState } from "react";
import { FiArrowDown, FiArrowUp, FiCopy, FiCornerDownRight, FiRotateCcw, FiSliders, FiTrash2 } from "react-icons/fi";
import { listValidMoveTargets } from "../engine/documentTreeEngine";
import { countBreakpointOverrides } from "../engine/styleUpdateEngine";
import { getComponentDefinition } from "../registry/componentRegistry";
import AdvancedInspector from "./AdvancedInspector";
import ContentInspector from "./ContentInspector";
import LayoutInspector from "./LayoutInspector";
import SpacingDimensionsBorderInspector from "./SpacingDimensionsBorderInspector";
import TypographyColorInspector from "./TypographyColorInspector";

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

function BuilderInspector({
    document,
    selectedNode,
    device = "desktop",
    onUpdateStyleProperty,
    onResetStyleProperty,
    onUpdateVisibility,
    onCopyDesktopToBreakpoint,
    onBulkResetBreakpoint,
    onDeleteComponent,
    onDuplicateComponent,
    onDeleteSection,
    onDuplicateSection,
    onMoveComponentOffset,
    onMoveSectionOffset,
    onMoveComponentToTarget,
    assetsMap = {},
    onUpdateComponentProps,
    onOpenAssetLibrary
}) {
    const [activeTab, setActiveTab] = useState("content");
    const [showMoveTargets, setShowMoveTargets] = useState(false);
    const [insertPosition, setInsertPosition] = useState("end");
    const [pendingRespConfirm, setPendingRespConfirm] = useState(null);

    const selectedId = selectedNode?.id || null;
    const isSelectedSection = selectedNode?.kind === "section";

    const validTargets = useMemo(() => {
        if (!document || !selectedId || isSelectedSection) return [];
        return listValidMoveTargets(document, selectedId);
    }, [document, selectedId, isSelectedSection]);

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
    const isOverrideDevice = device === "tablet" || device === "mobile";
    const deviceLabel = device === "tablet" ? "Tablet" : device === "mobile" ? "Mobile" : "Desktop";
    const overrideCount = isOverrideDevice ? countBreakpointOverrides(node, device) : 0;
    const confirmKey = `${id}_${device}`;
    const activeConfirmAction =
        pendingRespConfirm && pendingRespConfirm.key === confirmKey ? pendingRespConfirm.action : null;

    return (
        <aside className="wb-right-inspector" aria-label="Inspector">
            <div className="wb-inspector-header">
                <div className="wb-inspector-header__top">
                    <div className="wb-inspector-header__title">
                        {isSection ? "Section" : def?.label || node.type}
                    </div>
                    <div className="wb-inspector-header__actions">
                        {isSection ? (
                            <>
                                {onDuplicateSection && (
                                    <button
                                        type="button"
                                        className="wb-inspector-action-btn"
                                        onClick={() => onDuplicateSection(id)}
                                        title="Nhân bản Section này"
                                    >
                                        <FiCopy />
                                        <span>Nhân bản</span>
                                    </button>
                                )}
                                {onDeleteSection && (
                                    <button
                                        type="button"
                                        className="wb-inspector-delete-btn"
                                        onClick={() => onDeleteSection(id)}
                                        title="Xóa Section này"
                                    >
                                        <FiTrash2 />
                                        <span>Xóa</span>
                                    </button>
                                )}
                            </>
                        ) : (
                            <>
                                {onDuplicateComponent && (
                                    <button
                                        type="button"
                                        className="wb-inspector-action-btn"
                                        onClick={() => onDuplicateComponent(id)}
                                        title="Nhân bản component này"
                                    >
                                        <FiCopy />
                                        <span>Nhân bản</span>
                                    </button>
                                )}
                                {onDeleteComponent && (
                                    <button
                                        type="button"
                                        className="wb-inspector-delete-btn"
                                        onClick={() => onDeleteComponent(id)}
                                        title="Xóa component này"
                                    >
                                        <FiTrash2 />
                                        <span>Xóa</span>
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                </div>
                <div className="wb-inspector-header__meta">
                    <span>Type: <strong>{isSection ? "section" : node.type}</strong></span>
                    <span>ID: <code>#{id}</code></span>
                    <span>Parent Section: <code>{parentSectionId ? `#${parentSectionId}` : "Page Root"}</code></span>
                </div>

                <div className="wb-inspector-move-bar">
                    <div className="wb-inspector-move-bar__row">
                        {isSection && onMoveSectionOffset && (
                            <>
                                <button
                                    type="button"
                                    className="wb-inspector-action-btn"
                                    onClick={() => onMoveSectionOffset(id, -1)}
                                    title="Đưa Section lên (Alt+↑)"
                                >
                                    <FiArrowUp />
                                    <span>Lên</span>
                                </button>
                                <button
                                    type="button"
                                    className="wb-inspector-action-btn"
                                    onClick={() => onMoveSectionOffset(id, 1)}
                                    title="Đưa Section xuống (Alt+↓)"
                                >
                                    <FiArrowDown />
                                    <span>Xuống</span>
                                </button>
                            </>
                        )}
                        {!isSection && onMoveComponentOffset && (
                            <>
                                <button
                                    type="button"
                                    className="wb-inspector-action-btn"
                                    onClick={() => onMoveComponentOffset(id, -1)}
                                    title="Đưa Component lên (Alt+↑)"
                                >
                                    <FiArrowUp />
                                    <span>Lên</span>
                                </button>
                                <button
                                    type="button"
                                    className="wb-inspector-action-btn"
                                    onClick={() => onMoveComponentOffset(id, 1)}
                                    title="Đưa Component xuống (Alt+↓)"
                                >
                                    <FiArrowDown />
                                    <span>Xuống</span>
                                </button>
                            </>
                        )}
                        {!isSection && onMoveComponentToTarget && (
                            <button
                                type="button"
                                className={`wb-inspector-action-btn ${showMoveTargets ? "is-active" : ""}`}
                                onClick={() => setShowMoveTargets((v) => !v)}
                                title="Chọn vùng chứa đích (hỗ trợ cảm ứng & bàn phím)"
                            >
                                <FiCornerDownRight />
                                <span>Chuyển tới...</span>
                            </button>
                        )}
                    </div>

                    {!isSection && showMoveTargets && onMoveComponentToTarget && (
                        <div className="wb-move-targets-panel">
                            <div className="wb-move-targets-panel__pos">
                                <label htmlFor="wb-insert-pos">Vị trí chèn:</label>
                                <select
                                    id="wb-insert-pos"
                                    value={insertPosition}
                                    onChange={(e) => setInsertPosition(e.target.value)}
                                >
                                    <option value="end">Cuối vùng chứa</option>
                                    <option value="start">Đầu vùng chứa</option>
                                </select>
                            </div>
                            {validTargets.length === 0 ? (
                                <div className="wb-inspector-empty-sub">Không có vùng chứa đích hợp lệ.</div>
                            ) : (
                                <div className="wb-move-targets-list">
                                    {validTargets.map((target) => (
                                        <button
                                            key={target.containerId}
                                            type="button"
                                            className="wb-move-target-item"
                                            onClick={() => {
                                                const idx = insertPosition === "start" ? 0 : target.childCount;
                                                onMoveComponentToTarget(id, target.containerId, idx);
                                                setShowMoveTargets(false);
                                            }}
                                        >
                                            <span>{target.label}</span>
                                            {target.isCurrentParent && (
                                                <span className="wb-move-target-item__badge">Hiện tại</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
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

            {isOverrideDevice && (
                <div className="wb-resp-utilities" aria-label="Responsive Utilities">
                    <div className="wb-resp-utilities__head">
                        <span>Tiện ích <strong>{deviceLabel}</strong></span>
                        <span className="wb-style-badge wb-style-badge--override">
                            {overrideCount} override
                        </span>
                    </div>
                    <div className="wb-resp-utilities__actions">
                        <button
                            type="button"
                            className="wb-inspector-action-btn"
                            disabled={!onCopyDesktopToBreakpoint}
                            onClick={() => setPendingRespConfirm({ key: confirmKey, action: "copy" })}
                        >
                            <FiCopy aria-hidden="true" />
                            <span>Sao chép từ Desktop</span>
                        </button>
                        <button
                            type="button"
                            className="wb-inspector-delete-btn"
                            disabled={!onBulkResetBreakpoint || overrideCount === 0}
                            onClick={() => setPendingRespConfirm({ key: confirmKey, action: "reset" })}
                        >
                            <FiRotateCcw aria-hidden="true" />
                            <span>Reset toàn bộ {deviceLabel}</span>
                        </button>
                    </div>

                    {activeConfirmAction && (
                        <div className="wb-resp-confirm" role="alertdialog" aria-label="Xác nhận thao tác Responsive">
                            <p className="wb-resp-confirm__msg">
                                {activeConfirmAction === "copy"
                                    ? `Ghi đè các style/layout hợp lệ từ Desktop sang ${deviceLabel}?`
                                    : `Xóa toàn bộ style/layout override trên ${deviceLabel} để kế thừa từ Desktop?`}
                            </p>
                            <div className="wb-resp-confirm__btns">
                                <button
                                    type="button"
                                    className="wb-inspector-action-btn wb-resp-confirm__ok"
                                    onClick={() => {
                                        if (activeConfirmAction === "copy" && onCopyDesktopToBreakpoint) {
                                            onCopyDesktopToBreakpoint(id, device);
                                        } else if (activeConfirmAction === "reset" && onBulkResetBreakpoint) {
                                            onBulkResetBreakpoint(id, device);
                                        }
                                        setPendingRespConfirm(null);
                                    }}
                                >
                                    Xác nhận
                                </button>
                                <button
                                    type="button"
                                    className="wb-inspector-action-btn"
                                    onClick={() => setPendingRespConfirm(null)}
                                >
                                    Hủy
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="wb-panel-body">
                {activeTab === "content" && (
                    <div className="wb-inspector-section">
                        <h5>Thuộc tính nội dung (props)</h5>
                        <ContentInspector
                            node={node}
                            isSection={isSection}
                            assetsMap={assetsMap}
                            onUpdateProps={onUpdateComponentProps}
                            onOpenAssetLibrary={onOpenAssetLibrary}
                        />
                    </div>
                )}

                {activeTab === "style" && (
                    <div className="wb-inspector-section">
                        <div className="wb-style-inspector">
                            <div className="wb-style-device-banner">
                                Đang chỉnh cho thiết bị: <strong>{device.toUpperCase()}</strong>
                            </div>
                            <TypographyColorInspector
                                node={node}
                                nodeKind={kind}
                                device={device}
                                theme={document?.theme}
                                onUpdateStyle={(propKey, value) =>
                                    onUpdateStyleProperty && onUpdateStyleProperty(id, propKey, value)
                                }
                                onResetStyle={(propKey) =>
                                    onResetStyleProperty && onResetStyleProperty(id, propKey)
                                }
                            />
                            <SpacingDimensionsBorderInspector
                                node={node}
                                nodeKind={kind}
                                device={device}
                                theme={document?.theme}
                                onUpdateStyle={(propKey, value) =>
                                    onUpdateStyleProperty && onUpdateStyleProperty(id, propKey, value)
                                }
                                onResetStyle={(propKey) =>
                                    onResetStyleProperty && onResetStyleProperty(id, propKey)
                                }
                            />
                        </div>
                    </div>
                )}

                {activeTab === "layout" && (
                    <div className="wb-inspector-section">
                        <LayoutInspector
                            node={node}
                            nodeKind={kind}
                            device={device}
                            onUpdateStyle={(propKey, value) =>
                                onUpdateStyleProperty && onUpdateStyleProperty(id, propKey, value)
                            }
                            onResetStyle={(propKey) =>
                                onResetStyleProperty && onResetStyleProperty(id, propKey)
                            }
                        />
                    </div>
                )}

                {activeTab === "advanced" && (
                    <div className="wb-inspector-section">
                        <AdvancedInspector
                            node={node}
                            nodeKind={kind}
                            device={device}
                            onUpdateStyle={(propKey, value) =>
                                onUpdateStyleProperty && onUpdateStyleProperty(id, propKey, value)
                            }
                            onResetStyle={(propKey) =>
                                onResetStyleProperty && onResetStyleProperty(id, propKey)
                            }
                            onUpdateVisibility={(breakpoint, visible) =>
                                onUpdateVisibility && onUpdateVisibility(id, breakpoint, visible)
                            }
                        />
                        <h5 style={{ marginTop: "14px" }}>Thông số kỹ thuật & Responsive</h5>
                        <PropertyTable
                            data={{
                                category: isSection ? "section" : def?.category || "unknown",
                                allowChildren: isSection ? true : Boolean(def?.allowChildren),
                                allowedParents: isSection ? "Page Root" : (def?.allowedParents || []).join(", "),
                                responsiveProps: isSection
                                    ? "paddingTop, paddingRight, paddingBottom, paddingLeft, gap, columns, direction, backgroundColor"
                                    : (def?.responsiveProperties || []).join(", ")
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
