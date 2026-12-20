import { FiAlertCircle, FiRefreshCw } from "react-icons/fi";

function AiConversation({
    messages = [],
    isLoading = false,
    errorState = null,
    onRetry,
    onReloadDraft
}) {
    return (
        <div className="wb-ai-messages" aria-live="polite">
            {messages.length === 0 && !isLoading && !errorState ? (
                <div className="wb-ai-empty">
                    Hãy mô tả thay đổi bạn muốn (ví dụ: đổi màu chủ đạo, thêm nút liên hệ, tối ưu mobile...).
                </div>
            ) : (
                messages.map((msg, idx) => (
                    <div
                        key={msg.id || idx}
                        className={`wb-ai-msg wb-ai-msg--${msg.role === "user" ? "user" : "assistant"}`}
                    >
                        <div className="wb-ai-msg__role">
                            {msg.role === "user" ? "Bạn" : "AI Assistant"}
                        </div>
                        <div className="wb-ai-msg__content">{msg.content}</div>
                    </div>
                ))
            )}

            {isLoading && (
                <div className="wb-ai-loading">AI đang phân tích và tạo đề xuất...</div>
            )}

            {errorState && (
                <div className="wb-ai-error" role="alert">
                    <FiAlertCircle />
                    <div className="wb-ai-error__body">
                        <span>{errorState.message}</span>
                        <div className="wb-ai-error__actions">
                            {errorState.isVersionConflict && onReloadDraft && (
                                <button
                                    type="button"
                                    className="wb-tool-btn"
                                    onClick={onReloadDraft}
                                >
                                    <FiRefreshCw /> Tải lại Draft mới nhất
                                </button>
                            )}
                            {onRetry && !errorState.isVersionConflict && (
                                <button
                                    type="button"
                                    className="wb-tool-btn"
                                    onClick={onRetry}
                                >
                                    <FiRefreshCw /> Thử lại
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AiConversation;
