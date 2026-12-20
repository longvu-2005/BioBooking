# Phase 17 – Group 6: Builder Save / Publish / Version History UI

## 1. UI Components & Helpers đã triển khai
- **`frontend/src/services/websiteService.js`:** `publishPage`, `listPageVersions`, `getPageVersionById`, `restorePageVersion`, `formatVersioningApiError`.
- **`frontend/src/features/website/engine/versioningActions.js`:** `derivePublishedStatus`, `executeSaveDraftAction`, `executePublishAction`, `executeRestoreVersionAction`.
- **`BuilderToolbar.jsx`:**
  - Hiển thị 5 trạng thái Save (`Đã lưu`, `Chưa lưu`, `Đang lưu...`, `Lỗi lưu`, `Xung đột (409)`).
  - Phân biệt rõ trạng thái Publish (`Chưa xuất bản`, `Published vX`, `Published vX · Có thay đổi chưa xuất bản`).
  - Nút `Draft Preview` (phân biệt bản xem trước Draft với website công khai), nút `Lịch sử`, nút `Lưu bản nháp` (disabled khi không có thay đổi hoặc đang lưu), nút `Publish`.
- **`PublishConfirmModal.jsx`:** Hiển thị tên Page, phiên bản Draft sắp xuất bản, cảnh báo hiển thị công khai, ô nhập `note` tuỳ chọn (tối đa 300 ký tự), khóa gửi trùng khi đang Publish. Chặn Publish nếu Draft còn `isDirty`.
- **`VersionHistoryModal.jsx`:** Danh sách lịch sử phân trang (`VersionNumber DESC`, không tải `DocumentJson`), loading skeleton, empty state, error + retry, xem chi tiết và khôi phục.
- **`VersionDetailModal.jsx`:** Xem snapshot chỉ đọc qua `WebsiteRenderer` (`mode="preview"`) kèm `assetsMap` và fallback khi thiếu Asset, không ảnh hưởng Builder document.
- **`RestoreConfirmModal.jsx`:** Xác nhận khôi phục `Version X` vào Draft (cảnh báo giữ nguyên Published website), xử lý `400 INVALID_ASSET_REFERENCE` và `409 DRAFT_VERSION_CONFLICT` (không tự retry), sau khi khôi phục đồng bộ `DraftJson`, `DraftVersion`, `savedSnapshotJson` và reset `history`.

---

## 2. Test Results & Browser QA
- `frontend/src/features/website/builder/__tests__/phase17-group6-builder-versioning.test.mjs`: **5/5 nhóm test PASS** (32 kịch bản Save Draft, Publish, Version History, Version Detail, Restore, Error/Conflict handling, Toolbar/Modals SSR).
- **Browser Runtime QA:** Chưa chạy trực tiếp trên trình duyệt Chrome trong Group 6 (đã kiểm thử bằng Vite SSR, action state machine tests, `oxlint` và `vite build`).
- **Technical Debt:** Unpublish API/UI và Public Website integration thuộc Group 7.
