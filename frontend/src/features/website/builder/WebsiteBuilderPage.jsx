import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiAlertCircle, FiCheckCircle, FiRefreshCw } from "react-icons/fi";
import { getPageById, getPagePreview, savePageDraft } from "../../../services/websiteService";
import BuilderCanvas from "./BuilderCanvas";
import BuilderInspector from "./BuilderInspector";
import BuilderLeftSidebar from "./BuilderLeftSidebar";
import BuilderToolbar from "./BuilderToolbar";
import "./WebsiteBuilderPage.css";

function WebsiteBuilderPage() {
    const { pageId } = useParams();
    const navigate = useNavigate();

    const [page, setPage] = useState(null);
    const [draftJson, setDraftJson] = useState(null);
    const [device, setDevice] = useState("desktop");
    const [selectedNode, setSelectedNode] = useState(null);

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [actionError, setActionError] = useState("");
    const [actionSuccess, setActionSuccess] = useState("");

    const [isSaving, setIsSaving] = useState(false);
    const [isPreviewMode, setIsPreviewMode] = useState(false);
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);
    const [liveData, setLiveData] = useState(null);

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
                setDraftJson(loadedPage?.draftJson || null);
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
                    availabilities: previewData.availabilities || []
                });
                if (previewData.page?.draftJson) {
                    setDraftJson(previewData.page.draftJson);
                }
            }
            setSelectedNode(null);
            setIsPreviewMode(true);
        } catch (err) {
            setActionError(err.response?.data?.message || "Không thể tải chế độ xem trước (Preview).");
        } finally {
            setIsLoadingPreview(false);
        }
    };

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
                        selectedNodeId={selectedNode?.id || null}
                        onSelectNode={setSelectedNode}
                    />
                )}

                <BuilderCanvas
                    document={draftJson}
                    device={device}
                    isPreviewMode={isPreviewMode}
                    selectedNodeId={selectedNode?.id || null}
                    onSelectNode={setSelectedNode}
                    liveData={liveData}
                />

                {!isPreviewMode && <BuilderInspector selectedNode={selectedNode} />}
            </div>
        </div>
    );
}

export default WebsiteBuilderPage;
