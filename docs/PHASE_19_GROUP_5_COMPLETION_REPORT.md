# PHASE 19 – GROUP 19.5: AI ASSISTANT UI INTEGRATION — COMPLETION REPORT

## 1. UI Components (`frontend/src/features/website/ai/`)

- `AiAssistantPanel.jsx` — Panel chính tích hợp vào Website Builder (header, minimize/close, chuyển tab `Chỉnh sửa qua Chat` / `Tạo website mới`, quick prompts theo `businessType`, quản lý `conversationId` và `activeProposal`).
- `AiConversation.jsx` — Hiển thị lịch sử hội thoại, empty state, loading indicator, error state + nút `Thử lại`, và banner `DRAFT_VERSION_CONFLICT` + nút `Tải lại Draft mới nhất`.
- `AiGenerationForm.jsx` — Form tạo website mới (`pageType`, `prompt`, `designPreferences`, `templateId`), validate đầu vào và khóa nút khi đang xử lý.
- `AiProposalPreview.jsx` — Hiển thị rõ badge `AI Proposal · Chưa áp dụng vào Draft`, danh sách operations (`OP_LABELS`), `warnings`, Preview bằng `WebsiteRenderer` (`mode="preview"`), nút `Hủy bỏ Proposal` và nút `Áp dụng vào Draft (Group 19.6)` (chưa kích hoạt Apply ở Group 19.5).
- `aiWebsiteService.js` & `aiAssistantUtils.js` & `AiAssistant.css`.

---

## 2. API Integration

- `generateWebsiteWithAi`: `POST /api/website/ai/generate` (`{ pageType, prompt, templateId?, designPreferences? }`).
- `chatEditWebsiteWithAi`: `POST /api/website/ai/chat` (`{ pageId, message, conversationId?, expectedDraftVersion? }`), không gửi `draftJson` từ Frontend.

---

## 3. Proposal Preview & Website Builder Integration

- Tích hợp nút `AI Assistant` vào `BuilderToolbar.jsx` và `<AiAssistantPanel />` vào `WebsiteBuilderPage.jsx`.
- Mở panel, chat, generate hoặc discard proposal hoàn toàn không làm thay đổi `history.present` (`draftJson`), Undo/Redo, Save Draft hay Publish status.
- Responsive trên Desktop (`400px` side panel), Tablet và Mobile (`left: 8px; right: 8px; width: auto`).

---

## 4. Tests, Lint, Build & Diff Check

- `node frontend/src/features/website/__tests__/phase19-group5-ai-ui.test.mjs`: **5/5 PASS** (exit 0) — dùng Mock API & Vite SSR, không gọi Gemini thật.
- `npm --prefix frontend run lint`: **0 warnings, 0 errors** (127 files).
- `npm --prefix frontend run build`: **PASS** (221 modules, built in 722ms).
- `git diff --check`: **PASS** (exit 0).

---

## 5. Limitations & Công việc cần thực hiện ở Group 19.6

- **Limitations**: Nút `Áp dụng vào Draft` đang ở trạng thái chờ Group 19.6; chưa chạy Browser Runtime QA trên Chrome thật.
- **Group 19.6**: Hoàn thiện Backend/Frontend **Apply Changes** (áp dụng proposal vào Draft với optimistic locking `DraftVersion`, tích hợp Undo/Redo `pushHistoryState`, và tuning theo ngành).
