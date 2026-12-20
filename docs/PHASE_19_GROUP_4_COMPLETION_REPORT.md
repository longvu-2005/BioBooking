# PHASE 19 – GROUP 19.4: AI CHAT EDITING ENGINE — COMPLETION REPORT

## 1. Chat Editing Architecture

Luồng AI Chat Editing cho phép Owner chỉnh sửa Website Document hiện có thông qua hội thoại:
1. `POST /api/website/ai/chat` đi qua `authenticate` + `createAiRateLimitMiddleware()`.
2. `websiteAiService.chatEditWebsiteProposal` tải `Profile`, `BusinessType`, `enabledModules`, `Site`, và bản `DraftJson` + `DraftVersion` mới nhất từ `dbo.WebsitePages` (không tin `draftJson` hay `profileId` từ Frontend).
3. Kiểm tra `expectedDraftVersion` nếu client truyền lên; nếu lệch với `DraftVersion` trong DB trả `409 DRAFT_VERSION_CONFLICT`.
4. `aiConversationStore` quản lý `conversationId` có kiểm tra quyền sở hữu `(accountId, profileId, pageId)`.
5. `buildChatEditingPrompt` tạo `<current_document_context>`, `<conversation_history>`, `<user_message>` đã sanitize chống prompt injection.
6. AI Provider trả về `{ assistantMessage, operations, warnings }`.
7. `applyPatchOperations` áp dụng operations bất biến lên bản sao của `DraftJson`; nếu hợp lệ, `validateGeneratedWebsiteOutput` kiểm tra lại toàn bộ qua `validateWebsiteDocument`, `BusinessType`, `enabledModules`, và `validateDocumentAssetOwnership` (tối đa 1 repair retry).
8. Trả về `proposal` (`proposalId`, `operations`, `warnings`, `previewDocument`, `baseDraftVersion`) — **không tự lưu Draft và không Publish**.

---

## 2. Patch Operation Schema (`backend/src/ai/aiPatchApplier.js`)

Whitelist 7 loại operation (`ALLOWED_PATCH_OPERATIONS`):
- `update_content`: `{ op: "update_content", targetNodeId, props }`
- `update_style`: `{ op: "update_style", targetNodeId, breakpoint?: "desktop"|"tablet"|"mobile", styles }`
- `update_layout`: `{ op: "update_layout", targetNodeId, breakpoint?: "desktop"|"tablet"|"mobile", layout }`
- `add_component`: `{ op: "add_component", parentId, index?, component | section }`
- `remove_component`: `{ op: "remove_component", targetNodeId }` (luôn sinh warning, đặc biệt với `Booking`, `TableReservation`, `Services`, `MenuCatalog`, `Pricing`, `Contact` hoặc section có component con)
- `move_component`: `{ op: "move_component", targetNodeId, targetParentId, index? }`
- `update_visibility`: `{ op: "update_visibility", targetNodeId, visibility }`

---

## 3. Patch Engine

- **Immutable**: Deep-clone document gốc trước khi áp dụng; không mutate dữ liệu gốc.
- **Bảo toàn**: Giữ nguyên ID, props, styles, layout, và responsive của mọi node không nằm trong target.
- **Atomic**: Nếu bất kỳ operation nào thất bại (sai op, thiếu targetNodeId, parent không hợp lệ, self/descendant drop, trùng ID, vượt `MAX_SECTIONS`/`MAX_TOTAL_COMPONENTS`/`MAX_NESTING_DEPTH`), toàn bộ patch bị từ chối, không trả về document áp dụng dở dang.

---

## 4. Conversation Handling (`backend/src/ai/aiConversationStore.js`)

- Sử dụng in-memory session store có kiểm soát: `MAX_SESSIONS = 500`, `SESSION_TTL_MS = 2 giờ`, `MAX_MESSAGES_PER_SESSION = 20`.
- Kiểm tra ownership theo `(accountId, profileId, pageId)`; từ chối `404` nếu `conversationId` thuộc Owner hoặc Page khác.
- **Giới hạn**: Dữ liệu hội thoại lưu in-memory nên sẽ mất khi restart server (không tạo SQL migration trong Group 19.4).

---

## 5. API Contract (`POST /api/website/ai/chat`)

- **Request**: `{ pageId, message, conversationId?, expectedDraftVersion? }`
- **Response `200`**:
  ```json
  {
    "success": true,
    "data": {
      "conversationId": "uuid",
      "assistantMessage": "...",
      "proposal": {
        "proposalId": "uuid",
        "operations": [...],
        "warnings": [...],
        "previewDocument": { ... },
        "baseDraftVersion": 3
      }
    }
  }
  ```

---

## 6. Validation, Security & Version Conflict Handling

- Authentication bắt buộc + Owner isolation + AI rate limit.
- Zero-trust validation trên AI output (`validateWebsiteDocument`, `BusinessType`, `enabledModules`, `validateDocumentAssetOwnership`).
- Chống Prompt Injection qua delimiter tags và strip thẻ giả mạo trong `<user_message>`, `<current_document_context>`, `<conversation_history>`.
- `baseDraftVersion` gắn với từng proposal; `expectedDraftVersion` không khớp trả `409 DRAFT_VERSION_CONFLICT`, tuyệt đối không ghi đè Draft mới hơn.

---

## 7. Tests & Regression Results

- `node backend/test-phase19-group4-ai-chat-editing.mjs`: **3/3 PASS (bao phủ đủ 24/24 kịch bản)** — dùng Mock Provider & Mock DB, không gọi Gemini API thật.
- Regression suite:
  - `test-phase17-group3-publish.mjs`: **exit=0**
  - `test-phase18-group4-reservations.mjs`: **exit=0**
  - `test-phase19-group2-ai-provider.mjs`: **exit=0**
  - `test-phase19-group3-ai-generation.mjs`: **exit=0**
  - `test-phase19-group4-ai-chat-editing.mjs`: **exit=0**
- `node --check` trên toàn bộ 6 file backend mới/sửa: **PASS** (exit 0).
- `git diff --check`: **PASS** (exit 0).

---

## 8. Limitations & Công việc cho Group 19.5 và 19.6

- **Limitations**: Chưa chạy live Gemini API với `GEMINI_API_KEY` thật; conversation history đang lưu in-memory.
- **Group 19.5**: Triển khai Frontend AI Assistant Panel, hiển thị chat history, quick prompts, preview generated website & chat changes.
- **Group 19.6**: Hoàn thiện Apply Changes API/UI với kiểm tra `DraftVersion`, Undo/Redo integration, và tuning cho từng ngành kinh doanh.
