# Phase 17 – Architecture & Implementation Plan: Save, Publish & Versioning

## 1. Hiện trạng Codebase

### 1.1. Database Schema thực tế (`database/scripts/phase-12-create-website-builder-tables.sql`)
- **`dbo.WebsiteSites`**: `Id` (PK), `ProfileId` (UQ, FK -> `dbo.Profiles`), `SiteName`, `GlobalThemeJson`, `Status` (`'draft' | 'published'`), `CreatedAt`, `UpdatedAt`.
- **`dbo.WebsitePages`**: `Id` (PK), `SiteId` (FK -> `dbo.WebsiteSites`), `PageType` (`'bio' | 'landing'`), `Name`, `Slug`, `SeoDescription`, `IsHome`, `DraftJson`, `PublishedJson`, `DraftVersion` (`DEFAULT 1`), `PublishedVersion` (`NULL`), `IsPublished` (`BIT DEFAULT 0`), `CreatedAt`, `UpdatedAt`, `PublishedAt`.
  - **Ràng buộc quan trọng:**
    - `UX_WebsitePages_Site_Bio`: `UNIQUE (SiteId) WHERE PageType = 'bio'`
    - `UX_WebsitePages_Site_Home`: `UNIQUE (SiteId) WHERE IsHome = 1`
    - `CK_WebsitePages_Home_Bio`: `IsHome = 0 OR PageType = 'bio'`
    - `CK_WebsitePages_PublishedStateConsistency`: `(IsPublished = 0 AND PublishedJson IS NULL AND PublishedVersion IS NULL AND PublishedAt IS NULL) OR (IsPublished = 1 AND PublishedJson IS NOT NULL AND PublishedVersion IS NOT NULL AND PublishedVersion >= 1 AND PublishedAt IS NOT NULL)`
- **`dbo.WebsitePageVersions`**: `Id` (PK), `PageId` (FK -> `dbo.WebsitePages`), `VersionNumber`, `DocumentJson` (`ISJSON = 1`), `Note` (`NVARCHAR(300) NULL`), `CreatedAt`, `CreatedBy` (FK -> `dbo.Accounts`).
  - **Ràng buộc duy nhất:** `UQ_WebsitePageVersions_Page_Ver` (`PageId, VersionNumber`).
- **`dbo.WebsiteAssets`**: `Id` (PK), `SiteId` (FK -> `dbo.WebsiteSites`), `FileName`, `MimeType`, `FileSize`, `StorageKey`, `PublicUrl`, `IsDeleted`, `CreatedAt`, `DeletedAt`.

### 1.2. Backend hiện trạng
- **Đã có:** `getMySite`, `createMySite`, `listMyPages`, `createPage`, `createPageFromTemplate`, `getPageById`, `savePageDraft` (optimistic locking `DraftVersion = @ExpectedDraftVersion`), `getPagePreview` (kèm `assetsMap`), `listTemplates`, `getTemplateById`, `getTemplatePreview`, toàn bộ Asset APIs (`uploadAsset`, `listAssets`, `getAssetById`, `getOwnerAssetFile`, `getPublicAssetFile`, `deleteAsset`), `validateWebsiteDocument`, `validateDocumentAssetOwnership`, `assetReferenceScanner`.
- **Chưa có:** `publishPage`, `unpublishPage`, `listPageVersions`, `getPageVersionById`, `restorePageVersion`, và endpoint public website (`GET /api/public/:slug/website`, `GET /api/public/:slug/pages/:pageSlug`).

### 1.3. Frontend hiện trạng
- `WebsiteBuilderPage.jsx`: Đã có `handleSaveDraft` (gửi `expectedDraftVersion` và xử lý `409`/`413`), `history` Undo/Redo (`historyEngine.js`), `liveData.assetsMap`, `Preview` toggle. Chưa có theo dõi trạng thái `isDirty` (unsaved changes), cảnh báo rời trang khi chưa lưu, modal Publish/History/Restore, và nút `Publish (Sắp có)` trong `BuilderToolbar.jsx` đang bị `disabled`.
- `PublicBioPage.jsx`: Chạy độc lập qua `GET /api/public/:slug`, chưa đọc `PublishedJson`.

---

## 2. Save Draft Workflow

1. Owner gọi `PUT /api/website/pages/:pageId/draft` với `{ expectedDraftVersion, draftJson }`.
2. Backend xác thực JWT + `role === "owner"` + `SiteId` suy ra từ `req.user.id` -> `Profiles.Id` -> `WebsiteSites.Id`.
3. Kiểm tra `DraftJson` qua `validateWebsiteDocument(draftJson, page.PageType)` và `validateDocumentAssetOwnership(pool, site.Id, draftJson)`.
4. `UPDATE dbo.WebsitePages SET DraftJson = @DraftJson, DraftVersion = DraftVersion + 1, UpdatedAt = SYSUTCDATETIME() WHERE Id = @Id AND SiteId = @SiteId AND DraftVersion = @ExpectedDraftVersion`.
5. Nếu 0 dòng cập nhật → HTTP `409` (`DRAFT_VERSION_CONFLICT`).
6. **Bất biến:** Không chạm `PublishedJson`, `PublishedVersion`, `IsPublished`, `PublishedAt`, và **không** tạo bản ghi `WebsitePageVersions`.
7. **Frontend UX (Group 6):**
   - Theo dõi `savedSnapshotHash` / `savedDraftVersion` để tính `isDirty` chính xác (kể cả khi Undo quay lại đúng trạng thái đã lưu).
   - Lưu thành công: cập nhật `page.draftVersion`, cập nhật `savedSnapshotHash`, giữ nguyên `history` để Owner vẫn Undo/Redo được sau khi Save.
   - `409` conflict / Lỗi mạng: giữ nguyên `draftJson` hiện tại trên Canvas, hiển thị banner cảnh báo + nút Retry / Tải lại.

---

## 3. Publish & Unpublish Workflow (Atomic Transaction)

### 3.1. Publish (`POST /api/website/pages/:pageId/publish`)
Request body: `{ expectedDraftVersion, note? }`.
Thực hiện trong một `sql.Transaction` (`READ COMMITTED`, timeout 10s):
1. Xác thực Owner & Site ownership (`Profiles` -> `WebsiteSites`).
2. Đọc Page với `WITH (UPDLOCK, HOLDLOCK)` tại `WHERE Id = @PageId AND SiteId = @SiteId`. Nếu không có → `404`.
3. Kiểm tra `page.DraftVersion === expectedDraftVersion`. Nếu lệch → `409` (`DRAFT_VERSION_CONFLICT`), rollback.
4. Parse & validate `page.DraftJson` bằng `validateWebsiteDocument(draftObj, page.PageType)`.
5. Validate toàn bộ Asset trong transaction qua `validateDocumentAssetOwnership(tx, site.Id, draftObj)`.
6. Tính `nextVersion` an toàn dưới khóa hiện hành:
   `SELECT ISNULL(MAX(VersionNumber), 0) + 1 AS NextVersion FROM dbo.WebsitePageVersions WITH (UPDLOCK, HOLDLOCK) WHERE PageId = @PageId`.
7. `INSERT INTO dbo.WebsitePageVersions (PageId, VersionNumber, DocumentJson, Note, CreatedBy) VALUES (@PageId, @NextVersion, @DraftJson, @Note, @AccountId)`. (`UQ_WebsitePageVersions_Page_Ver` bảo vệ ở tầng DB).
8. `UPDATE dbo.WebsitePages SET PublishedJson = DraftJson, PublishedVersion = @NextVersion, IsPublished = 1, PublishedAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME() WHERE Id = @PageId AND SiteId = @SiteId`.
9. `UPDATE dbo.WebsiteSites SET Status = 'published', UpdatedAt = SYSUTCDATETIME() WHERE Id = @SiteId AND Status <> 'published'`.
10. `COMMIT`. Nếu bất kỳ bước nào lỗi → `ROLLBACK`, không tạo snapshot một phần.

**Quy tắc:** Publish không làm thay đổi `DraftJson` hay `DraftVersion`. Mỗi lần Publish thành công tạo 1 version tăng dần. Hai request Publish đồng thời sẽ bị tuần tự hóa bởi `UPDLOCK, HOLDLOCK` trên dòng `WebsitePages`.

### 3.2. Unpublish (`POST /api/website/pages/:pageId/unpublish`)
Do `CK_WebsitePages_PublishedStateConsistency` bắt buộc khi `IsPublished = 0` thì `PublishedJson`, `PublishedVersion`, `PublishedAt` phải `NULL`:
- Trong transaction: đặt `IsPublished = 0, PublishedJson = NULL, PublishedVersion = NULL, PublishedAt = NULL, UpdatedAt = SYSUTCDATETIME()`.
- Giữ nguyên toàn bộ `WebsitePageVersions` lịch sử và `DraftJson`.
- Cập nhật `WebsiteSites.Status = 'draft'` nếu Site không còn Page nào `IsPublished = 1`.

---

## 4. Version History Workflow

- `GET /api/website/pages/:pageId/versions?page=1&limit=20`:
  - Xác thực Owner & Page ownership (`404` nếu thuộc Site khác).
  - Trả danh sách chỉ đọc từ `dbo.WebsitePageVersions` (`Id`, `PageId`, `VersionNumber`, `Note`, `CreatedAt`, `CreatedBy` — không trả `DocumentJson` nặng trong list, sắp xếp `VersionNumber DESC`, có phân trang).
- `GET /api/website/pages/:pageId/versions/:versionId`:
  - Xác thực Owner & `PageId` & `VersionId` (`404` nếu version thuộc Page/Site khác).
  - Trả chi tiết `DocumentJson` bất biến + `assetsMap` (`mode: "owner"`) để Owner xem trước chỉ đọc.
- Không có API sửa hoặc xóa từng dòng `WebsitePageVersions`.

---

## 5. Restore Version Workflow

- `POST /api/website/pages/:pageId/versions/:versionId/restore` với `{ expectedDraftVersion }`:
  1. Trong `sql.Transaction`: khóa `WebsitePages` (`WITH (UPDLOCK, HOLDLOCK)`), kiểm tra `DraftVersion === expectedDraftVersion` (`409` nếu lệch).
  2. Đọc `WebsitePageVersions` (`WHERE Id = @VersionId AND PageId = @PageId`; `404` nếu không khớp).
  3. Validate `versionRow.DocumentJson` bằng `validateWebsiteDocument` và `validateDocumentAssetOwnership(tx, site.Id, snapshotObj)`.
     - Nếu Asset trong version cũ đã bị Soft Delete (`IsDeleted = 1`) → từ chối `400 INVALID_ASSET_REFERENCE` (hoặc yêu cầu người dùng cập nhật Asset; không ghi Draft lỗi).
  4. `UPDATE dbo.WebsitePages SET DraftJson = @SnapshotJson, DraftVersion = DraftVersion + 1, UpdatedAt = SYSUTCDATETIME() WHERE Id = @PageId AND SiteId = @SiteId`.
  5. **Bất biến:** Không sửa `PublishedJson`, `PublishedVersion`, `IsPublished`, `PublishedAt`; không tự động Publish; giữ nguyên toàn bộ `WebsitePageVersions`.

---

## 6. Public Website & Asset Integration

- Giữ nguyên hoàn toàn `GET /api/public/:slug` và `/public/:slug` cho `PublicBioPage.jsx` và Phase 11 Booking Engine.
- Chuẩn hóa contract đọc Public Website (Group 7):
  - `GET /api/public/:slug/website`: Trả `{ profile, services, availabilities, publishedPage, assetsMap }` cho Bio/Home page (`IsHome = 1` hoặc `PageType = 'bio'`) với điều kiện `Account.IsActive = 1` và `IsPublished = 1` và `PublishedJson IS NOT NULL`. Nếu chưa publish → `publishedPage: null` (không bao giờ trả `DraftJson`).
  - `GET /api/public/:slug/pages/:pageSlug`: Trả Landing Page đã publish (`IsPublished = 1 AND PublishedJson IS NOT NULL`); chưa publish hoặc không tồn tại → `404`.
- `assetsMap` cho Public dùng `buildAssetsMapForSite(pool, site.Id, { mode: "public", documents: [publishedJson] })` và trỏ tới `/api/public/assets/:assetId`.

---

## 7. Implementation Roadmap (Phase 17 Groups 1–8)

- **Group 1 – Architecture & Save/Publish Workflow (Current):** Hoàn thành tài liệu kiến trúc và kế hoạch triển khai.
- **Group 2 – Draft Save & Optimistic Locking:** Rà soát và chuẩn hóa error code `DRAFT_VERSION_CONFLICT` (`409`), `savePageDraft` validation & concurrency tests (mock + SQL).
- **Group 3 – Publish & Unpublish API + Published Snapshot:** Triển khai `publishPage`, `unpublishPage` trong `websiteService.js` / `websiteController.js` / `websiteRoutes.js` với transaction `UPDLOCK/HOLDLOCK` và `CK_WebsitePages_PublishedStateConsistency`.
- **Group 4 – Version History & Version Detail:** Triển khai `listPageVersions`, `getPageVersionById` (phân trang, chỉ đọc, `assetsMap` cho preview version).
- **Group 5 – Restore Version:** Triển khai `restorePageVersion` với kiểm tra `expectedDraftVersion`, `validateWebsiteDocument`, `validateDocumentAssetOwnership`, và concurrency test Restore vs Save/Publish.
- **Group 6 – Builder Save/Publish/History UI Integration:** Bổ sung `isDirty` + cảnh báo unsaved changes, kích hoạt nút Publish & Unpublish trong `BuilderToolbar.jsx`, modal Version History & Preview/Restore trong `WebsiteBuilderPage.jsx`, cập nhật `websiteService.js` frontend.
- **Group 7 – Public Website & Asset Integration:** Triển khai `GET /api/public/:slug/website` và `GET /api/public/:slug/pages/:pageSlug` với `assetsMap` public và bảo toàn tuyệt đối `/api/public/:slug` & Booking Engine.
- **Group 8 – Regression & Documentation:** Tổng kiểm thử toàn bộ Phase 11–17, cập nhật tài liệu tổng kết và roadmap.

---

## 8. Risks & Unresolved Decisions
1. **Restore với Asset đã Soft Delete:** Nếu một version cũ tham chiếu Asset đã bị Soft Delete (`pending_cleanup` / `retained_for_history`), `validateDocumentAssetOwnership` sẽ từ chối Restore (`400`). Quyết định ở Group 5 là giữ nguyên chặt chẽ (chặn Restore) hay cho phép Restore với fallback placeholder trên Canvas để Owner thay ảnh mới.
2. **Database live integration:** Cần chạy SQL integration tests trên SQL Server 2022 Express thật ngoài sandbox để xác minh locking `UPDLOCK, HOLDLOCK` và `CK_WebsitePages_PublishedStateConsistency`.
