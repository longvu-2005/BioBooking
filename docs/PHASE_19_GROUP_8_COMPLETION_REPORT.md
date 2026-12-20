# PHASE 19 – GROUP 19.8: LIVE GEMINI & BROWSER RUNTIME QA — REPORT

## 1. Environment Information
- **Node.js**: `v24.15.0`
- **Backend SDK**: `@google/genai` (`3.12.0` đã cài trong `backend/package.json`)
- **Backend `.env`**: Tồn tại (`backend/.env`), cấu hình `DB_SERVER=localhost`, `DB_INSTANCE=SQLEXPRESS`, `DB_PORT=1433`, `DB_DATABASE=BioBookingDB`.
- **Frontend `.env`**: Tồn tại (`frontend/.env`, `frontend/.env.example`).

---

## 2. Backend/Frontend Startup, Database & Gemini Config Status (Cập nhật mới nhất)
- **Gemini API Key Detection**: **PASS** — `hasApiKey: true` trong `backend/.env` (`git ls-files backend/.env` rỗng, không bị Git track, không in giá trị hay độ dài key).
- **Effective Model**: `gemini-3.5-flash-lite` (đã xác nhận qua `getSafeAiConfigSummary()` từ `backend/.env`).
- **Live Gemini API Test (`generateText` & `generateJson`)**: **FAIL** — Đã gọi trực tiếp Google Gemini API qua `@google/genai` với `gemini-3.5-flash-lite`; Gemini API trả về `ApiError` (HTTP `400`, `API key not valid`), và `GeminiProvider` chuẩn hóa an toàn thành `statusCode: 503`, `appCode: "AI_INVALID_API_KEY"`, `message: "Cấu hình khóa dịch vụ AI không hợp lệ."` (không lộ API key).
- **Database Connection (`BioBookingDB`)**:
  - Ngoài sandbox (`BypassSandbox: true`): **PASS** (`SQL_CONNECTED: { DbName: 'BioBookingDB' }`, `WebsiteSites=1`, `WebsitePages=1`, `WebsitePageVersions=0`, `WebsiteAssets=0`).
  - Trong sandbox: `SQL_BLOCKED: ESOCKET`.
- **Chrome Remote Debugging (`127.0.0.1:9222`)**: **BLOCKED** — `chrome-devtools-qa` (`list_pages`) trả về `connect ECONNREFUSED 127.0.0.1:9222`.
- **Backend / Frontend Live Server Startup & Task 5 E2E**: **BLOCKED** — Do Live Gemini API trả `AI_INVALID_API_KEY` và Chrome QA chưa chạy ở port `9222`.

---

## 3. Kết quả QA theo từng hạng mục

| Hạng mục | Trạng thái | Ghi chú |
|---|---|---|
| 6. Live Gemini Generation QA (Spa, Restaurant, Café) | **BLOCKED** | Thiếu `GEMINI_API_KEY` & SQL Server |
| 7. Live Gemini Chat Editing QA | **BLOCKED** | Thiếu `GEMINI_API_KEY` & SQL Server |
| 8. Apply / Save / Undo / Redo SQL Persistence QA | **BLOCKED** | SQL Server `ESOCKET` trong sandbox |
| 9. Generation Create Page SQL Persistence QA | **BLOCKED** | SQL Server `ESOCKET` trong sandbox |
| 10. Chrome Browser Runtime QA | **BLOCKED** | `ECONNREFUSED 127.0.0.1:9222` |
| 11. Network / Console Findings (Chrome DevTools) | **NOT RUN** | Phụ thuộc Chrome QA |

---

## 4. Bugs phát hiện / đã sửa / chưa sửa
- **Bugs phát hiện mới trong Group 19.8**: Không có bug code mới phát hiện (chỉ phát hiện thiếu điều kiện môi trường để chạy Live QA).
- **Bugs đã sửa / chưa sửa**: Không phát sinh sửa code trong Group 19.8.

---

## 5. Test Suites, Lint, Build & Diff Check (Baseline xác minh trong phiên)

| Kiểm tra | Trạng thái | Kết quả |
|---|---|---|
| `backend/test-phase19-group2-ai-provider.mjs` (Mock Provider) | **PASS** | 12/12 PASS (exit 0) |
| `backend/test-phase19-group3-ai-generation.mjs` (Mock Provider/DB) | **PASS** | 3/3 PASS (18 kịch bản, exit 0) |
| `backend/test-phase19-group4-ai-chat-editing.mjs` (Mock Provider/DB) | **PASS** | 3/3 PASS (24 kịch bản, exit 0) |
| `frontend/src/features/website/__tests__/phase19-group5-ai-ui.test.mjs` (SSR/Mock) | **PASS** | 5/5 PASS (exit 0) |
| `frontend/src/features/website/__tests__/phase19-group6-ai-apply.test.mjs` (SSR/Mock) | **PASS** | 5/5 PASS (exit 0) |
| `frontend/src/features/website/__tests__/phase19-group7-ai-integration.test.mjs` (SSR/Mock) | **PASS** | 3/3 PASS (26 kịch bản, exit 0) |
| `npm --prefix frontend run lint` (`oxlint`, 130 files) | **PASS** | 0 warnings, 0 errors |
| `npm --prefix frontend run build` (`vite build`, 222 modules) | **PASS** | Built in 633ms |
| `git diff --check` | **PASS** | Exit 0 |

---

## 6. Các hạng mục PASS vs BLOCKED & Đánh giá mức độ sẵn sàng

- **PASS**: Toàn bộ 6 automated test suites Phase 19 (Mock/SSR), `oxlint` (0 warnings/0 errors), `vite build`, `git diff --check`.
- **BLOCKED**:
  1. Live Gemini API (`GEMINI_API_KEY` chưa cấu hình trong `backend/.env`).
  2. Live SQL Server persistence (`SQL_BLOCKED: ESOCKET` tới `BioBookingDB`).
  3. Chrome Browser Runtime QA (`ECONNREFUSED 127.0.0.1:9222`).
- **Đánh giá mức độ sẵn sàng**: Kiến trúc, logic, validation, optimistic locking, Undo/Redo và UI của AI Website Assistant đã sẵn sàng ở mức unit/integration test (Mock/SSR). **Chưa đủ điều kiện kết luận sẵn sàng Production** cho đến khi cấu hình `GEMINI_API_KEY` thật, mở kết nối SQL Server `BioBookingDB`, khởi chạy Chrome Remote Debugging (`9222`) và hoàn tất Live Runtime QA.

---

## 7. Hướng dẫn để chạy Live QA ở bước tiếp theo

1. Thêm `GEMINI_API_KEY=<your_real_key>` vào `backend/.env` (không commit `.env`).
2. Đảm bảo SQL Server (`SQLEXPRESS`, port `1433`, DB `BioBookingDB`) đang chạy và cho phép kết nối từ Backend.
3. Chạy Backend (`npm --prefix backend run dev`) và Frontend (`npm --prefix frontend run dev`).
4. Mở Chrome QA với `--remote-debugging-port=9222`, đăng nhập Owner test và thực hiện lại checklist mục 5–10.
