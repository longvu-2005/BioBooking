# PHASE 19 – GROUP 19.7: AI ASSISTANT INTEGRATION HARDENING & REGRESSION — COMPLETION REPORT

## 1. Tổng quan kết quả

Group 19.7 hoàn tất kiểm tra tích hợp chéo giữa Backend AI APIs, Frontend AI Service, AI Assistant Panel, Proposal Preview, Apply Engine, Save Draft API, Undo/Redo History, và Website Page lifecycle, đồng thời chạy regression toàn bộ Phase 17 + Phase 19.

---

## 2. Các lỗi tích hợp phát hiện được & 3. Các lỗi đã sửa

1. **Cross-page state leak & in-flight race condition khi chuyển Page**:
   - *Phát hiện*: `AiAssistantPanel` chưa reset khi `page.id` đổi, và `activeProposal` chưa gắn `targetPageId`. Nếu Owner chuyển trang khi request đang chạy hoặc đã có proposal từ Page A, state có thể hiển thị trên Page B.
   - *Đã sửa*: Gắn `key={page?.id || "no-page"}` cho `<AiAssistantPanel />` trong `WebsiteBuilderPage.jsx` (unmount panel cũ lập tức và abort request qua `useEffect` cleanup), kiểm tra `controller.signal.aborted` trước mọi `setState`, gắn `targetPageId` vào `activeProposal`, và từ chối Apply nếu `proposal.targetPageId !== page.id` trong `aiProposalApplyEngine.js`.
2. **Stale form state giữa các Proposal liên tiếp**:
   - *Phát hiện*: `AiProposalPreview` giữ `newPageName` / `newPageSlug` từ proposal trước nếu không remount khi `proposalId` đổi.
   - *Đã sửa*: Gắn `key={activeProposal.proposalId || "active-proposal"}` cho `<AiProposalPreview />`.
3. **Chống double-submit khi tạo trang mới**:
   - *Đã sửa*: Bổ sung guard `activeProposal.applied` trong `handleCreateNewPage` của `AiAssistantPanel.jsx`.

---

## 4. File tạo mới / chỉnh sửa

### Created
- `frontend/src/features/website/__tests__/phase19-group7-ai-integration.test.mjs` — 26 kịch bản integration regression.
- `docs/PHASE_19_GROUP_7_COMPLETION_REPORT.md` — Báo cáo hoàn thành Group 19.7.

### Modified
- `frontend/src/features/website/ai/aiProposalApplyEngine.js` — Kiểm tra `proposal.targetPageId` khớp `page.id` khi Apply vào trang hiện tại.
- `frontend/src/features/website/ai/AiAssistantPanel.jsx` — Guard `controller.signal.aborted`, gắn `targetPageId`, chặn `activeProposal.applied` trong `handleCreateNewPage`, `key` cho `<AiProposalPreview />`.
- `frontend/src/features/website/builder/WebsiteBuilderPage.jsx` — Gắn `key={page?.id || "no-page"}` cho `<AiAssistantPanel />`.

---

## 5. Generation Flow & 6. Chat Editing Flow sau khi hoàn thiện

- **Generation**: `AiGenerationForm` → `POST /api/website/ai/generate` → Validate (`validateWebsiteDocument`, `BusinessType`, `enabledModules`, `AssetOwnership`) → `AiProposalPreview` (`WebsiteRenderer`) → Owner xác nhận → `createPage` (`POST /api/website/pages` kèm `draftJson`, `IsPublished = false`) hoặc `Áp dụng vào Draft` (cùng `pageType`). Bio Page trùng bị Backend chặn `409` rõ ràng.
- **Chat Editing**: Chat Input → `POST /api/website/ai/chat` (giữ `conversationId`, kiểm tra `expectedDraftVersion`, Backend lấy Draft mới nhất từ DB) → `aiPatchApplier` (atomic, immutable) + Validate → Preview → `Áp dụng vào Draft` → `savePageDraft` + `pushHistoryState`.

---

## 7. Apply / Save / Undo / Redo & 8. Page Switching / Race Conditions

- `executeApplyProposalToCurrentPage` gọi `savePageDraft` trước; chỉ khi thành công mới gọi `pushHistoryState` (tạo đúng 1 Undo/Redo entry), cập nhật `page.draftVersion` và `savedSnapshotJson`.
- Undo nhiều lần, Redo nhiều lần, và Apply tiếp sau Undo hoạt động đồng bộ, không mutate document gốc, không mất `responsive` hoặc `assetId` hợp lệ.
- Khi chuyển Page, `AiAssistantPanel` unmount & abort request đang chạy; `validateProposalForCurrentPage` chặn Apply nhầm Proposal của Page A sang Page B.

---

## 9. BusinessType Compatibility & 10. Security / Ownership

- `getAllowedComponentsForBusiness` + `aiOutputValidator` chặn `MenuCatalog`/`TableReservation` trên `spa_salon` và `Services`/`Booking` trên `restaurant`/`cafe`.
- Backend tự xác định `ProfileId` từ `req.user.id`, không tin `profileId`/`pageId` từ client, kiểm tra `AssetOwnership`, không expose `GEMINI_API_KEY`, không tự Publish.

---

## 11. Kết quả từng test suite

Toàn bộ **12/12** test suites chạy sau lần chỉnh sửa cuối đều PASS (**exit=0**):
- `test-phase17-group3-publish.mjs`: **exit=0**
- `test-phase17-group4-version-history.mjs`: **exit=0**
- `test-phase17-group5-restore-version.mjs`: **exit=0**
- `test-phase17-group7-public-website.mjs`: **exit=0**
- `test-phase19-group2-ai-provider.mjs`: **exit=0**
- `test-phase19-group3-ai-generation.mjs`: **exit=0**
- `test-phase19-group4-ai-chat-editing.mjs`: **exit=0**
- `phase17-group6-builder-versioning.test.mjs`: **exit=0**
- `phase17-group7-public-website.test.mjs`: **exit=0**
- `phase19-group5-ai-ui.test.mjs`: **exit=0**
- `phase19-group6-ai-apply.test.mjs`: **exit=0**
- `phase19-group7-ai-integration.test.mjs`: **exit=0** (3/3 test groups, 26/26 kịch bản)

---

## 12. Lint / Build / Diff

- `npm --prefix frontend run lint`: **0 warnings, 0 errors** (130 files).
- `npm --prefix frontend run build`: **PASS** (222 modules, built in 678ms).
- `git diff --check`: **PASS** (exit 0).

---

## 13. Các test BLOCKED, 14. Giới hạn còn lại & 15. Nội dung chưa xác minh

- **BLOCKED (nếu chạy với SQL Server thật)**: `test-phase16-group2-apis.mjs` (không có kết nối SQL Server `localhost:1433` trong sandbox).
- **Giới hạn**: Conversation store (`aiConversationStore.js`) là in-memory (mất khi restart server); rate limiter AI là in-memory theo từng backend instance.
- **Chưa xác minh**: Live Gemini API với `GEMINI_API_KEY` thật và Browser Runtime QA tương tác DOM thực tế trên Chrome.
