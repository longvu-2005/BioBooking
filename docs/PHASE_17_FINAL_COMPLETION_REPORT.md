# PHASE 17 – FINAL COMPLETION REPORT: SAVE, PUBLISH & VERSIONING

**Dự án:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phase:** 17 – Save, Publish & Versioning (Groups 1–8)
**Trạng thái:** COMPLETED (Implementation, Unit/Mock-DB Integration Tests, SSR/Component Tests, Syntax Checks, ESLint, Vite Build PASS; Live SQL Server Integration & Browser Runtime QA chưa thực thi trong sandbox)

---

## 1. Kiến trúc Phase 17

Phase 17 hoàn thiện vòng đời xuất bản và quản lý phiên bản cho Hybrid No-Code Website Builder trên nền kiến trúc `Routes → Controllers → Services → mssql ConnectionPool` (Backend) và `WebsiteBuilderPage` + `historyEngine` + `WebsiteRenderer` (Frontend):

- **Tách biệt Draft / Published / Version Snapshots:**
  - `DraftJson` & `DraftVersion` phục vụ chỉnh sửa và xem trước (`Owner` only).
  - `PublishedJson`, `PublishedVersion`, `IsPublished`, `PublishedAt` phục vụ hiển thị công khai (`Public` read APIs).
  - `WebsitePageVersions` lưu các snapshot bất biến mỗi lần `Publish` thành công.
- **Bảo mật & Ownership:**
  - Toàn bộ Owner APIs xác định `ProfileId` và `WebsiteSites.Id` từ `req.user.id` (JWT), không tin tưởng `profileId` từ client.
  - Cross-shop hoặc resource không tồn tại trả `404`.
  - Public APIs không bao giờ đọc hoặc trả về `DraftJson`, `DraftVersion`, hay thông tin Owner (`AccountId`, email).

---

## 2. Database Tables & Schema hiện tại

Sử dụng nguyên vẹn 4 bảng của Phase 12 (`database/scripts/phase-12-create-website-builder-tables.sql`), **không thay đổi schema trong Phase 17**:

- **`dbo.WebsiteSites`**: `Id` (PK), `ProfileId` (UQ, FK -> `dbo.Profiles`), `SiteName`, `GlobalThemeJson`, `Status` (`'draft' | 'published'`), `CreatedAt`, `UpdatedAt`.
- **`dbo.WebsitePages`**: `Id` (PK), `SiteId` (FK -> `dbo.WebsiteSites`), `PageType` (`'bio' | 'landing'`), `Name`, `Slug`, `SeoDescription`, `IsHome`, `DraftJson`, `PublishedJson`, `DraftVersion` (`DEFAULT 1`), `PublishedVersion` (`NULL`), `IsPublished` (`BIT DEFAULT 0`), `CreatedAt`, `UpdatedAt`, `PublishedAt`.
  - Ràng buộc bảo vệ: `UX_WebsitePages_Site_Bio`, `UX_WebsitePages_Site_Home`, `CK_WebsitePages_Home_Bio`, `CK_WebsitePages_PublishedStateConsistency` (`IsPublished = 0` yêu cầu `PublishedJson`, `PublishedVersion`, `PublishedAt` đều `NULL`; `IsPublished = 1` yêu cầu cả ba `NOT NULL` và `PublishedVersion >= 1`).
- **`dbo.WebsitePageVersions`**: `Id` (PK), `PageId` (FK -> `dbo.WebsitePages`), `VersionNumber`, `DocumentJson` (`ISJSON = 1`), `Note` (`NVARCHAR(300) NULL`), `CreatedAt`, `CreatedBy` (FK -> `dbo.Accounts`).
  - Ràng buộc duy nhất: `UQ_WebsitePageVersions_Page_Ver (PageId, VersionNumber)`.
- **`dbo.WebsiteAssets`**: `Id` (PK), `SiteId` (FK -> `dbo.WebsiteSites`), `FileName`, `MimeType`, `FileSize`, `StorageKey`, `PublicUrl`, `IsDeleted`, `CreatedAt`, `DeletedAt`.

---

## 3. Save Draft (Group 2 & Group 6)

- **Backend (`PUT /api/website/pages/:pageId/draft` – `savePageDraft`):**
  - Chạy trong `sql.Transaction` với `WITH (UPDLOCK, HOLDLOCK)` trên `dbo.WebsitePages`.
  - Kiểm tra `validateWebsiteDocument` và `validateDocumentAssetOwnership` trong transaction.
  - Optimistic locking: `DraftVersion = @ExpectedDraftVersion`; lệch trả HTTP `409 DRAFT_VERSION_CONFLICT`.
  - Không thay đổi `PublishedJson`, `PublishedVersion`, `IsPublished`, `PublishedAt`, không tạo `WebsitePageVersions`.
- **Frontend (`WebsiteBuilderPage.jsx`, `BuilderToolbar.jsx`, `saveStateUtils.js`):**
  - 5 trạng thái lưu: `saved`, `dirty`, `saving`, `error`, `conflict`, kèm `beforeunload` warning khi chưa lưu.
  - Lưu thành công cập nhật `page.draftVersion` và `savedSnapshotHash`, giữ nguyên `history` Undo/Redo.
  - Khi gặp lỗi mạng hoặc `409 DRAFT_VERSION_CONFLICT`, giữ nguyên `draftJson` hiện tại và Undo/Redo stack trên Canvas.

---

## 4. Publish (Group 3, Group 6 & Group 8 Concurrency Hardening)

- **Endpoint:** `POST /api/website/pages/:pageId/publish` (`publishPage`).
- **Behavior:**
  - Validate `expectedDraftVersion` (`409 DRAFT_VERSION_CONFLICT` nếu lệch) và `note` (`<= 300` ký tự).
  - Validate `DraftJson` hiện tại đã lưu (`validateWebsiteDocument`) và tài nguyên ảnh (`validateDocumentAssetOwnership`).
  - Tính `NextVersion = ISNULL(MAX(VersionNumber), 0) + 1`, chèn bản ghi mới vào `dbo.WebsitePageVersions` (bắt SQL error `2601`/`2627` trả `409`).
  - Cập nhật `PublishedJson`, `PublishedVersion`, `IsPublished = 1`, `PublishedAt`, đồng thời cập nhật `WebsiteSites.Status = 'published'`.
  - Không ghi đè `DraftJson` hay `DraftVersion`.
- **Concurrency Hardening (Group 8):**
  - Cả `publishPage` và `unpublishPage` đều khóa `dbo.WebsiteSites` (`WHERE Id = @SiteId WITH (UPDLOCK, HOLDLOCK)`) **trước** khi khóa `dbo.WebsitePages` (`WebsiteSites -> WebsitePages`).
  - Thứ tự khóa nhất quán giúp tuần tự hóa các thao tác Publish Page A đồng thời Unpublish Page B trong cùng một Site, ngăn race condition tính sai `WebsiteSites.Status` và tránh deadlock do đảo thứ tự khóa.

---

## 5. Unpublish (Group 7 & Group 8)

- **Endpoint:** `POST /api/website/pages/:pageId/unpublish` (`unpublishPage`).
- **Behavior:**
  - Khóa `dbo.WebsiteSites` -> `dbo.WebsitePages` với `WITH (UPDLOCK, HOLDLOCK)`.
  - Nếu trang chưa ở trạng thái xuất bản hoặc `expectedPublishedVersion` không khớp `PublishedVersion`, trả HTTP `409 PUBLISHED_VERSION_CONFLICT`.
  - Đặt `IsPublished = 0`, `PublishedJson = NULL`, `PublishedVersion = NULL`, `PublishedAt = NULL` (tuân thủ `CK_WebsitePages_PublishedStateConsistency`).
  - Giữ nguyên `DraftJson`, `DraftVersion`, và toàn bộ `WebsitePageVersions`.
  - Đếm số Page còn lại trong Site có `IsPublished = 1`: giữ `WebsiteSites.Status = 'published'` nếu còn ít nhất 1 Page đang publish, chỉ chuyển về `'draft'` khi `PublishedCount = 0`.
- **Frontend:** Nút **Hủy xuất bản** trên `BuilderToolbar.jsx` chỉ hiển thị khi `page?.isPublished === true`, mở `UnpublishConfirmModal.jsx`, không auto-retry khi `409`.

---

## 6. Version History (Group 4 & Group 6)

- **Endpoint:** `GET /api/website/pages/:pageId/versions?page=1&limit=20` (`listPageVersions`).
- **Behavior:**
  - Trả danh sách version theo `VersionNumber DESC`, phân trang chặt (`page >= 1`, `1 <= limit <= 50`).
  - Join `dbo.Accounts` để trả `createdByName`, không trả `DocumentJson` trong danh sách để tối ưu payload.
  - Chỉ đọc: không có endpoint `PUT`, `PATCH`, hoặc `DELETE` cho `WebsitePageVersions`.
- **Frontend:** `VersionHistoryModal.jsx` hiển thị danh sách phiên bản, nhãn mới nhất, phân trang, nút xem chi tiết và nút khôi phục.

---

## 7. Version Detail (Group 4 & Group 6)

- **Endpoint:** `GET /api/website/pages/:pageId/versions/:versionId` (`getPageVersionById`).
- **Behavior:**
  - Truy vấn 1 JOIN kiểm tra đồng thời `VersionId`, `PageId`, và `SiteId` (cross-page hoặc cross-owner trả `404`).
  - Trả `documentJson` đã parse cùng `assetsMap` (`mode: "owner"`).
- **Frontend:** `VersionDetailModal.jsx` render xem trước chỉ đọc (`WebsiteRenderer` `mode="preview"`) hỗ trợ chuyển đổi Desktop/Tablet/Mobile.

---

## 8. Restore Version (Group 5 & Group 6)

- **Endpoint:** `POST /api/website/pages/:pageId/versions/:versionId/restore` (`restorePageVersion`).
- **Behavior:**
  - Khóa `dbo.WebsitePages` (`WITH (UPDLOCK, HOLDLOCK)`), kiểm tra `expectedDraftVersion` (`409 DRAFT_VERSION_CONFLICT`).
  - Đọc snapshot từ `WebsitePageVersions` (`WHERE Id = @VersionId AND PageId = @PageId`).
  - Validate cấu trúc (`validateWebsiteDocument`) và kiểm tra toàn bộ Asset references (`validateDocumentAssetOwnership` — từ chối Asset đã soft-delete hoặc cross-site bằng `400 INVALID_ASSET_REFERENCE`).
  - Ghi snapshot vào `DraftJson`, tăng `DraftVersion + 1`.
  - **Không tự động Publish**, giữ nguyên `PublishedJson`/`PublishedVersion`/`IsPublished`/`PublishedAt` và giữ nguyên `WebsitePageVersions`.
- **Frontend:** `RestoreConfirmModal.jsx` + `executeRestoreAction` đồng bộ lại Canvas, `page.draftVersion`, và reset sạch trạng thái dirty sau khi khôi phục.

---

## 9. Public Website APIs (Group 7)

- **`GET /api/public/:slug/website` (`getPublicWebsiteOverviewBySlug`):**
  - Chỉ trả thông tin công khai `profile`, `site`, và danh sách `pages` có `IsPublished = 1` (sắp xếp `IsHome DESC, CreatedAt ASC`).
  - Không trả `DraftJson`, `DraftVersion`, hay dữ liệu Owner nội bộ.
- **`GET /api/public/:slug/pages/:pageSlug` (`getPublicPublishedPageBySlug`):**
  - Chỉ trả Page thuộc Site của `slug` có `IsPublished = 1 AND PublishedJson IS NOT NULL`.
  - Trả `profile`, `services`, `availabilities`, `page` (`documentJson` từ `PublishedJson`), và `assetsMap` (`mode: "public"`).
  - Trang chưa publish, sai shop, hoặc không tồn tại đều trả `404`.

---

## 10. Public Renderer (Group 7)

- **`PublicWebsitePage.jsx` (`/public/:slug/:pageSlug`):**
  - Render bằng `WebsiteRenderer` với `mode="public"` và `useViewportDevice()`.
  - Tách biệt rõ trạng thái `loading`, `404` (trang không tồn tại/chưa publish), và lỗi kết nối (`statusError && statusError !== 404`, có nút **Thử lại**).
- **`PublicBioPage.jsx` (`/public/:slug`):**
  - Tải `/api/public/:slug/website`; nếu tìm thấy trang `bio` hoặc `isHome` đã publish thì render bằng `WebsiteRenderer` (`mode="public"`).
  - **Fallback behavior:** Nếu shop chưa publish Bio/Home page nào (hoặc vừa unpublish Bio Page), giữ nguyên giao diện Bio truyền thống từ `GET /api/public/:slug`, không lộ `DraftJson`, và không ảnh hưởng các Landing Page đã publish tại `/public/:slug/:pageSlug`.

---

## 11. Asset Integration (Group 5, 6, 7)

- **Owner (`mode: "owner"`):** Preview/Builder/Version Detail dùng `/api/website/assets/:assetId/file` (signed token).
- **Public (`mode: "public"`):** `buildAssetsMapForSite(..., { mode: "public", documents: [publishedDoc] })` chỉ xuất URL `/api/public/assets/:assetId` cho các Asset `IsDeleted = 0` thực sự nằm trong `PublishedJson` (kể cả `Image`, `Gallery`, hoặc lồng trong `Columns`/`Grid`).
- `GET /api/public/assets/:assetId` (`getPublicAssetFile`) chặn Asset chỉ nằm trong Draft, Asset đã soft-delete (`IsDeleted = 1`), và không lộ `StorageKey` hay đường dẫn filesystem.

---

## 12. Booking Integration (Group 7)

- `ComponentRenderer.jsx` khi `type === "Booking"` và `mode === "public"` render `PublicBookingWidget.jsx`, kết nối trực tiếp Phase 11 Booking Engine:
  - `GET /api/public/:slug/slots` (`getPublicSlots`) với guard chống race condition khi đổi dịch vụ/ngày.
  - `POST /api/public/:slug/bookings` (`createPublicBooking`), giữ nguyên toàn bộ validation và xử lý `409` của Phase 11 (không tạo API Booking trùng).
  - Trong `builder` và `preview` vẫn hiển thị preview tĩnh, không gọi API đặt lịch.

---

## 13. Danh sách API Endpoints Phase 17

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `PUT` | `/api/website/pages/:pageId/draft` | Owner JWT | Lưu Draft với optimistic locking (`expectedDraftVersion`) |
| `POST` | `/api/website/pages/:pageId/publish` | Owner JWT | Publish Draft thành Version mới (atomic transaction) |
| `POST` | `/api/website/pages/:pageId/unpublish` | Owner JWT | Hủy xuất bản Page, giữ Draft & Versions |
| `GET` | `/api/website/pages/:pageId/versions` | Owner JWT | Danh sách Version History có phân trang |
| `GET` | `/api/website/pages/:pageId/versions/:versionId` | Owner JWT | Chi tiết snapshot Version (read-only) |
| `POST` | `/api/website/pages/:pageId/versions/:versionId/restore` | Owner JWT | Khôi phục Version về Draft |
| `GET` | `/api/public/:slug/website` | Public | Tổng quan Website & danh sách Pages đã publish |
| `GET` | `/api/public/:slug/pages/:pageSlug` | Public | Chi tiết Page đã publish + `assetsMap` (`public`) |
| `GET` | `/api/public/assets/:assetId` | Public | Phục vụ file ảnh chỉ khi thuộc `PublishedJson` & active |

---

## 14. Kết quả Test từng Group của Phase 17

- **Group 1 (Architecture):** `docs/PHASE_17_SAVE_PUBLISH_VERSIONING_PLAN.md` — APPROVED.
- **Group 2 (`test-phase17-group2-draft-save.mjs`):** PASS (`exit=0`, Mock DB + HTTP server).
- **Group 3 (`backend/test-phase17-group3-publish.mjs`):** `5/5` test groups PASS (`exit=0`, Mock DB + HTTP server).
- **Group 4 (`backend/test-phase17-group4-version-history.mjs`):** `4/4` test groups PASS (`exit=0`, Mock DB + HTTP server).
- **Group 5 (`backend/test-phase17-group5-restore-version.mjs`):** `5/5` test groups PASS (`exit=0`, Mock DB + HTTP server).
- **Group 6 (`frontend/src/features/website/builder/__tests__/phase17-group6-builder-versioning.test.mjs`):** `5/5` test groups PASS (`exit=0`, SSR/component & action tests).
- **Group 7 Backend (`backend/test-phase17-group7-public-website.mjs`):** `3/3` test groups PASS (`exit=0`, Mock DB + HTTP server, bao gồm test concurrency Publish Page A + Unpublish Page B và thứ tự khóa `WebsiteSites -> WebsitePages`).
- **Group 7 Frontend (`frontend/src/features/website/__tests__/phase17-group7-public-website.test.mjs`):** `3/3` test groups PASS (`exit=0`).

---

## 15. Full Regression Results (Phase 11–17)

- **Phase 11–15 (`15` files):** `15/15` PASS (`exit=0`):
  - `test-phase11-booking-unit.js`, `test-phase12-group2.js`, `test-phase13-group1-dnd.mjs`..`4-a11y.mjs`, `test-phase14-group1-design.mjs`..`6-audit.mjs`, `test-phase15-group1-visibility.mjs`..`3-ux.mjs`.
- **Phase 16 (`7` files):** `6/7` PASS (`exit=0`), `1` BLOCKED BY ENVIRONMENT:
  - PASS (`exit=0`): `test-phase16-group1-templates.mjs`, `test-phase16-group3-ui.mjs`, `test-phase16-group4-storage.js`, `test-phase16-group5-assets.mjs`, `test-phase16-group6-assets-ui.mjs`, `test-phase16-group7-validation.mjs`.
  - BLOCKED BY ENVIRONMENT (`exit=1`): `test-phase16-group2-apis.mjs` — test này kết nối trực tiếp SQL Server thật (`localhost:1433`) qua `getPool()` (không có Mock DB); trong sandbox bị `ConnectionError: Failed to connect to localhost:1433 - Could not connect (sequence)` (`ETIMEDOUT`). Phần unit (`listTemplates`) bên trong vẫn chạy qua trước khi gặp bước DB.
- **Phase 17 (`7` files):** `7/7` PASS (`exit=0`):
  - `test-phase17-group2-draft-save.mjs`, `test-phase17-group3-publish.mjs`, `test-phase17-group4-version-history.mjs`, `test-phase17-group5-restore-version.mjs`, `phase17-group6-builder-versioning.test.mjs`, `test-phase17-group7-public-website.mjs`, `phase17-group7-public-website.test.mjs`.
- **Quality Checks:**
  - Backend `node --check` (7 files chính của Group 7/8): PASS (`exit=0`).
  - Frontend ESLint (`npm --prefix frontend run lint` / `oxlint`): **0 warnings, 0 errors**.
  - Frontend Production Build (`npm --prefix frontend run build` / `vite build`): PASS (`191 modules`, `exit=0`).
  - `git diff --check`: PASS (`exit=0`).

---

## 16. SQL Server Integration Status

- **Chưa chạy trong sandbox:** Toàn bộ kiểm thử Backend Phase 17 (Groups 2–7) sử dụng Mock SQL DB + Express HTTP server thật. Thứ tự khóa `WebsiteSites -> WebsitePages` đã được xác minh qua query log trong Mock DB, **chưa được kiểm chứng concurrency/deadlock trực tiếp trên SQL Server 2022 Express thật**.
- `test-phase16-group2-apis.mjs` (SQL Server thật) bị `BLOCKED BY ENVIRONMENT` trong sandbox (`localhost:1433` `ETIMEDOUT`).

---

## 17. Browser Runtime QA Status

- **Chưa chạy trong Group 8:** Các luồng UI cần kiểm tra thủ công trên trình duyệt thật (Chrome QA):
  1. Builder: Save Draft (`saved`/`dirty`/`409`), `beforeunload`, Publish + note, Unpublish modal + `409`, Version History pagination, Version Detail read-only preview, Restore Version về Draft.
  2. Public Website: `/public/:slug` (Published Bio vs fallback Bio cũ), `/public/:slug/:pageSlug` (Landing Page Published vs `404` khi chưa publish/sau unpublish), ảnh `Image`/`Gallery`, và đặt lịch thật qua `PublicBookingWidget` (Phase 11).

---

## 18. Technical Debt

1. Chưa có test concurrency thực thi song song trên SQL Server 2022 Express thật cho `publishPage` + `unpublishPage` và `restorePageVersion`.
2. `Vite` build cảnh báo bundle JS chính (`~633 kB`) > `500 kB`, có thể tối ưu bằng code-splitting ở phase tối ưu hiệu năng.
3. Chưa có tự động cleanup physical asset files đã soft-delete (để tránh phá vỡ Version History cũ — theo thiết kế hiện tại).

---

## 19. Những phần còn Pending

- Chạy live SQL Server integration suite (`test-phase16-group2-apis.mjs` và smoke test Phase 17 trên `BioBookingDB`).
- Thực hiện Browser Runtime QA tổng thể Phase 13–17 theo checklist ở Mục 17.
- Phase tiếp theo trong roadmap (Phase 18+ / tối ưu) chưa được bắt đầu.
