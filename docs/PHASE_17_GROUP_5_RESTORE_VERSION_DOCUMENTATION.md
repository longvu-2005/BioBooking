# Phase 17 – Group 5: Restore Version API

## 1. API & Request / Response
- **Endpoint:** `POST /api/website/pages/:pageId/versions/:versionId/restore`
- **Authentication & Authorization:** Bắt buộc JWT hợp lệ (`authenticate`) và `role === "owner"`; `SiteId` suy ra từ `req.user.id -> Profiles.Id -> WebsiteSites.Id`. Bỏ qua mọi `draftJson`, `documentJson`, `SiteId`, `ProfileId`, `OwnerId` do Client gửi lên.
- **Request Body:** `{ expectedDraftVersion: number (>= 1) }`
- **Response (`200`):**
  ```json
  {
    "success": true,
    "message": "Khôi phục phiên bản vào bản nháp thành công.",
    "data": {
      "pageId": "...",
      "restoredFromVersionId": "...",
      "restoredFromVersionNumber": 1,
      "draftVersion": 4,
      "isPublished": true,
      "publishedVersion": 2,
      "publishedAt": "2026-12-01T12:00:00.000Z"
    }
  }
  ```

---

## 2. Transaction Flow & Optimistic Locking
`restorePageVersion()` trong `backend/src/services/websiteService.js` thực thi trong một `sql.Transaction`:
1. Khóa dòng `dbo.WebsitePages` bằng `WITH (UPDLOCK, HOLDLOCK)` tại `WHERE Id = @Id AND SiteId = @SiteId`.
2. Kiểm tra `DraftVersion === expectedDraftVersion` (`409 DRAFT_VERSION_CONFLICT` nếu lệch).
3. Đọc snapshot từ `dbo.WebsitePageVersions WHERE Id = @VersionId AND PageId = @PageId` (`404` nếu không tồn tại hoặc thuộc Page khác).
4. Parse và kiểm tra `DocumentJson` qua `validateWebsiteDocument(snapshotObj, pageRow.PageType)`.
5. Kiểm tra toàn bộ Asset trong transaction qua `validateDocumentAssetOwnership(tx, site.Id, snapshotObj)`.
6. Cập nhật **chỉ** `DraftJson`, `DraftVersion = DraftVersion + 1`, `UpdatedAt = SYSUTCDATETIME()` với `WHERE Id = @Id AND SiteId = @SiteId AND DraftVersion = @ExpectedDraftVersion`.
7. `COMMIT` (hoặc `ROLLBACK` toàn bộ nếu lỗi).

---

## 3. Asset Lifecycle & Published Snapshot Isolation
- **Asset đã Soft Delete (`IsDeleted = 1`), thuộc Site khác hoặc không tồn tại:** Từ chối bằng HTTP `400` (`code: "INVALID_ASSET_REFERENCE"`), không tự động bật lại Asset, không sửa `IsDeleted` hoặc `StorageKey`, không ghi Draft.
- **Published Isolation:** Giữ nguyên tuyệt đối `PublishedJson`, `PublishedVersion`, `IsPublished`, `PublishedAt`, `WebsiteSites.Status`, `WebsitePageVersions`, các Page khác và dữ liệu Booking. Không tự động Publish.

---

## 4. Test Results, SQL Server thật vs Mock & Technical Debt
- `backend/test-phase17-group5-restore-version.mjs`: **5/5 nhóm test PASS** (bao quát đủ 32 kịch bản: Auth/Ownership `401`/`404`, Restore active snapshot, ignores client `draftJson`, lặp lại Restore, `400`/`409` optimistic locking, Concurrent Restore & Concurrent Restore vs Save Draft, Soft-deleted/Cross-site/Missing/Nested Image/Gallery `400 INVALID_ASSET_REFERENCE`, Published isolation, rollback khi lỗi DB).
- **Mock DB vs SQL Server thật:** Test chạy trên mock SQL pool; concurrency và khóa `UPDLOCK/HOLDLOCK` thực tế trên SQL Server 2022 Express chưa chạy trong sandbox do không kết nối `localhost:1433`.
- **Technical Debt:** Frontend Publish/Version History/Restore UI (Group 6), Unpublish API và Public Website Renderer integration (Group 7) chưa triển khai.
