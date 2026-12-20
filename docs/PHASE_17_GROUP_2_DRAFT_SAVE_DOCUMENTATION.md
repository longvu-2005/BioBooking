# Phase 17 – Group 2: Draft Save & Optimistic Locking

## 1. API Save Draft (`PUT /api/website/pages/:pageId/draft`)
- **Xác thực & Phân quyền:** Yêu cầu JWT hợp lệ (`authenticate`) và `role === "owner"`; `SiteId` suy ra từ `req.user.id -> Profiles.Id -> WebsiteSites.Id` (bỏ qua hoàn toàn `siteId` từ client). Page thuộc Owner khác trả `404`.
- **Request:** `{ expectedDraftVersion: number (>= 1), draftJson: object }`
- **Response (`200`):** `{ success: true, message: "Lưu bản nháp thành công.", data: { page } }` (trong đó `draftVersion` tăng đúng 1).
- **Error Responses:**
  - `400`: UUID không hợp lệ, `expectedDraftVersion` không hợp lệ, Document sai schema/Registry (`validateWebsiteDocument`), hoặc Asset không hợp lệ (`INVALID_ASSET_REFERENCE`).
  - `401` / `403` / `404`: Chưa đăng nhập / Không phải Owner / Không tìm thấy Page thuộc Site.
  - `409` (`code: "DRAFT_VERSION_CONFLICT"`): `expectedDraftVersion` không khớp với `DraftVersion` hiện tại.
  - `413`: Payload vượt `512KB` (`validateWebsiteDocument` / Express JSON limit `600kb`).
  - `500`: Lỗi DB không làm lộ SQL/internal path; transaction rollback giữ nguyên `DraftJson` & `DraftVersion`.

---

## 2. Optimistic Locking & Transaction
- `savePageDraft` trong `backend/src/services/websiteService.js` thực thi trong `pool.transaction()`:
  1. Đọc Page với `WITH (UPDLOCK, HOLDLOCK)`.
  2. Kiểm tra `DraftVersion === expectedDraftVersion` (trả `409 DRAFT_VERSION_CONFLICT` ngay nếu lệch).
  3. Validate cấu trúc Document (`validateWebsiteDocument`) và Asset ownership (`validateDocumentAssetOwnership` trên cùng transaction).
  4. `UPDATE dbo.WebsitePages SET DraftJson = @DraftJson, DraftVersion = DraftVersion + 1 ... WHERE Id = @Id AND SiteId = @SiteId AND DraftVersion = @ExpectedDraftVersion`.
- Tuyệt đối không thay đổi `PublishedJson`, `PublishedVersion`, `IsPublished`, `PublishedAt` và không ghi `WebsitePageVersions`.

---

## 3. Frontend Save State & Undo/Redo Integration
- **`saveStateUtils.js`** (`deriveSaveState`, `serializeDocumentForSaveCheck`) và **`WebsiteBuilderPage.jsx`**:
  - Quản lý 5 trạng thái: `saved`, `dirty`, `saving`, `error`, `conflict` hiển thị ngay trên `BuilderToolbar.jsx` (`.wb-save-pill`).
  - `isDirty` so sánh `JSON.stringify(draftJson)` với `savedSnapshotJson` (chỉ cập nhật khi Load Page hoặc Save thành công).
  - Undo quay về đúng bản đã lưu tự động đưa trạng thái về `saved`; Redo hoặc sửa mới chuyển lại `dirty`.
  - Save thành công giữ nguyên `history` Undo/Redo và cập nhật `page.draftVersion` từ API response.
  - Lỗi mạng (`error`) hoặc xung đột (`conflict` `409`) giữ nguyên `draftJson` cục bộ, không tự ghi đè server, không tự tăng version, không tự retry, cho phép Owner thử lại hoặc tải lại trang.
  - Bổ sung `beforeunload` cảnh báo khi rời trang lúc `isDirty === true`.

---

## 4. Test Results & Technical Debt
- `test-phase17-group2-draft-save.mjs`: **4/4 nhóm test PASS** (mock SQL pool + Express HTTP + Vite SSR).
- Test concurrency thực tế trên SQL Server 2022 Express (`UPDLOCK, HOLDLOCK`) chưa chạy trong sandbox do không kết nối `localhost:1433`.
- Technical debt: chưa xây dựng UI merge conflict 3-way (cố ý hoãn, hiện chỉ yêu cầu Owner tải lại khi gặp `409`).
