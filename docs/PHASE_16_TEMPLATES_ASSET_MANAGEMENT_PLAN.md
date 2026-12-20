# Phase 16 – Discovery & Implementation Plan: Templates & Asset Management

**Trạng thái:** DISCOVERY & PLANNING ONLY (Chưa triển khai code, chưa tạo hoặc chạy migration)  
**Tiền đề đã hoàn thành:** Phase 12 (Builder Foundation), Phase 13 (Drag & Drop Engine), Phase 14 (Design System & Inspector), Phase 15 (Responsive Builder).  
**Schema Version:** Giữ nguyên `schemaVersion = 1` cho `WebsitePages.DraftJson`, `PublishedJson`, `WebsitePageVersions.DocumentJson`, và `Template DocumentJson`.

---

## 1. Current Architecture Audit

### Backend (`backend/src/`)
- **Routes (`routes/websiteRoutes.js`):** Đang có 7 endpoint bảo vệ bởi `authenticate` (JWT + `SessionVersion`):
  - `GET /api/website/sites/me`, `POST /api/website/sites`
  - `GET /api/website/pages`, `POST /api/website/pages`
  - `GET /api/website/pages/:pageId`, `PUT /api/website/pages/:pageId/draft`, `GET /api/website/pages/:pageId/preview`
- **Service (`services/websiteService.js`):** Xác thực `role === "owner"` và suy ra `ProfileId` từ `req.user.id` (`getOwnerProfile`). Không nhận `SiteId` hay `ProfileId` từ client để quyết định quyền.
- **Document Validator (`website/documentValidator.js`) & Component Registry (`website/componentRegistry.js`):**
  - Đã hỗ trợ `assetId` (`uuid`, nullable) cho `Image` và `assetIds` (`uuidArray`, max `24`) cho `Gallery`.
  - Giới hạn payload `512 KB`, max `30` sections, `200` components, nesting depth `6`.
  - Cấm `storageKey` trong `props` (`Image.props.storageKey is forbidden; reference assets by assetId only`).
- **Storage & Upload:** Chưa có `StorageAdapter`, chưa có `multer` trong `backend/package.json`, chưa có route `/api/website/templates` hoặc `/api/website/assets`.
- **Database (`database/scripts/phase-12-create-website-builder-tables.sql`):** Đã có 4 bảng `WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets`. Chưa có bảng `WebsiteTemplates`.

### Frontend (`frontend/src/`)
- **Pages & Builder:**
  - `WebsitePagesPage.jsx`: Cho phép khởi tạo Site và tạo Page (`bio` hoặc `landing`) từ `createDefaultDocument` mặc định ở backend; chưa có màn hình chọn Template khi tạo trang.
  - `BuilderLeftSidebar.jsx`: Tab `Templates` hiện mới là 2 card tĩnh (`Blank Page` và `Coming Soon`).
  - `ComponentRenderer.jsx`: `Image` và `Gallery` hiện mới hiển thị placeholder (`Asset ID: ...` / `Ảnh #...`), chưa resolve `assetId` thành URL ảnh (`<img src=... />`) qua `assetsMap`.
  - `WebsitePagesPage.jsx` / `WebsiteBuilderPage.jsx`: Chưa có Media Library / Asset Picker UI.

---

## 2. Existing Features vs Missing Features

| Hạng mục | Trạng thái hiện tại | Còn thiếu cho Phase 16 |
| --- | --- | --- |
| Schema `WebsiteAssets` | **Đã có** (PK, FK `SiteId`, `UQ_WebsiteAssets_StorageKey`, `CK_WebsiteAssets_StorageKey_Safe`, `CK_WebsiteAssets_SoftDeleteConsistency`, `IX_WebsiteAssets_SiteId_Active`) | Không cần sửa bảng cho tính năng cơ bản |
| `Image.props.assetId` & `Gallery.props.assetIds` validation | **Đã có** trong `componentRegistry.js` & `documentValidator.js` | Chưa kiểm tra ownership `AssetId` thuộc `SiteId` khi lưu Draft/Apply Template; Renderer chưa map `assetsMap` sang `<img>` |
| `StorageAdapter` (Local / Cloud abstraction) | **Chưa có** | Cần thiết kế interface + `LocalStorageAdapter` (dev) + cấu hình static/signed serving |
| Upload / List / Delete Asset APIs | **Chưa có** | Cần `POST /assets`, `GET /assets`, `GET /assets/:id`, `DELETE /assets/:id` + magic-bytes check + reference scan |
| Asset Library UI & Asset Picker | **Chưa có** | Cần modal/drawer Asset Library + tích hợp nút chọn ảnh trên `Image` & `Gallery` (tab `Content`) |
| Template Catalog / Preview / Apply | **Chưa có** (chỉ có 2 card placeholder ở `BuilderLeftSidebar.jsx`) | Cần `WebsiteTemplates` schema/store, API catalog/preview/apply, clone & regenerate toàn bộ Node IDs |
| Blank Page | **Đã có một phần** (`POST /api/website/pages` tạo `createDefaultDocument`) | Cần tích hợp mượt vào luồng chọn Template vs Blank Page |

---

## 3. Template System Architecture

- **Phân tách vai trò:**
  - **System Templates:** Tài nguyên dùng chung của hệ thống (do Admin quản lý hoặc seed chuẩn hóa), không thuộc riêng một `SiteId` nào.
  - **Owner Pages:** Thuộc sở hữu riêng của từng `WebsiteSites` (`SiteId`).
- **Quy tắc bất biến khi Apply Template:**
  1. Đọc `Template.DocumentJson` (đã qua `validateWebsiteDocument`).
  2. Deep-clone thành Document JSON mới độc lập (không dùng chung object reference).
  3. **Regenerate toàn bộ `section.id` và `component.id`** (kể cả cây lồng nhau `Columns`/`Grid`), đảm bảo duy nhất trong Page mới.
  4. Cập nhật `pageMeta.pageType` khớp với Page đích (`bio` hoặc `landing`) và `pageMeta.title` theo tên trang của Owner.
  5. Validate lại toàn bộ Document qua `validateWebsiteDocument(doc, page.pageType)` trước khi lưu vào `WebsitePages.DraftJson` (tăng `DraftVersion + 1`, **không** đụng `PublishedJson`, **không** tự động publish).
  6. Template gốc không chứa `assetId` riêng của một Owner khác (sử dụng placeholder hoặc asset công khai của hệ thống nếu có).

---

## 4. Template Data Model

Đề xuất bảng `dbo.WebsiteTemplates`:
- `Id`: `UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID()` (PK)
- `Slug`: `VARCHAR(100) NOT NULL` (`UQ_WebsiteTemplates_Slug`)
- `Name`: `NVARCHAR(150) NOT NULL`
- `Category`: `VARCHAR(50) NOT NULL` (`personal-bio`, `salon-beauty`, `spa-wellness`, `restaurant-cafe`, `photography`, `portfolio`, `business-landing`)
- `Description`: `NVARCHAR(500) NULL`
- `PageTypeSupport`: `VARCHAR(20) NOT NULL` (`CHECK (PageTypeSupport IN ('bio', 'landing', 'both'))`)
- `ThumbnailUrl`: `NVARCHAR(500) NULL`
- `DocumentJson`: `NVARCHAR(MAX) NOT NULL` (`CHECK (ISJSON(DocumentJson) = 1)`)
- `IsActive`: `BIT NOT NULL DEFAULT 1`
- `SortOrder`: `INT NOT NULL DEFAULT 0`
- `CreatedBy`: `UNIQUEIDENTIFIER NULL` (FK `FK_WebsiteTemplates_Accounts` -> `dbo.Accounts(Id)` `ON DELETE NO ACTION`)
- `CreatedAt`: `DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`
- `UpdatedAt`: `DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`

---

## 5. Blank Page Workflow

1. Từ `WebsitePagesPage.jsx`, Owner chọn **Tạo trang mới** → chọn **Trang trắng (Blank Page)** hoặc **Chọn từ Template**.
2. Nếu chọn Blank Page: chọn `pageType` (`bio` nếu Site chưa có Bio Page, hoặc `landing`), nhập `name`, `slug`, `seoDescription` → gọi `POST /api/website/pages` → backend dùng `createDefaultDocument(pageType, name)` (schema v1 chuẩn) → điều hướng vào `/dashboard/website/builder/:pageId`.
3. Không tạo hệ thống Document riêng; trang trắng sử dụng 100% `DocumentValidator` và `ComponentRegistry` hiện tại.

---

## 6. Asset Management Architecture

- **Nguyên tắc lưu trữ:** SQL Server (`dbo.WebsiteAssets`) chỉ lưu metadata (`FileName`, `MimeType`, `FileSize`, `StorageKey`, `PublicUrl`, `IsDeleted`). Binary file lưu qua `StorageAdapter`.
- **Upload Security:**
  1. Kiểm tra JWT (`authenticate`) + `role === "owner"` + `SiteId` từ `req.user.id`.
  2. Giới hạn dung lượng đề xuất: **2 MB** mỗi ảnh (phù hợp với SaaS Bio/Salon, tránh quá tải băng thông & local disk).
  3. Kiểm tra MIME type whitelist: `image/jpeg`, `image/png`, `image/webp`.
  4. **Magic Bytes Validation** (kiểm tra file signature thực tế ở đầu buffer: JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`) — từ chối file giả mạo phần mở rộng (như `.html`, `.svg`, `.exe` đổi tên `.png`).
  5. Sinh `AssetId = crypto.randomUUID()`, `StorageKey = sites/{siteId}/assets/{assetId}.{ext}` (không dùng tên file gốc từ client để tránh path traversal).
  6. **Rollback an toàn:** Nếu ghi storage thành công nhưng `INSERT dbo.WebsiteAssets` thất bại → gọi `storageAdapter.deleteObject(storageKey)` cleanup file mồ côi.
- **Asset Resolution:**
  - `GET /api/website/pages/:pageId`, `GET /api/website/pages/:pageId/preview`, và (sau này) Public Website API trả kèm `assetsMap: { [assetId]: { id, publicUrl, fileName, mimeType } }` cho các `Asset` thuộc `SiteId` và `IsDeleted = 0`.
  - `ComponentRenderer` nhận `assetsMap` qua `liveData.assetsMap`: nếu có `publicUrl` thì render `<img src={...} alt={...} style={{ objectFit: props.objectFit }} />`; nếu Asset không tồn tại hoặc đã xóa → fallback an toàn sang placeholder `"Ảnh không khả dụng hoặc đã bị xóa"`.

---

## 7. Storage Adapter Design

Interface `StorageAdapter` (tách riêng trong `backend/src/website/storage/`):
- `putObject({ storageKey, buffer, mimeType })` → `{ storageKey, publicUrl }`
- `deleteObject(storageKey)` → `Promise<void>`
- `getPublicUrl(storageKey)` → `string`
- **Development (`LocalStorageAdapter`):** Lưu file vào thư mục nội bộ (vd. `backend/uploads/`), chuẩn hóa đường dẫn bằng `path.resolve` và xác nhận nằm trong `baseUploadDir` để chống path traversal; phục vụ file tĩnh qua Express với header `X-Content-Type-Options: nosniff` và `Content-Disposition: inline`.
- **Production:** Có thể thay thế bằng Cloud Object Storage Adapter (S3 / Azure Blob / R2) mà không phải sửa `websiteService.js` hay database.

---

## 8. Asset Data Model (`dbo.WebsiteAssets` – Đã có sẵn)

Bảng `dbo.WebsiteAssets` đã được tạo ở Phase 12 với:
- `Id` (`UNIQUEIDENTIFIER PK`), `SiteId` (`FK -> WebsiteSites(Id)`), `FileName` (`NVARCHAR(255)`), `MimeType` (`VARCHAR(100)`), `FileSize` (`INT > 0`), `StorageKey` (`NVARCHAR(255) UNIQUE`, có `CK_WebsiteAssets_StorageKey_Safe`), `PublicUrl` (`NVARCHAR(500) NULL`), `IsDeleted` (`BIT DEFAULT 0`), `CreatedAt`, `DeletedAt` (`CK_WebsiteAssets_SoftDeleteConsistency`), index `IX_WebsiteAssets_SiteId_Active (SiteId, IsDeleted)`.
- **Chính sách xóa Asset (`DELETE /api/website/assets/:assetId`):**
  1. Quét `DraftJson` và `PublishedJson` của tất cả `WebsitePages` thuộc `SiteId` để tìm `assetId`. Nếu đang được dùng → trả **409 `ASSET_IN_USE`** (không cho xóa).
  2. Quét `WebsitePageVersions.DocumentJson` của các version thuộc `SiteId`:
     - Nếu còn tham chiếu trong Version History → **Soft Delete** (`IsDeleted = 1`, `DeletedAt = SYSUTCDATETIME()`), ẩn khỏi Asset Library nhưng **giữ file vật lý** để khi Restore version cũ không bị vỡ ảnh.
     - Nếu không còn bất kỳ tham chiếu nào (Draft, Published, Version History) → đánh dấu xóa và xóa file vật lý qua `StorageAdapter.deleteObject(storageKey)`.

---

## 9. API Contracts (Đề xuất)

Tất cả endpoint `/api/website/*` yêu cầu `authenticate` (JWT + `SessionVersion`), Owner (`role === "owner"`), `SiteId` suy từ `req.user.id`:

### Template APIs
- `GET /api/website/templates?pageType=bio|landing&category=...&q=...`: Trả danh sách template `IsActive = 1`.
- `GET /api/website/templates/:templateId`: Chi tiết template.
- `GET /api/website/templates/:templateId/preview`: Trả `documentJson` của template + sample/owner preview metadata (read-only, không ghi DB, không publish).
- `POST /api/website/pages/:pageId/apply-template`: Body `{ templateId, expectedDraftVersion }`. Clone + regenerate IDs + validate + update `DraftJson` với optimistic concurrency (`409` nếu `expectedDraftVersion` lệch).
- `POST /api/website/pages` (hiện có): Bổ sung optional `templateId` nếu tạo trang mới trực tiếp từ template, hoặc tạo Blank Page nếu không truyền `templateId`.

### Asset APIs
- `POST /api/website/assets`: `multipart/form-data` (`file`), validate MIME + magic bytes + size (`<= 2MB`), lưu Storage + DB, trả `201 { asset }`.
- `GET /api/website/assets?page=1&limit=20&q=...`: Danh sách asset `IsDeleted = 0` thuộc `SiteId` có phân trang & tìm kiếm.
- `GET /api/website/assets/:assetId`: Chi tiết 1 asset thuộc `SiteId` (`404` nếu thuộc site khác hoặc đã xóa).
- `DELETE /api/website/assets/:assetId`: Kiểm tra reference scan (`409 ASSET_IN_USE` nếu đang dùng ở Draft/Published; soft delete nếu còn trong Versions; physical delete nếu 0 reference).

---

## 10. Frontend UX

- **Template Gallery (Modal / Drawer khi tạo trang mới hoặc từ tab `Templates` trong Builder):** Hiển thị grid Template cards (thumbnail, tên, category badge, `bio`/`landing` badge, search/filter), nút `Xem trước` (mở `WebsiteRenderer` `mode="preview"`), và nút `Áp dụng` (có xác nhận inline nếu Page đã có nội dung).
- **Asset Manager & Picker (Modal dùng chung):**
  - Mở được từ `Image` / `Gallery` (trong tab `Content` của `BuilderInspector`) và từ trang quản lý Website.
  - Có nút Upload (drag/select file, hiển thị giới hạn 2MB & JPG/PNG/WebP), search, pagination, preview thumbnail, kích thước file, nút `Chọn ảnh` và `Xóa` (có xác nhận + hiển thị lỗi `409` rõ ràng nếu ảnh đang được sử dụng).
  - Nếu `assetId` trong Document không còn trong `assetsMap`, `ComponentRenderer` và Inspector hiển thị cảnh báo `"Ảnh không tồn tại hoặc đã bị xóa"` để Owner thay thế.

---

## 11. Database Migration Proposal (Design Only)

- `dbo.WebsiteAssets`: **Không cần migration** (đã có đủ cột và constraint).
- `dbo.WebsiteTemplates`: Cần 1 script migration riêng (review & chạy thủ công như Phase 12) tạo bảng `dbo.WebsiteTemplates`, `UQ_WebsiteTemplates_Slug`, `CK_WebsiteTemplates_PageTypeSupport`, `CK_WebsiteTemplates_DocumentJson_Valid`, `IX_WebsiteTemplates_Active_Category`, kèm seed dữ liệu hệ thống ban đầu (nếu chọn phương án lưu Template trong DB).

---

## 12. Security and Data Isolation Considerations

- **Ownership:** `SiteId` luôn suy ra từ `req.user.id -> Profiles.Id -> WebsiteSites.Id`. Owner A không thể liệt kê, xem, dùng hoặc xóa Asset của Owner B (`404`).
- **Cross-site Asset Reference Prevention:** Khi lưu Draft hoặc Publish, Backend có thể kiểm tra mọi `assetId` xuất hiện trong `DocumentJson` phải thuộc `dbo.WebsiteAssets` của chính `SiteId` đó (`IsDeleted = 0`), chặn việc gắn `assetId` của tiệm khác.
- **Upload Safety:** Chặn SVG/HTML/JS upload, kiểm tra magic bytes, không tin `Content-Type` header đơn thuần, `StorageKey` UUID không chứa tên file gốc, phục vụ static với `X-Content-Type-Options: nosniff`.

---

## 13. Template Catalog Proposal

Danh mục đề xuất (hỗ trợ `bio`, `landing`, hoặc `both`):
1. **Personal Bio** (`personal-bio`, `bio`)
2. **Salon / Beauty** (`salon-beauty`, `both`)
3. **Spa / Wellness** (`spa-wellness`, `both`)
4. **Restaurant / Cafe** (`restaurant-cafe`, `landing`)
5. **Photography** (`photography`, `both`)
6. **Portfolio** (`portfolio`, `landing`)
7. **Business Landing Page** (`business-landing`, `landing`)

---

## 14. Group-by-Group Implementation Plan

- **Group 1 – Template System Foundation & Schema:** Tạo migration `WebsiteTemplates` (chờ review & user chạy thủ công), `templateRegistry`/seed 7 mẫu chuẩn qua `validateWebsiteDocument`, helper clone + regenerate Node IDs.
- **Group 2 – Template Catalog, Preview & Apply APIs:** Triển khai `GET /templates`, `GET /templates/:id/preview`, `POST /pages/:pageId/apply-template` (optimistic concurrency) và hỗ trợ `templateId` trong `POST /pages`.
- **Group 3 – Template Gallery & Blank Page UI:** Cập nhật `WebsitePagesPage.jsx` và `BuilderLeftSidebar.jsx` (tab `Templates`) với tìm kiếm, lọc, Preview modal và xác nhận Apply Template (tích hợp History Undo/Redo trong Builder).
- **Group 4 – Asset Storage Foundation & Storage Adapter:** Thiết kế `StorageAdapter` + `LocalStorageAdapter`, magic-bytes validator, path-traversal guard, Express static serving an toàn.
- **Group 5 – Asset Upload & Management APIs:** Triển khai `POST /assets`, `GET /assets`, `GET /assets/:id`, `DELETE /assets/:id` (kèm reference scan Draft/Published/Versions và rollback file khi DB fail), bổ sung `assetsMap` vào `getPageById` & `getPagePreview`.
- **Group 6 – Asset Library UI & Builder Integration:** Xây dựng `AssetManagerModal`, tích hợp Asset Picker vào tab `Content` cho `Image` & `Gallery`, và cập nhật `ComponentRenderer.jsx` render `<img>` từ `assetsMap` với fallback an toàn.
- **Group 7 – Asset Cross-Site Validation & Lifecycle Hardening:** Kiểm tra `assetId` ownership khi `savePageDraft`, test edge cases `409 ASSET_IN_USE`, soft delete vs physical delete, orphaned file cleanup.
- **Group 8 – Phase 16 Regression & Documentation:** Chạy regression Phase 12–16, lint/build/diff check, viết tài liệu Phase 16 và cập nhật Roadmap.

---

## 15. Dependencies and Acceptance Criteria

- Thứ tự phụ thuộc: `Group 1 -> Group 2 -> Group 3` (Template track); `Group 4 -> Group 5 -> Group 6 -> Group 7` (Asset track); `Group 8` chạy cuối cùng.
- Tiêu chí nghiệm thu: Template áp dụng tạo ID độc lập & pass `validateWebsiteDocument`; Upload chỉ nhận JPG/PNG/WebP hợp lệ magic bytes `<= 2MB`; Xóa Asset đang dùng trả `409`; `Image`/`Gallery` render ảnh thực tế từ `assetsMap`; không phá vỡ Booking Engine, Auth, Responsive, DnD, Undo/Redo.

---

## 16. Risks and Technical Debt

1. Chưa có thư viện `multer` trong `backend/package.json` (cần phê duyệt cài `multer` ở Group 5 hoặc dùng parser chuẩn).
2. Khi Page `Image`/`Gallery` giữ `assetId` sau khi Asset bị xóa mềm (nếu có version cũ), Renderer phải hiển thị fallback rõ ràng thay vì ảnh vỡ `404`.
3. Tab `Content` trong `BuilderInspector.jsx` hiện đang read-only: Group 6 sẽ cần nâng cấp tab `Content` ít nhất cho `Image` (`assetId`, `alt`, `objectFit`) và `Gallery` (`assetIds`).

---

## 17. Questions Requiring Product Decisions

1. **Template Storage:** Lưu System Templates trong bảng SQL mới `dbo.WebsiteTemplates` (cần chạy 1 migration mới) hay lưu dạng JSON/module chuẩn hóa trong Backend trước rồi mới mở Admin Template CRUD ở phase sau?
2. **Multipart Upload Library:** Có phê duyệt cài đặt `multer` cho `backend/package.json` ở Group 5 để xử lý `multipart/form-data` chuẩn hóa không?
3. **Upload Limit:** Xác nhận giới hạn dung lượng mỗi ảnh là **2 MB** (và định dạng `JPEG`, `PNG`, `WebP`) có phù hợp với nhu cầu cửa hàng Nail/Spa/Salon không?
4. **Background Image:** Phase 16 có cần bổ sung thuộc tính `backgroundAssetId` (ảnh nền cho `Section`/`Columns`/`Grid`) vào `STYLE_PROPERTY_REGISTRY` & `documentValidator.js` ngay trong Phase 16 không, hay chỉ tập trung vào `Image` và `Gallery` trước?
