import { useEffect, useRef, useState } from "react";
import { FiMessageSquare, FiMinimize2, FiSend, FiX, FiZap } from "react-icons/fi";
import AiConversation from "./AiConversation";
import AiGenerationForm from "./AiGenerationForm";
import AiProposalPreview from "./AiProposalPreview";
import { formatAiApiError, getQuickPromptsForBusinessType } from "./aiAssistantUtils";
import { chatEditWebsiteWithAi, generateWebsiteWithAi } from "./aiWebsiteService";
import "./AiAssistant.css";

function AiAssistantPanel({
    isOpen,
    onClose,
    page,
    businessType = "spa_salon",
    device = "desktop",
    liveData = null,
    onReloadDraft,
    onApplyProposal,
    onCreateNewPageFromProposal,
    initialOverrides = null
}) {
    const [activeTab, setActiveTab] = useState(initialOverrides?.activeTab || "chat");
    const [isMinimized, setIsMinimized] = useState(false);

    const [conversationId, setConversationId] = useState(
        initialOverrides?.conversationId || null
    );
    const [messages, setMessages] = useState(initialOverrides?.messages || []);
    const [chatInput, setChatInput] = useState(initialOverrides?.chatInput || "");
    const [lastFailedRequest, setLastFailedRequest] = useState(null);

    const [isLoading, setIsLoading] = useState(Boolean(initialOverrides?.isLoading));
    const [isApplying, setIsApplying] = useState(Boolean(initialOverrides?.isApplying));
    const [applyError, setApplyError] = useState(initialOverrides?.applyError || null);
    const [errorState, setErrorState] = useState(initialOverrides?.errorState || null);
    const [activeProposal, setActiveProposal] = useState(
        initialOverrides?.activeProposal || null
    );

    const abortRef = useRef(null);

    useEffect(() => {
        return () => {
            if (abortRef.current) {
                abortRef.current.abort();
            }
        };
    }, []);

    if (!isOpen) return null;

    const quickPrompts = getQuickPromptsForBusinessType(businessType);

    const handleChatSend = async (rawText) => {
        const text = String(rawText ?? chatInput).trim();
        const requestPageId = page?.id;
        if (!text || isLoading || !requestPageId) return;

        if (abortRef.current) abortRef.current.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setIsLoading(true);
        setErrorState(null);
        setLastFailedRequest({ type: "chat", message: text });
        setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: "user", content: text }]);
        setChatInput("");

        try {
            const res = await chatEditWebsiteWithAi(
                {
                    pageId: requestPageId,
                    message: text,
                    conversationId,
                    expectedDraftVersion: page.draftVersion
                },
                controller.signal
            );
            if (controller.signal.aborted) return;
            const data = res?.data || {};
            if (data.conversationId) {
                setConversationId(data.conversationId);
            }
            if (data.assistantMessage) {
                setMessages((prev) => [
                    ...prev,
                    { id: `a_${Date.now()}`, role: "assistant", content: data.assistantMessage }
                ]);
            }
            if (data.proposal?.previewDocument) {
                setActiveProposal({
                    proposalId: data.proposal.proposalId,
                    targetPageId: requestPageId,
                    mode: "chat_patch",
                    document: data.proposal.previewDocument,
                    operations: data.proposal.operations || [],
                    warnings: data.proposal.warnings || [],
                    summary: data.assistantMessage,
                    baseDraftVersion: data.proposal.baseDraftVersion
                });
            }
            setLastFailedRequest(null);
        } catch (err) {
            if (
                controller.signal.aborted ||
                err?.name === "CanceledError" ||
                err?.code === "ERR_CANCELED"
            ) {
                return;
            }
            setErrorState(formatAiApiError(err));
        } finally {
            if (!controller.signal.aborted) {
                setIsLoading(false);
            }
        }
    };

    const handleGenerate = async (genPayload) => {
        if (isLoading) return;
        const requestPageId = page?.id || null;

        if (abortRef.current) abortRef.current.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setIsLoading(true);
        setErrorState(null);
        setLastFailedRequest({ type: "generate", payload: genPayload });

        try {
            const res = await generateWebsiteWithAi(genPayload, controller.signal);
            if (controller.signal.aborted) return;
            const data = res?.data || {};
            if (data.document) {
                setActiveProposal({
                    proposalId: data.generationId,
                    targetPageId: requestPageId,
                    mode: "generate",
                    document: data.document,
                    operations: [],
                    warnings: data.warnings || [],
                    summary: data.summary || "Đã tạo đề xuất website mới."
                });
            }
            setLastFailedRequest(null);
        } catch (err) {
            if (
                controller.signal.aborted ||
                err?.name === "CanceledError" ||
                err?.code === "ERR_CANCELED"
            ) {
                return;
            }
            setErrorState(formatAiApiError(err));
        } finally {
            if (!controller.signal.aborted) {
                setIsLoading(false);
            }
        }
    };

    const handleRetry = () => {
        if (!lastFailedRequest || isLoading) return;
        if (lastFailedRequest.type === "chat") {
            handleChatSend(lastFailedRequest.message);
        } else if (lastFailedRequest.type === "generate") {
            handleGenerate(lastFailedRequest.payload);
        }
    };

    const handleApplyToCurrentPage = async (proposal) => {
        if (!onApplyProposal || isApplying || isLoading || proposal?.applied) return;
        setIsApplying(true);
        setApplyError(null);
        try {
            const res = await onApplyProposal(proposal);
            if (res?.ok) {
                setActiveProposal((prev) => (prev ? { ...prev, applied: true } : prev));
            } else if (res && !res.skipped) {
                setApplyError({
                    message: res.message || "Không thể áp dụng Proposal vào Draft.",
                    isVersionConflict: res.errorKind === "conflict"
                });
            }
        } finally {
            setIsApplying(false);
        }
    };

    const handleCreateNewPage = async ({ name, slug }) => {
        if (!onCreateNewPageFromProposal || isApplying || isLoading || !activeProposal || activeProposal.applied) return;
        setIsApplying(true);
        setApplyError(null);
        try {
            const res = await onCreateNewPageFromProposal({ proposal: activeProposal, name, slug });
            if (res?.ok) {
                setActiveProposal((prev) => (prev ? { ...prev, applied: true } : prev));
            } else if (res && !res.skipped) {
                setApplyError({
                    message: res.message || "Không thể tạo trang mới từ Proposal.",
                    isVersionConflict: res.errorKind === "conflict"
                });
            }
        } finally {
            setIsApplying(false);
        }
    };

    return (
        <aside
            className={`wb-ai-panel ${isMinimized ? "is-minimized" : ""}`}
            aria-label="AI Website Assistant"
        >
            <div className="wb-ai-panel__head">
                <div className="wb-ai-panel__title">
                    <FiZap />
                    <span>AI Website Assistant</span>
                </div>
                <div className="wb-ai-panel__head-actions">
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={() => setIsMinimized((v) => !v)}
                        aria-label={isMinimized ? "Mở rộng AI Assistant" : "Thu gọn AI Assistant"}
                        title={isMinimized ? "Mở rộng" : "Thu gọn"}
                    >
                        <FiMinimize2 />
                    </button>
                    <button
                        type="button"
                        className="wb-icon-close-btn"
                        onClick={onClose}
                        aria-label="Đóng AI Assistant"
                    >
                        <FiX />
                    </button>
                </div>
            </div>

            {!isMinimized && (
                <div className="wb-ai-panel__body">
                    <div className="wb-ai-tabs" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "chat"}
                            className={`wb-ai-tab ${activeTab === "chat" ? "is-active" : ""}`}
                            onClick={() => setActiveTab("chat")}
                        >
                            <FiMessageSquare /> Chỉnh sửa qua Chat
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === "generate"}
                            className={`wb-ai-tab ${activeTab === "generate" ? "is-active" : ""}`}
                            onClick={() => setActiveTab("generate")}
                        >
                            <FiZap /> Tạo website mới
                        </button>
                    </div>

                    {activeTab === "chat" ? (
                        <>
                            <div className="wb-ai-quick-prompts">
                                {quickPrompts.map((q) => (
                                    <button
                                        key={q}
                                        type="button"
                                        className="wb-ai-quick-btn"
                                        disabled={isLoading}
                                        onClick={() => handleChatSend(q)}
                                    >
                                        {q}
                                    </button>
                                ))}
                            </div>

                            <AiConversation
                                messages={messages}
                                isLoading={isLoading}
                                errorState={errorState}
                                onRetry={handleRetry}
                                onReloadDraft={onReloadDraft}
                            />

                            <form
                                className="wb-ai-input-row"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleChatSend();
                                }}
                            >
                                <input
                                    type="text"
                                    value={chatInput}
                                    onChange={(e) => setChatInput(e.target.value)}
                                    placeholder="Nhập yêu cầu chỉnh sửa..."
                                    maxLength={2000}
                                    disabled={isLoading}
                                    aria-label="Prompt chỉnh sửa website"
                                />
                                <button
                                    type="submit"
                                    className="wb-btn-primary wb-btn-sm"
                                    disabled={isLoading || !chatInput.trim()}
                                    aria-label="Gửi"
                                >
                                    <FiSend />
                                </button>
                            </form>
                        </>
                    ) : (
                        <>
                            <AiGenerationForm
                                defaultPageType={page?.pageType || "bio"}
                                isLoading={isLoading}
                                onGenerate={handleGenerate}
                            />
                            {errorState && (
                                <div className="wb-ai-error" role="alert">
                                    <span>{errorState.message}</span>
                                </div>
                            )}
                        </>
                    )}

                    {activeProposal && (
                        <AiProposalPreview
                            key={activeProposal.proposalId || "active-proposal"}
                            proposal={activeProposal}
                            currentDraftVersion={page?.draftVersion || 1}
                            currentPageType={page?.pageType || "bio"}
                            device={device}
                            liveData={liveData}
                            isApplying={isApplying}
                            applyError={applyError}
                            onApplyToCurrentPage={handleApplyToCurrentPage}
                            onCreateNewPage={handleCreateNewPage}
                            onReloadDraft={onReloadDraft}
                            onDiscard={() => {
                                setApplyError(null);
                                setActiveProposal(null);
                            }}
                        />
                    )}
                </div>
            )}
        </aside>
    );
}

export default AiAssistantPanel;
