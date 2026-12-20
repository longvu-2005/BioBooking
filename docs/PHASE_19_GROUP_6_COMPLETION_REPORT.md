# PHASE 19 – GROUP 19.6: APPLY AI PROPOSAL TO DRAFT SAFELY — COMPLETION REPORT

## 1. Các file đã tạo và chỉnh sửa

### Created
- `frontend/src/features/website/ai/aiProposalApplyEngine.js` — `validateProposalForCurrentPage`, `executeApplyProposalToCurrentPage`, `executeCreateNewPageFromProposal`.
- `frontend/src/features/website/__tests__/phase19-group6-ai-apply.test.mjs` — Bộ test Group 19.6 bao phủ 18 kịch bản Apply, Optimistic Locking, Save Draft, Undo/Redo, Retry, New Landing Page.
- `docs/PHASE_19_GROUP_6_COMPLETION_REPORT.md` — Báo cáo hoàn thành Group 19.6.

### Modified
- `frontend/src/features/website/ai/AiProposalPreview.jsx` — Kích hoạt nút `Áp dụng vào Draft`, nút `Tạo Landing Page mới từ Proposal`, cảnh báo stale version / pageType mismatch, hiển thị lỗi Apply + nút `Tải lại Draft mới nhất` khi 409.
- `frontend/src/features/website/ai/AiAssistantPanel.jsx` — Quản lý `isApplying`, `applyError`, đánh dấu `proposal.applied = true` sau khi thành công, giữ nguyên panel & lịch sử chat.
- `frontend/src/features/website/ai/AiAssistant.css` — Style cho trạng thái `.is-applied` và form tạo trang mới.
- `frontend/src/features/website/builder/WebsiteBuilderPage.jsx` — Kết nối `handleApplyAiProposal` (gọi `savePageDraft` + `pushHistoryState`) và `handleCreatePageFromAiProposal` (gọi `createPage` + điều hướng sang trang mới).
- `frontend/src/features/website/__tests__/phase19-group5-ai-ui.test.mjs` — Cập nhật test 4 phù hợp nhãn nút `Áp dụng vào Draft` đã kích hoạt ở Group 19.6.

---

## 2. Luồng Apply Generation Proposal

- **Landing Page**: Owner có thể bấm `Tạo Landing Page mới từ Proposal`, nhập tên trang + slug và xác nhận → gọi `createPage` (`POST /api/website/pages` kèm `draftJson: proposal.document`), tạo trang mới với `DraftVersion = 1`, `IsPublished = false` và điều hướng sang `/dashboard/website/builder/:newPageId`. Không ghi đè trang đang mở.
- **Trang hiện tại (ví dụ Bio Page cùng `pageType`)**: Owner có thể chủ động bấm `Áp dụng vào Draft` → đi qua `executeApplyProposalToCurrentPage` với `expectedDraftVersion`.

---

## 3. Luồng Apply Chat Proposal

1. Owner xem Preview + operations + warnings, sau đó bấm `Áp dụng vào Draft`.
2. `validateProposalForCurrentPage` kiểm tra `proposal.applied`, `schemaVersion === 1`, `pageType`, và `baseDraftVersion === page.draftVersion`.
3. `executeApplyProposalToCurrentPage` gọi `savePageDraft(page.id, { expectedDraftVersion: page.draftVersion, draftJson })` (Backend chạy đầy đủ `validateWebsiteDocument`, `BusinessType`, `enabledModules`, `AssetOwnership`, và `DraftVersion` lock).
4. Chỉ khi Save Draft thành công mới gọi `pushHistoryState(history, nextDoc)` (tạo 1 transition duy nhất), cập nhật `page.draftVersion`, `savedSnapshotJson`, và đánh dấu `proposal.applied = true`.

---

## 4. Tích hợp Optimistic Locking, Save Draft & Undo/Redo

- **Optimistic Locking**: Kiểm tra cả ở Frontend (`baseDraftVersion !== page.draftVersion`) lẫn Backend (`expectedDraftVersion` trong `PUT /api/website/pages/:pageId/draft`). Khi gặp `409 DRAFT_VERSION_CONFLICT`, không force overwrite, giữ nguyên Proposal và hiển thị nút `Tải lại Draft mới nhất`.
- **Save Draft**: Tái sử dụng trực tiếp `savePageDraft` hiện có; không tự Publish.
- **Undo/Redo**: Apply thành công tạo đúng 1 entry trong `history.past`; `Undo` khôi phục document trước khi Apply, `Redo` khôi phục document sau khi Apply. Khi Save Draft thất bại, `history` không bị mutate.

---

## 5. Xử lý lỗi và Retry

- Nếu Save Draft lỗi (400/403/409/422/503): giữ nguyên `history`, giữ nguyên Proposal để Owner có thể bấm `Áp dụng vào Draft` thử lại (trừ 409 yêu cầu tải lại Draft), không tự retry vô hạn.
- Double-click bị chặn bởi `isApplying || isSaving`; Proposal đã `applied = true` không cho Apply lại lần thứ hai.

---

## 6. Kết quả kiểm thử & Chất lượng

- `node frontend/src/features/website/__tests__/phase19-group6-ai-apply.test.mjs`: **5/5 PASS** (bao phủ 18 kịch bản) — Mock API & Vite SSR.
- `node frontend/src/features/website/__tests__/phase19-group5-ai-ui.test.mjs`: **5/5 PASS** (exit 0).
- `npm --prefix frontend run lint`: **0 warnings, 0 errors** (129 files).
- `npm --prefix frontend run build`: **PASS** (222 modules, built in 681ms).
- Backend: không thay đổi file backend nào trong Group 19.6.
- `git diff --check`: **PASS** (exit 0).

---

## 7. Giới hạn & Phần chưa xác minh

- Chưa chạy Browser Runtime QA tương tác DOM thực tế trên Chrome cho luồng Apply Proposal.
- Chưa chạy kiểm thử end-to-end với Gemini API thật (`GEMINI_API_KEY`) và SQL Server thật.
