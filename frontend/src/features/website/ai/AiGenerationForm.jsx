import { useState } from "react";
import { FiAlertCircle, FiZap } from "react-icons/fi";

function AiGenerationForm({
    defaultPageType = "bio",
    isLoading = false,
    onGenerate
}) {
    const [pageType, setPageType] = useState(defaultPageType);
    const [prompt, setPrompt] = useState("");
    const [templateId, setTemplateId] = useState("");
    const [designPreferences, setDesignPreferences] = useState("");
    const [validationError, setValidationError] = useState("");

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isLoading) return;
        const trimmed = prompt.trim();
        if (!trimmed) {
            setValidationError("Vui lòng nhập mô tả website mong muốn.");
            return;
        }
        if (trimmed.length > 2000) {
            setValidationError("Mô tả website không được vượt quá 2000 ký tự.");
            return;
        }
        setValidationError("");
        onGenerate({
            pageType,
            prompt: trimmed,
            templateId: templateId.trim() || null,
            designPreferences: designPreferences.trim() || null
        });
    };

    return (
        <form className="wb-ai-gen-form" onSubmit={handleSubmit} noValidate>
            {validationError && (
                <div className="wb-ai-error" role="alert">
                    <FiAlertCircle />
                    <span>{validationError}</span>
                </div>
            )}

            <div className="wb-ai-field">
                <label htmlFor="wb-ai-gen-pagetype">Loại trang</label>
                <select
                    id="wb-ai-gen-pagetype"
                    value={pageType}
                    onChange={(e) => setPageType(e.target.value)}
                    disabled={isLoading}
                >
                    <option value="bio">Bio Page (Trang chính)</option>
                    <option value="landing">Landing Page</option>
                </select>
            </div>

            <div className="wb-ai-field">
                <label htmlFor="wb-ai-gen-prompt">Mô tả website mong muốn *</label>
                <textarea
                    id="wb-ai-gen-prompt"
                    rows={3}
                    maxLength={2000}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Ví dụ: Tạo website spa phong cách sang trọng, màu pastel, có bảng dịch vụ và đặt lịch..."
                    disabled={isLoading}
                    required
                />
            </div>

            <div className="wb-ai-field">
                <label htmlFor="wb-ai-gen-prefs">Phong cách / Màu sắc (tùy chọn)</label>
                <input
                    id="wb-ai-gen-prefs"
                    type="text"
                    maxLength={500}
                    value={designPreferences}
                    onChange={(e) => setDesignPreferences(e.target.value)}
                    placeholder="Tối giản, màu tím pastel, font hiện đại..."
                    disabled={isLoading}
                />
            </div>

            <div className="wb-ai-field">
                <label htmlFor="wb-ai-gen-template">Mã Template tham khảo (tùy chọn)</label>
                <input
                    id="wb-ai-gen-template"
                    type="text"
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    placeholder="Để trống nếu tạo tự do"
                    disabled={isLoading}
                />
            </div>

            <button type="submit" className="wb-btn-primary wb-btn-sm" disabled={isLoading}>
                <FiZap />
                <span>{isLoading ? "AI đang tạo website..." : "Tạo đề xuất Website"}</span>
            </button>
        </form>
    );
}

export default AiGenerationForm;
