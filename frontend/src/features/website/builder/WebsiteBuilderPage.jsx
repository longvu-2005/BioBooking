import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiAlertCircle, FiCheckCircle, FiRefreshCw } from "react-icons/fi";
import { getPageById, getPagePreview, savePageDraft } from "../../../services/websiteService";
import {
    addEmptySection,
    canDropIntoTarget,
    duplicateComponentById,
    duplicateSectionById,
    insertComponentAt,
    moveComponentByOffset,
    moveComponentTo,
    moveSectionByOffset,
    moveSectionTo,
    removeComponentById,
    removeSectionById,
    resolveSelectedNode,
    updateComponentProps
} from "../engine/documentTreeEngine";
import {
    canRedo as canRedoHistory,
    canUndo as canUndoHistory,
    createHistoryState,
    pushHistoryState,
    redoHistory,
    undoHistory
} from "../engine/historyEngine";
import {
    copyDesktopStylesToBreakpoint,
    resetNodeStyleProperty,
    resetNodeStyles,
    setNodeStyleProperty,
    setNodeVisibility
} from "../engine/styleUpdateEngine";
import AssetLibraryModal from "./AssetLibraryModal";
import BuilderCanvas from "./BuilderCanvas";
import BuilderInspector from "./BuilderInspector";
import BuilderLeftSidebar from "./BuilderLeftSidebar";
import BuilderToolbar from "./BuilderToolbar";
import "./WebsiteBuilderPage.css";

function WebsiteBuilderPage() {
    const { pageId } = useParams();
    const navigate = useNavigate();

    const [page, setPage] = useState(null);
    const [history, setHistory] = useState(() => createHistoryState(null));
    const draftJson = history.present;
    const [device, setDevice] = useState("desktop");
    const [selectedNode, setSelectedNode] = useState(null);

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");

    const [isSaving, setIsSaving] = useState(false);
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [showHiddenElements, setShowHiddenElements] = useState(true);
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);
    const [liveData, setLiveData] = useState(null);

    const [activeDrag, setActiveDrag] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);
    const [assetModalMode, setAssetModalMode] = useState(null);

    const triggerReload = useCallback(() => {
        setIsLoading(true);
        setLoadError("");
        setActionError("");
        setActionSuccess("");
        setReloadKey((k) => k + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;

        (async () => {
            try {
                const res = await getPageById(pageId, { signal: controller.signal });
                if (!active) return;
                const loadedPage = res?.data?.page || null;
                setPage(loadedPage);
                setHistory(createHistoryState(loadedPage?.draftJson || null));
                setLiveData((prev) => ({
                    ...(prev || {}),
                    assetsMap: loadedPage?.assetsMap || {}
                }));
                setSelectedNode(null);
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                const status = err.response?.status;
                if (status === 404) {
                    setLoadError("Không tìm thấy trang website hoặc bạn không có quyền truy cập trang này.");
                } else if (status === 403) {
                    setLoadError("Chỉ tài khoản chủ tiệm (owner) mới có quyền truy cập Website Builder.");
                } else {
                    setLoadError(err.response?.data?.message || "Không thể tải dữ liệu trang. Vui lòng thử lại.");
                }
            } finally {
                if (active) {
                    setIsLoading(false);
                }
            }
        })();

        return () => {
            active = false;
            controller.abort();
        };
    }, [pageId, reloadKey]);

    const handleSaveDraft = async () => {
        if (!page || !draftJson || isSaving) return;
        setIsSaving(true);
        setActionError("");
        setActionSuccess("");

        try {
            const res = await savePageDraft(page.id, {
                expectedDraftVersion: page.draftVersion,
                draftJson
            });
            const updated = res?.data?.page;
            if (updated) {
                setPage((prev) => ({
                    ...prev,
                    ...updated,
                    draftJson
                }));
            }
            setActionSuccess(`Đã lưu bản nháp v${updated?.draftVersion ?? page.draftVersion + 1}.`);
        } catch (err) {
            const status = err.response?.status;
            if (status === 409) {
                setActionError(
                    err.response?.data?.message ||
                        "Bản nháp đã bị thay đổi ở phiên khác (409). Vui lòng tải lại trang."
                );
            } else if (status === 413) {
                setActionError("Nội dung trang vượt quá giới hạn 512KB (413).");
            } else {
                setActionError(err.response?.data?.message || "Không thể lưu bản nháp.");
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleTogglePreview = async () => {
        if (isPreviewMode) {
            setIsPreviewMode(false);
            return;
        }
        setIsLoadingPreview(true);
        setActionError("");
        try {
            const res = await getPagePreview(pageId);
            const previewData = res?.data || null;
            if (previewData) {
                setLiveData({
                    profile: previewData.profile || null,
                    services: previewData.services || [],
                    availabilities: previewData.availabilities || [],
                    assetsMap: previewData.assetsMap || {}
                });
            }
            setSelectedNode(null);
            setIsPreviewMode(true);
        } catch (err) {
            setActionError(err.response?.data?.message || "Không thể tải chế độ xem trước (Preview).");
        } finally {
            setIsLoadingPreview(false);
        }
    };

    const handleStartDragPalette = useCallback((componentType) => {
        setActionError("");
        setActionSuccess("");
        setActiveDrag({ source: "palette", componentType });
        setDropTarget(null);
    }, []);

    const handleStartDragCanvas = useCallback((nodeId) => {
        setActionError("");
        setActionSuccess("");
        setActiveDrag({ source: "canvas", nodeId });
        setDropTarget(null);
    }, []);

    const handleEndDrag = useCallback(() => {
        setActiveDrag(null);
        setDropTarget(null);
    }, []);

    const handleHoverDropSlot = useCallback(
        (containerId, index) => {
            if (!activeDrag || !draftJson) return;
            const check = canDropIntoTarget(draftJson, activeDrag, containerId);
            setDropTarget({
                containerId,
                index,
                allowed: check.allowed,
                reason: check.reason || ""
            });
        },
        [activeDrag, draftJson]
    );

    const handleDropAtSlot = useCallback(
        (containerId, index) => {
            if (!activeDrag || !draftJson) return;

            let result;
            if (activeDrag.source === "palette") {
                result = insertComponentAt(draftJson, activeDrag.componentType, containerId, index);
            } else {
                result = moveComponentTo(draftJson, activeDrag.nodeId, containerId, index);
            }

            setActiveDrag(null);
            setDropTarget(null);

            if (!result.ok) {
                setActionError(result.reason || "Không thể thả component vào vị trí này.");
                return;
            }

            if (result.noOp) return;

            const isPaletteInsert = activeDrag.source === "palette";
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            if (isPaletteInsert) {
                setSelectedNode(resolveSelectedNode(result.document, result.insertedNode?.id));
            } else {
                setSelectedNode((prev) => {
                    if (prev?.id) {
                        return resolveSelectedNode(result.document, prev.id);
                    }
                    return resolveSelectedNode(result.document, result.movedNode?.id);
                });
            }
        },
        [activeDrag, draftJson]
    );

    const handleDeleteComponent = useCallback(
        (nodeId) => {
            if (!draftJson) return;
            const result = removeComponentById(draftJson, nodeId);
            if (!result.ok) {
                setActionError(result.reason || "Không thể xóa component.");
                return;
            }
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id));
        },
        [draftJson]
    );

    const handleAddSection = useCallback(() => {
        if (!draftJson) return;
        const result = addEmptySection(draftJson);
        if (!result.ok) {
            setActionError(result.reason || "Không thể thêm Section mới.");
            return;
        }
        setHistory((prev) => pushHistoryState(prev, result.document));
        setActionError("");
        setActionSuccess("");
        if (result.addedSection) {
            setSelectedNode(resolveSelectedNode(result.document, result.addedSection.id));
        }
    }, [draftJson]);

    const handleStartDragSection = useCallback((sectionId) => {
        setActionError("");
        setActionSuccess("");
        setActiveDrag({ source: "section", sectionId });
        setDropTarget(null);
    }, []);

    const handleHoverSectionDrop = useCallback(
        (index) => {
            if (!activeDrag || activeDrag.source !== "section") return;
            setDropTarget({ kind: "section", index });
        },
        [activeDrag]
    );

    const handleMoveSection = useCallback(
        (sectionId, targetIndex) => {
            if (!draftJson) return;
            const result = moveSectionTo(draftJson, sectionId, targetIndex);
            setActiveDrag(null);
            setDropTarget(null);
            if (!result.ok) {
                setActionError(result.reason || "Không thể di chuyển Section.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) =>
                prev?.id
                    ? resolveSelectedNode(result.document, prev.id)
                    : resolveSelectedNode(result.document, sectionId)
            );
        },
        [draftJson]
    );

    const handleDropSectionAt = useCallback(
        (index) => {
            if (!activeDrag || activeDrag.source !== "section") return;
            handleMoveSection(activeDrag.sectionId, index);
        },
        [activeDrag, handleMoveSection]
    );

    const handleDuplicateSection = useCallback(
        (sectionId) => {
            if (!draftJson) return;
            const result = duplicateSectionById(draftJson, sectionId);
            if (!result.ok) {
                setActionError(result.reason || "Không thể nhân bản Section.");
                return;
            }
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            if (result.duplicatedSection) {
                setSelectedNode(resolveSelectedNode(result.document, result.duplicatedSection.id));
            }
        },
        [draftJson]
    );

    const handleDeleteSection = useCallback(
        (sectionId) => {
            if (!draftJson) return;
            const result = removeSectionById(draftJson, sectionId);
            if (!result.ok) {
                setActionError(result.reason || "Không thể xóa Section.");
                return;
            }
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id));
        },
        [draftJson]
    );

    const handleDuplicateComponent = useCallback(
        (nodeId) => {
            if (!draftJson) return;
            const result = duplicateComponentById(draftJson, nodeId);
            if (!result.ok) {
                setActionError(result.reason || "Không thể nhân bản component.");
                return;
            }
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            if (result.duplicatedNode) {
                setSelectedNode(resolveSelectedNode(result.document, result.duplicatedNode.id));
            }
        },
        [draftJson]
    );

    const handleUpdateComponentProps = useCallback(
        (componentId, propPatch) => {
            if (!draftJson) return;
            const result = updateComponentProps(draftJson, componentId, propPatch);
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) =>
                prev?.id
                    ? resolveSelectedNode(result.document, prev.id)
                    : resolveSelectedNode(result.document, componentId)
            );
        },
        [draftJson]
    );

    const handleAssetUploaded = useCallback((asset) => {
        if (!asset?.id) return;
        const key = String(asset.id).toLowerCase();
        setLiveData((prev) => ({
            ...(prev || {}),
            assetsMap: {
                ...((prev && prev.assetsMap) || {}),
                [key]: {
                    id: key,
                    fileName: asset.fileName,
                    mimeType: asset.mimeType,
                    size: asset.size,
                    url: asset.url
                }
            }
        }));
    }, []);

    const handleAssetDeleted = useCallback((assetId) => {
        if (!assetId) return;
        const key = String(assetId).toLowerCase();
        setLiveData((prev) => {
            if (!prev?.assetsMap) return prev;
            const nextMap = { ...prev.assetsMap };
            delete nextMap[key];
            return { ...prev, assetsMap: nextMap };
        });
    }, []);

    const canInsertAssetToSelected =
        selectedNode?.kind === "component" &&
        (selectedNode?.node?.type === "Image" || selectedNode?.node?.type === "Gallery");

    const handleInsertAssetToSelected = useCallback(
        (asset) => {
            if (!asset?.id || !selectedNode?.node) return;
            const targetId = selectedNode.id;
            const targetType = selectedNode.node.type;
            if (targetType === "Image") {
                handleUpdateComponentProps(targetId, { assetId: asset.id });
                return;
            }
            if (targetType === "Gallery") {
                const current = Array.isArray(selectedNode.node.props?.assetIds)
                    ? selectedNode.node.props.assetIds
                    : [];
                if (current.length >= 24) {
                    setActionError("Gallery đã đạt giới hạn tối đa 24 ảnh.");
                    return;
                }
                handleUpdateComponentProps(targetId, { assetIds: [...current, asset.id] });
            }
        },
        [selectedNode, handleUpdateComponentProps]
    );

    const handleMoveComponentOffset = useCallback(
        (nodeId, offset) => {
            if (!draftJson) return;
            const result = moveComponentByOffset(draftJson, nodeId, offset);
            if (!result.ok) {
                setActionError(result.reason || "Không thể di chuyển component.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) =>
                prev?.id
                    ? resolveSelectedNode(result.document, prev.id)
                    : resolveSelectedNode(result.document, nodeId)
            );
        },
        [draftJson]
    );

    const handleMoveComponentToTarget = useCallback(
        (nodeId, targetContainerId, targetIndex) => {
            if (!draftJson) return;
            const result = moveComponentTo(draftJson, nodeId, targetContainerId, targetIndex);
            if (!result.ok) {
                setActionError(result.reason || "Không thể di chuyển component tới vùng chứa này.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) =>
                prev?.id
                    ? resolveSelectedNode(result.document, prev.id)
                    : resolveSelectedNode(result.document, nodeId)
            );
        },
        [draftJson]
    );

    const handleMoveSectionOffset = useCallback(
        (sectionId, offset) => {
            if (!draftJson) return;
            const result = moveSectionByOffset(draftJson, sectionId, offset);
            if (!result.ok) {
                setActionError(result.reason || "Không thể di chuyển Section.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) =>
                prev?.id
                    ? resolveSelectedNode(result.document, prev.id)
                    : resolveSelectedNode(result.document, sectionId)
            );
        },
        [draftJson]
    );

    const handleUpdateStyleProperty = useCallback(
        (nodeId, propKey, value) => {
            if (!draftJson) return;
            const result = setNodeStyleProperty(draftJson, nodeId, propKey, value, device);
            if (!result.ok) {
                setActionError(result.reason || "Không thể cập nhật thuộc tính hiển thị.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id || nodeId));
        },
        [draftJson, device]
    );

    const handleResetStyleProperty = useCallback(
        (nodeId, propKey) => {
            if (!draftJson) return;
            const result = resetNodeStyleProperty(draftJson, nodeId, propKey, device);
            if (!result.ok) {
                setActionError(result.reason || "Không thể đặt lại thuộc tính.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id || nodeId));
        },
        [draftJson, device]
    );

    const handleUpdateVisibility = useCallback(
        (nodeId, breakpoint, visible) => {
            if (!draftJson) return;
            const result = setNodeVisibility(draftJson, nodeId, breakpoint, visible);
            if (!result.ok) {
                setActionError(result.reason || "Không thể cập nhật hiển thị thiết bị.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess("");
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id || nodeId));
        },
        [draftJson]
    );

    const handleCopyDesktopToBreakpoint = useCallback(
        (nodeId, targetBreakpoint) => {
            if (!draftJson) return;
            const result = copyDesktopStylesToBreakpoint(draftJson, nodeId, targetBreakpoint);
            if (!result.ok) {
                setActionError(result.reason || "Không thể sao chép cấu hình từ Desktop.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess(`Đã sao chép cấu hình hợp lệ từ Desktop sang ${targetBreakpoint}.`);
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id || nodeId));
        },
        [draftJson]
    );

    const handleBulkResetBreakpoint = useCallback(
        (nodeId, targetBreakpoint) => {
            if (!draftJson) return;
            const result = resetNodeStyles(draftJson, nodeId, {
                includeLayout: true,
                breakpoint: targetBreakpoint
            });
            if (!result.ok) {
                setActionError(result.reason || "Không thể đặt lại cấu hình thiết bị.");
                return;
            }
            if (result.noOp) return;
            setHistory((prev) => pushHistoryState(prev, result.document));
            setActionError("");
            setActionSuccess(`Đã đặt lại toàn bộ override của ${targetBreakpoint}.`);
            setSelectedNode((prev) => resolveSelectedNode(result.document, prev?.id || nodeId));
        },
        [draftJson]
    );

    const canUndo = canUndoHistory(history);
    const canRedo = canRedoHistory(history);

    const handleUndo = useCallback(() => {
        const res = undoHistory(history);
        if (!res.ok) return;
        setHistory(res.history);
        setActionError("");
        setActionSuccess("");
        setSelectedNode((prev) => resolveSelectedNode(res.history.present, prev?.id));
    }, [history]);

    const handleRedo = useCallback(() => {
        const res = redoHistory(history);
        if (!res.ok) return;
        setHistory(res.history);
        setActionError("");
        setActionSuccess("");
        setSelectedNode((prev) => resolveSelectedNode(res.history.present, prev?.id));
    }, [history]);

    useEffect(() => {
        if (isLoading || loadError || isPreviewMode) return undefined;

        const handleKeyDown = (e) => {
            const target = e.target;
            if (
                target &&
                (target.tagName === "INPUT" ||
                    target.tagName === "TEXTAREA" ||
                    target.tagName === "SELECT" ||
                    target.isContentEditable)
            ) {
                return;
            }

            if (e.altKey && !e.ctrlKey && !e.metaKey) {
                if (!selectedNode?.id) return;
                if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (selectedNode.kind === "section") {
                        handleMoveSectionOffset(selectedNode.id, -1);
                    } else {
                        handleMoveComponentOffset(selectedNode.id, -1);
                    }
                    return;
                }
                if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (selectedNode.kind === "section") {
                        handleMoveSectionOffset(selectedNode.id, 1);
                    } else {
                        handleMoveComponentOffset(selectedNode.id, 1);
                    }
                    return;
                }
            }

            if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
            const key = e.key.toLowerCase();
            if (key === "z" && !e.shiftKey) {
                e.preventDefault();
                handleUndo();
            } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
                e.preventDefault();
                handleRedo();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        isLoading,
        loadError,
        isPreviewMode,
        selectedNode,
        handleUndo,
        handleRedo,
        handleMoveComponentOffset,
        handleMoveSectionOffset
    ]);

    const dndContextValue = useMemo(
        () => ({
            activeDrag,
            dropTarget,
            onStartDragCanvas: handleStartDragCanvas,
            onStartDragSection: handleStartDragSection,
            onEndDrag: handleEndDrag,
            onHoverDropSlot: handleHoverDropSlot,
            onDropAtSlot: handleDropAtSlot,
            onHoverSectionDrop: handleHoverSectionDrop,
            onDropSectionAt: handleDropSectionAt,
            onMoveSection: handleMoveSection,
            onDuplicateSection: handleDuplicateSection,
            onDeleteSection: handleDeleteSection,
            onDeleteComponent: handleDeleteComponent,
            onDuplicateComponent: handleDuplicateComponent,
            onMoveComponentOffset: handleMoveComponentOffset
        }),
        [
            activeDrag,
            dropTarget,
            handleStartDragCanvas,
            handleStartDragSection,
            handleEndDrag,
            handleHoverDropSlot,
            handleDropAtSlot,
            handleHoverSectionDrop,
            handleDropSectionAt,
            handleMoveSection,
            handleDuplicateSection,
            handleDeleteSection,
            handleDeleteComponent,
            handleDuplicateComponent,
            handleMoveComponentOffset
        ]
    );

    if (isLoading) {
        return (
            <div className="wb-builder-state">
                <div className="wb-builder-state__card">Đang tải Website Builder...</div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="wb-builder-state">
                <div className="wb-builder-state__card wb-builder-state__card--error" role="alert">
                    <FiAlertCircle className="wb-builder-state__icon" />
                    <h3>Không thể mở trình chỉnh sửa</h3>
                    <p>{loadError}</p>
                    <div className="wb-builder-state__actions">
                        <button
                            type="button"
                            className="wb-btn-secondary"
                            onClick={() => navigate("/dashboard/website/pages")}
                        >
                            Quay lại danh sách trang
                        </button>
                        <button type="button" className="wb-btn-primary" onClick={triggerReload}>
                            <FiRefreshCw /> Thử lại
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="wb-builder-shell">
            <BuilderToolbar
                page={page}
                device={device}
                onChangeDevice={setDevice}
                isPreviewMode={isPreviewMode}
                onTogglePreview={handleTogglePreview}
                onSaveDraft={handleSaveDraft}
                isSaving={isSaving}
                isLoadingPreview={isLoadingPreview}
                onBack={() => navigate("/dashboard/website/pages")}
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={handleUndo}
                onRedo={handleRedo}
            />

            {(actionError || actionSuccess) && (
                <div className={`wb-status-bar ${actionError ? "is-error" : "is-success"}`} role="status">
                    {actionError ? <FiAlertCircle /> : <FiCheckCircle />}
                    <span>{actionError || actionSuccess}</span>
                    {actionError && (
                        <button type="button" className="wb-status-bar__reload" onClick={triggerReload}>
                            Tải lại trang
                        </button>
                    )}
                </div>
            )}

            <div className={`wb-builder-workspace ${isPreviewMode ? "is-preview" : ""}`}>
                {!isPreviewMode && (
                    <BuilderLeftSidebar
                        document={draftJson}
                        device={device}
                        selectedNodeId={selectedNode?.id || null}
                        onSelectNode={setSelectedNode}
                        onStartDragPalette={handleStartDragPalette}
                        onEndDrag={handleEndDrag}
                        canInsertAssetToSelected={canInsertAssetToSelected}
                        onInsertAssetToSelected={handleInsertAssetToSelected}
                        onAssetUploaded={handleAssetUploaded}
                        onAssetDeleted={handleAssetDeleted}
                    />
                )}

                <BuilderCanvas
                    document={draftJson}
                    device={device}
                    isPreviewMode={isPreviewMode}
                    showHiddenElements={showHiddenElements}
                    onToggleShowHiddenElements={() => setShowHiddenElements((v) => !v)}
                    selectedNodeId={selectedNode?.id || null}
                    onSelectNode={setSelectedNode}
                    liveData={liveData}
                    dnd={dndContextValue}
                    onAddSection={handleAddSection}
                />

                {!isPreviewMode && (
                    <BuilderInspector
                        document={draftJson}
                        selectedNode={selectedNode}
                        device={device}
                        onUpdateStyleProperty={handleUpdateStyleProperty}
                        onResetStyleProperty={handleResetStyleProperty}
                        onUpdateVisibility={handleUpdateVisibility}
                        onCopyDesktopToBreakpoint={handleCopyDesktopToBreakpoint}
                        onBulkResetBreakpoint={handleBulkResetBreakpoint}
                        onDeleteComponent={handleDeleteComponent}
                        onDuplicateComponent={handleDuplicateComponent}
                        onDeleteSection={handleDeleteSection}
                        onDuplicateSection={handleDuplicateSection}
                        onMoveComponentOffset={handleMoveComponentOffset}
                        onMoveSectionOffset={handleMoveSectionOffset}
                        onMoveComponentToTarget={handleMoveComponentToTarget}
                        assetsMap={liveData?.assetsMap || {}}
                        onUpdateComponentProps={handleUpdateComponentProps}
                        onOpenAssetLibrary={(mode) => setAssetModalMode(mode)}
                    />
                )}
            </div>

            <AssetLibraryModal
                isOpen={Boolean(assetModalMode)}
                mode={assetModalMode || "modal-single"}
                selectedIds={
                    selectedNode?.node?.type === "Image" && selectedNode?.node?.props?.assetId
                        ? [selectedNode.node.props.assetId]
                        : selectedNode?.node?.type === "Gallery" &&
                          Array.isArray(selectedNode?.node?.props?.assetIds)
                        ? selectedNode.node.props.assetIds
                        : []
                }
                maxSelection={24}
                onClose={() => setAssetModalMode(null)}
                onSelectSingle={(asset) => {
                    if (selectedNode?.id && asset?.id) {
                        handleUpdateComponentProps(selectedNode.id, { assetId: asset.id });
                    }
                }}
                onConfirmMulti={(ids) => {
                    if (selectedNode?.id) {
                        handleUpdateComponentProps(selectedNode.id, { assetIds: ids });
                    }
                }}
                onAssetUploaded={handleAssetUploaded}
                onAssetDeleted={handleAssetDeleted}
            />
        </div>
    );
}

export default WebsiteBuilderPage;
