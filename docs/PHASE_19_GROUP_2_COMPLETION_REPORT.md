# PHASE 19 – GROUP 19.2: AI PROVIDER ABSTRACTION & GEMINI INTEGRATION — COMPLETION REPORT

## 1. Kiến trúc Provider đã triển khai

Lớp AI Provider được tách biệt hoàn toàn khỏi business logic Website Builder thông qua `backend/src/ai/`:
- `AIProvider.js`: Interface chuẩn với `name`, `generateText(request)`, `generateJson(request)`.
- `GeminiProvider.js`: Implementation sử dụng official `@google/genai` SDK (`^1.x` / `3.12.0` cài đặt thực tế tương thích Node.js `>=22.0.0`, chạy trên Node `v24.15.0`), hỗ trợ `clientFactory` injection để test hoàn toàn offline.
- `aiProviderFactory.js`: Khởi tạo Provider theo `AI_PROVIDER` hoặc `customProviders` (dễ dàng thêm OpenAI/Claude hoặc Mock Provider về sau).
- `aiConfig.js`: Quản lý cấu hình tập trung từ `process.env`, có `getSafeAiConfigSummary()` không bao giờ trả `apiKey`.
- `aiErrors.js`: Chuẩn hóa mã lỗi nội bộ (`AI_ERROR_CODES`) và `sanitizeErrorMessage` lọc bỏ `AIza...` / `Bearer ...` / secret.

---

## 2. Danh sách file thêm / sửa

### Created
- `backend/src/ai/aiErrors.js`
- `backend/src/ai/aiConfig.js`
- `backend/src/ai/AIProvider.js`
- `backend/src/ai/GeminiProvider.js`
- `backend/src/ai/aiProviderFactory.js`
- `backend/src/ai/index.js`
- `backend/src/middlewares/aiRateLimitMiddleware.js`
- `backend/test-phase19-group2-ai-provider.mjs`
- `docs/PHASE_19_GROUP_2_COMPLETION_REPORT.md`

### Modified
- `backend/package.json` & `backend/package-lock.json` — Cài đặt `@google/genai` (`^3.12.0`).
- `backend/src/middlewares/errorHandler.js` — Bổ sung `AI_*` error codes vào `SAFE_APP_CODES` và cho phép HTTP `504` cho lỗi operational (`isOperational === true`).
- `backend/.env.example` — Bổ sung biến cấu hình môi trường AI (không chứa key thật).

---

## 3. Gemini API Integration & Cấu hình môi trường

- Package: `@google/genai` (`3.12.0`), hỗ trợ `systemInstruction`, `contents` (text hoặc multi-turn messages), `maxOutputTokens`, `abortSignal`, và `responseMimeType: "application/json"` (+ `responseSchema`).
- Biến môi trường trong `backend/.env` (xem `backend/.env.example`):
  - `AI_PROVIDER=gemini`
  - `GEMINI_API_KEY=<server_only_secret>`
  - `GEMINI_MODEL=gemini-2.5-flash`
  - `AI_REQUEST_TIMEOUT_MS=25000` (1000–120000)
  - `AI_MAX_INPUT_CHARS=16000`
  - `AI_MAX_OUTPUT_TOKENS=8192`
  - `AI_MAX_RETRIES=1` (0–2)
  - `AI_RATE_LIMIT_WINDOW_MS=60000`
  - `AI_RATE_LIMIT_MAX_REQUESTS=10`

---

## 4. Error Handling & Rate Limit

- **Error mapping chuẩn hóa**:
  - Thiếu API Key → `AI_PROVIDER_NOT_CONFIGURED` (`503`)
  - API Key sai (`401`/`403`) → `AI_INVALID_API_KEY` (`503`, ẩn key)
  - Quota / Rate limit từ Gemini (`429`) → `AI_QUOTA_EXCEEDED` / `AI_RATE_LIMITED` (`429`, không retry)
  - Timeout → `AI_TIMEOUT` (`504`, retry có giới hạn)
  - Network error (`ENOTFOUND`/`ECONNREFUSED`/`ECONNRESET`/`fetch failed`) → `AI_NETWORK_ERROR` (`503`, retry có giới hạn)
  - Provider `5xx` → `AI_PROVIDER_UNAVAILABLE` (`503`, retry có giới hạn)
  - Safety block (`SAFETY`/`RECITATION`/`PROHIBITED_CONTENT`/...) → `AI_SAFETY_BLOCKED` (`422`)
  - Empty response → `AI_INVALID_RESPONSE` (`422`)
  - JSON parse failure → `AI_JSON_PARSE_ERROR` (`422`)
  - Input vượt `AI_MAX_INPUT_CHARS` → `AI_INPUT_TOO_LARGE` (`400`)
- **AI Rate Limit Middleware (`backend/src/middlewares/aiRateLimitMiddleware.js`)**:
  - Tách biệt hoàn toàn khỏi rate limit của booking/reservation; key theo `req.user?.id || req.ip`, trả `429 AI_RATE_LIMITED` kèm header `Retry-After`.

---

## 5. Kết quả kiểm thử

- `node backend/test-phase19-group2-ai-provider.mjs`: **12/12 PASS** (exit 0) — toàn bộ chạy bằng mock `clientFactory` / `MockProvider`, không dùng API Key thật và không gọi Internet.
- Regression `errorHandler`: `test-phase18-group4-reservations.mjs` (**5/5 PASS**) & `test-phase18-group5-1-backend.mjs` (**3/3 PASS**).
- `node --check` trên toàn bộ 8 file backend mới/sửa: **PASS** (exit 0).
- `git diff --check`: **PASS** (exit 0).

---

## 6. Những giới hạn còn tồn tại

- **Chưa xác minh Live Gemini API Integration**: Chưa chạy kiểm thử thực tế với `GEMINI_API_KEY` thật do không có API Key thật và môi trường test offline.
- **In-memory AI Rate Limiter**: `aiRateLimitMiddleware.js` dùng `Map` trong memory process nên chỉ áp dụng độc lập trên từng backend instance nếu scale nhiều instance (chưa dùng Redis).

---

## 7. Những việc cần làm trong Group 19.3

- Xây dựng `aiPromptBuilder.js`, `aiPatchApplier.js`, và `aiOutputValidator.js` (tích hợp `validateWebsiteDocument`, `assertDocumentBusinessTypeAllowed`, kiểm tra `enabledModules` từ `ProfileModules`, và `validateDocumentAssetOwnership`).
