# PHASE 19 – GROUP 19.3: AI WEBSITE GENERATION — COMPLETION REPORT

## 1. Kiến trúc Generation

Luồng AI Website Generation chạy hoàn toàn phía Backend, không lưu Draft và không Publish:
1. `POST /api/website/ai/generate` đi qua `authenticate` (JWT) + `createAiRateLimitMiddleware()`.
2. `websiteAiService.generateWebsiteProposal` tự xác định `Profile` từ `req.user.id`, đọc `BusinessType` và `enabledModules` (`ProfileModules`) từ DB.
3. `aiPromptBuilder.js` dựng `systemInstruction` và `userPrompt` với delimiter `<business_context>` / `<user_prompt>`, chỉ liệt kê component hợp lệ theo `BusinessType` & `enabledModules`.
4. `createAIProvider().generateJson(...)` gọi AI Provider (mặc định `GeminiProvider`).
5. `aiOutputValidator.js` kiểm tra toàn bộ output qua `validateWebsiteDocument`, `SCHEMA_VERSION = 1`, `BusinessType`, `enabledModules`, và `validateDocumentAssetOwnership`. Nếu lỗi, thử sửa tối đa `MAX_REPAIR_ATTEMPTS = 1` lần; nếu vẫn lỗi trả `422 AI_INVALID_RESPONSE`.
6. Trả về proposal (`generationId`, `document`, `summary`, `warnings`) để Frontend Preview & Owner quyết định Apply ở các Group sau.

---

## 2. Files Added / Modified

### Created
- `backend/src/ai/aiPromptBuilder.js`
- `backend/src/ai/aiOutputValidator.js`
- `backend/src/services/websiteAiService.js`
- `backend/src/controllers/websiteAiController.js`
- `backend/src/routes/websiteAiRoutes.js`
- `backend/test-phase19-group3-ai-generation.mjs`
- `docs/PHASE_19_GROUP_3_COMPLETION_REPORT.md`

### Modified
- `backend/src/routes/websiteRoutes.js` — Mount `router.use("/ai", websiteAiRoutes)` sau `router.use(authenticate)`.

---

## 3. API Contract

### `POST /api/website/ai/generate`
- **Auth**: `Bearer JWT` (`owner` role bắt buộc).
- **Rate Limit**: `createAiRateLimitMiddleware()` (`429 AI_RATE_LIMITED`).
- **Request Body**:
  - `pageType`: `"bio"` | `"landing"` (bắt buộc)
  - `prompt`: string (bắt buộc, `1..2000` ký tự)
  - `templateId`: string (tùy chọn, kiểm tra `systemTemplateRegistry` và `supportedPageTypes`)
  - `designPreferences`: string | object (tùy chọn, tối đa 500 ký tự)
- **Response `200`**:
  ```json
  {
    "success": true,
    "data": {
      "generationId": "uuid",
      "pageType": "bio",
      "businessType": "spa_salon",
      "enabledModules": ["service_booking"],
      "document": { "schemaVersion": 1, "pageMeta": {}, "theme": {}, "globalStyles": {}, "sections": [] },
      "summary": "...",
      "warnings": []
    }
  }
  ```

---

## 4. Prompt Builder & Output Validator

- **`aiPromptBuilder.js`**:
  - `getAllowedComponentsForBusiness(businessType, enabledModules)`:
    - Chung: `Heading`, `Text`, `Image`, `Button`, `Gallery`, `Columns`, `Grid`, `Pricing`, `Contact`, `SocialLinks`, `Footer`.
    - `spa_salon`: thêm `Services`, `Booking` khi `service_booking` bật; cấm `MenuCatalog`, `TableReservation`.
    - `restaurant` / `cafe`: thêm `MenuCatalog` (khi `menu_catalog` bật) và `TableReservation` (khi `table_reservation` bật); cấm `Services`, `Booking`.
- **`aiOutputValidator.js`**:
  - Chạy `validateWebsiteDocument` (`SCHEMA_VERSION = 1`, `MAX_SECTIONS = 30`, `MAX_TOTAL_COMPONENTS = 200`, `MAX_NESTING_DEPTH = 6`, `MAX_DOCUMENT_BYTES = 512KB`, unique IDs, `DANGEROUS_TEXT_REGEX`, `DANGEROUS_CSS_VALUE_REGEX`).
  - Kiểm tra `BusinessType` + `enabledModules` cho từng component trong cây.
  - Kiểm tra `extractReferencedAssetIds` + `validateDocumentAssetOwnership` (từ chối mọi `assetId` giả hoặc thuộc Site khác).

---

## 5. Security

- Backend tự xác định `ProfileId` từ `req.user.id`, bỏ qua mọi `profileId` client gửi lên.
- Chống Prompt Injection bằng delimiter `<business_context>` / `<user_prompt>`, strip thẻ delimiter giả mạo trong input, và zero-trust validation trên output.
- Không lưu Draft, không Publish, không expose `GEMINI_API_KEY`.

---

## 6. Tests & Quality Checks

- `node backend/test-phase19-group3-ai-generation.mjs`: **3/3 PASS (bao phủ đủ 18/18 kịch bản)** — dùng Mock Provider & Mock DB, không gọi Gemini API thật.
- Regression suite:
  - `test-phase17-group3-publish.mjs`: **exit=0**
  - `test-phase18-group1-multi-business.mjs`: **exit=0**
  - `test-phase18-group4-reservations.mjs`: **exit=0**
  - `test-phase19-group2-ai-provider.mjs`: **exit=0**
  - `test-phase19-group3-ai-generation.mjs`: **exit=0**
- `node --check` trên toàn bộ 6 file backend mới/sửa: **PASS** (exit 0).
- `git diff --check`: **PASS** (exit 0).

---

## 7. Live Gemini Integration Status & Limitations

- **Live Gemini API**: Chưa xác minh với `GEMINI_API_KEY` thật (toàn bộ test dùng Mock Provider).
- **Limitations**: Chưa có Chat Editing (`operations[]`), chưa lưu AI session/proposal vào DB, và chưa có Frontend AI Assistant UI.

---

## 8. Công việc còn lại cho Group 19.4 & 19.5

- **Group 19.4**: Triển khai AI Chat Editing (`aiPatchApplier.js`), AI Session/Proposal management, Apply Proposal với optimistic locking `DraftVersion`.
- **Group 19.5**: Triển khai Frontend AI Assistant Panel, Preview generated website & changes, Apply/Discard vào Undo/Redo history.
