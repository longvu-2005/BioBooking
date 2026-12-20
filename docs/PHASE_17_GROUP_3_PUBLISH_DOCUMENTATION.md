# Phase 17 – Group 3: Publish API & Published Snapshot

## 1. API & Response
- **Endpoint:** `POST /api/website/pages/:pageId/publish`
- **Authentication & Authorization:** Bắt buộc JWT hợp lệ (`authenticate`) và `role === "owner"`; `SiteId` suy ra từ `req.user.id -> Profiles.Id -> WebsiteSites.Id`. Page không tồn tại hoặc thuộc Owner khác trả `404`.
- **Request Body:** `{ expectedDraftVersion: number (>= 1), note?: string (<= 300 chars) }`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "message": "Xuất bản trang website thành công.",
    "data": {
      "pageId": "...",
      "isPublished": true,
      "publishedVersion": 1,
      "publishedAt": "2026-12-20T...",
      "draftVersion": 1,
      "siteStatus": "published",
      "versionId": "...",
      "note": "Initial publish"
    }
  }
  ```

---

## 2. Transaction & Concurrency Flow
`publishPage()` trong `backend/src/services/websiteService.js` thực thi trọn vẹn trong một `sql.Transaction`:
1. Khóa dòng `dbo.WebsitePages` bằng `WITH (UPDLOCK, HOLDLOCK)` tại `WHERE Id = @Id AND SiteId = @SiteId`.
2. So sánh `DraftVersion === expectedDraftVersion` (`409 DRAFT_VERSION_CONFLICT` nếu lệch).
3. Parse và validate `DraftJson` bằng `validateWebsiteDocument(draftObj, pageRow.PageType)`.
4. Validate toàn bộ Asset trong transaction qua `validateDocumentAssetOwnership(tx, site.Id, draftObj)`.
5. Tính `NextVersion` dưới khóa: `SELECT ISNULL(MAX(VersionNumber), 0) + 1 FROM dbo.WebsitePageVersions WITH (UPDLOCK, HOLDLOCK) WHERE PageId = @PageId`.
6. `INSERT INTO dbo.WebsitePageVersions (PageId, VersionNumber, DocumentJson, Note, CreatedBy)` — có `UQ_WebsitePageVersions_Page_Ver` (`2601`/`2627`) làm lớp bảo vệ cuối cùng.
7. `UPDATE dbo.WebsitePages SET PublishedJson = @PublishedJson, PublishedVersion = @PublishedVersion, IsPublished = 1, PublishedAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME() ...`.
8. `UPDATE dbo.WebsiteSites SET Status = 'published', UpdatedAt = SYSUTCDATETIME() WHERE Id = @SiteId`.
9. `COMMIT` transaction; bất kỳ lỗi nào ở các bước trên đều `ROLLBACK` toàn bộ, không tạo snapshot mồ côi và không sửa `DraftJson`/`DraftVersion`.

---

## 3. Error Codes
- `400`: `pageId` sai UUID, `expectedDraftVersion` không hợp lệ, `note` không phải string hoặc > 300 ký tự, `DraftJson` sai schema (`validateWebsiteDocument`), hoặc `INVALID_ASSET_REFERENCE`.
- `401`: Chưa xác thực.
- `403`: Không phải Owner.
- `404`: Không tìm thấy Site hoặc Page thuộc Site.
- `409` (`DRAFT_VERSION_CONFLICT`): `expectedDraftVersion` không khớp hoặc xung đột unique version.
- `500`: Lỗi DB / transaction (đã rollback an toàn).

---

## 4. Test Results, Mock DB vs SQL Server & Technical Debt
- `backend/test-phase17-group3-publish.mjs`: **5/5 nhóm test PASS** (bao quát đủ 26 kịch bản: Auth/Ownership, Version/Snapshot, Validation, Rollback khi Insert Version / Update Page lỗi, Concurrent Publish với mock mutex + rollback snapshot).
- **Mock DB vs SQL Server thật:** Test chạy trên mock SQL pool mô phỏng `UPDLOCK/HOLDLOCK` và `UQ_WebsitePageVersions_Page_Ver`; concurrency thực tế trên SQL Server 2022 Express chưa chạy trong sandbox do không kết nối `localhost:1433`.
- **Technical Debt:** Unpublish API, Version History API, Restore Version API, Publish UI trên Frontend và Public Website integration chưa triển khai (thuộc Groups 4–7).
