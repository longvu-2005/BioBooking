# Phase 16 – Final Completion Report: Templates & Asset Management

## 1. Tổng quan Phase 16
Phase 16 hoàn thiện hệ thống **System Templates** và **Asset Management** cho **LongBio / BioBooking Hybrid Website Builder**, cho phép chủ cửa hàng (Owner) khởi tạo Bio Page hoặc Landing Page từ mẫu dựng sẵn hoặc trang trống, upload/quản lý thư viện hình ảnh an toàn, và tích hợp trực tiếp vào `Image` / `Gallery` trên Canvas, Preview và Public Delivery.

---

## 2. Danh sách Groups 1–8
- **Group 1 – Template System Foundation & Template Schema:** `templateValidator.js`, `templateInstantiator.js`, `templateRegistry.js` (3 System Templates, `schemaVersion = 1`).
- **Group 2 – Template Catalog, Preview & Apply APIs:** `GET /api/website/templates`, `GET /api/website/templates/:templateId`, `GET /api/website/templates/:templateId/preview`, `POST /api/website/pages/from-template`.
- **Group 3 – Template Gallery & Blank Page UI:** `CreatePageModal.jsx`, `TemplatePreviewModal.jsx`, `slugUtils.js`, tích hợp vào `WebsitePagesPage.jsx` và `BuilderLeftSidebar.jsx`.
- **Group 4 – StorageAdapter & LocalStorageAdapter:** `StorageAdapter.js`, `LocalStorageAdapter.js`, `storageFactory.js`, `storageKeyUtils.js`, `storageErrors.js`.
- **Group 5 & 5.1 – Asset Upload & Management APIs + Delete Lifecycle Hardening:** `assetValidation.js`, `assetReferenceScanner.js`, `assetTokenUtils.js`, `assetUploadMiddleware.js`, `websiteAssetService.js`, `websiteAssetController.js`, `GET /api/public/assets/:assetId`, `assetsMap` trong `getPageById` / `getPagePreview` / `ComponentRenderer.jsx`.
- **Group 6 – Asset Library UI & Builder Integration:** `AssetLibraryPanel.jsx`, `AssetLibraryModal.jsx`, `ContentInspector.jsx`, tab **Assets** trong `BuilderLeftSidebar.jsx`, `updateComponentProps()` trong `documentTreeEngine.js`.
- **Group 7 – Cross-Site Asset Validation & Lifecycle Hardening:** `assetOwnershipValidator.js` (`validateDocumentAssetOwnership`) tích hợp vào `createPage`, `createPageFromTemplate`, `savePageDraft` (`400 INVALID_ASSET_REFERENCE`).
- **Group 8 – Full Regression & Documentation:** Tổng kiểm thử toàn bộ Phase 11–16, đối chiếu schema/registry, hoàn thiện tài liệu và cập nhật `DEVELOPMENT_ROADMAP.md`.

---

## 3. Kiến trúc Template System
- System Templates được lưu trong Backend JSON Registry (`backend/src/website/templates/templateRegistry.js`), đóng băng (`Object.freeze`), kiểm tra hợp lệ lúc khởi động qua `validateTemplateDefinition()`.
- Khi áp dụng (`createPageFromTemplate`), `instantiateTemplateDocument()` clone sâu độc lập và sinh mới toàn bộ Section/Component IDs, giữ nguyên `schemaVersion = 1` và kiểm tra qua `validateWebsiteDocument()` + `validateDocumentAssetOwnership()`.
- Không hardcode danh mục Template ở Frontend; `CreatePageModal.jsx` tải danh sách và Preview trực tiếp từ Backend API.

---

## 4. Kiến trúc Asset Management
- **Storage Abstraction (`backend/src/website/storage/`):** `StorageAdapter` thống nhất 5 phương thức (`save`, `get`, `delete`, `exists`, `getPublicUrl`). `LocalStorageAdapter` lưu ngoài `src/`, dùng `crypto.randomUUID()`, cờ `{ flag: "wx" }` chống ghi đè, kiểm tra path traversal (`../`, `..\`, `%2e`, symlink `realpath`) và không lộ đường dẫn tuyệt đối.
- **Validation & Security:** Chỉ chấp nhận JPEG, PNG, WebP (kiểm tra magic bytes + MIME khai báo), tối đa `2 MB`, chặn SVG/HTML/JS, không dùng tên file client làm `StorageKey`.

---

## 5. API đã triển khai
- **Templates:** `GET /api/website/templates`, `GET /api/website/templates/:templateId`, `GET /api/website/templates/:templateId/preview`, `POST /api/website/pages/from-template`.
- **Owner Assets:** `POST /api/website/assets`, `GET /api/website/assets`, `GET /api/website/assets/:assetId`, `GET /api/website/assets/:assetId/file` (JWT Bearer hoặc signed token 15 phút), `DELETE /api/website/assets/:assetId`.
- **Public Asset Delivery:** `GET /api/public/assets/:assetId` (chỉ phục vụ Asset `IsDeleted = 0` đang được tham chiếu trong `PublishedJson` của trang `IsPublished = 1`, kèm `X-Content-Type-Options: nosniff`).

---

## 6. Các Frontend Components đã triển khai
- **Pages & Template Flow:** `WebsitePagesPage.jsx`, `CreatePageModal.jsx`, `TemplatePreviewModal.jsx`, `slugUtils.js`.
- **Builder & Asset Library:** `AssetLibraryPanel.jsx`, `AssetLibraryModal.jsx`, `ContentInspector.jsx`, `BuilderInspector.jsx`, `BuilderLeftSidebar.jsx` (tab `Assets` + cập nhật tab `Templates`), `WebsiteBuilderPage.jsx`, `ComponentRenderer.jsx`, `websiteService.js`.

---

## 7. Document Schema và Asset References
- `Image.props.assetId` (`uuid | null`) và `Gallery.props.assetIds` (`uuid[]`, tối đa 24 phần tử) thống nhất giữa Backend `componentRegistry.js` / `documentValidator.js` và Frontend `componentDefinitions.js`.
- Cấm lưu `StorageKey` hoặc đường dẫn nội bộ vào Document (`Image.props.storageKey is forbidden`).
- Không cho phép raw HTML/JS/CSS nguy hiểm; toàn bộ cây lồng nhau tuân thủ `allowChildren`, `allowedParents` và `MAX_NESTING_DEPTH = 6`.

---

## 8. Asset Lifecycle
- **Upload + DB Rollback:** Nếu `StorageAdapter.save()` thành công nhưng `INSERT dbo.WebsiteAssets` thất bại → tự động gọi `adapter.delete()` dọn file mồ côi.
- **Delete (`DELETE /api/website/assets/:assetId`):** Chạy trong transaction (`UPDLOCK, HOLDLOCK` trên `WebsiteAssets`, `HOLDLOCK` trên `WebsitePages`). Chặn `409 ASSET_IN_USE` nếu Asset còn trong `DraftJson` hoặc `PublishedJson`. Nếu không còn tham chiếu active, thực hiện Soft Delete nguyên tử (`IsDeleted = 1, DeletedAt = SYSUTCDATETIME()`) và giữ file vật lý (`retained_for_history` / `pending_cleanup`) để không bao giờ xảy ra trạng thái metadata active nhưng file bị xóa.

---

## 9. Kết quả Test từng Group
- Group 1 (`test-phase16-group1-templates.mjs`): **3/3 PASS**.
- Group 2 (`test-phase16-group2-apis.mjs`): Unit & HTTP Catalog/Detail/Preview/401 PASS; phần kết nối SQL Server `localhost:1433` chưa chạy được trong sandbox.
- Group 3 (`test-phase16-group3-ui.mjs`): **10/10 PASS**.
- Group 4 (`test-phase16-group4-storage.js`): **12/12 PASS**.
- Group 5 & 5.1 (`test-phase16-group5-assets.mjs`): **8/8 PASS** (mocked SQL pool + Express HTTP + `LocalStorageAdapter` tạm + Vite SSR).
- Group 6 (`test-phase16-group6-assets-ui.mjs`): **5/5 PASS**.
- Group 7 (`test-phase16-group7-validation.mjs`): **5/5 PASS** (mocked SQL pool + Express HTTP).

---

## 10. Kết quả Full Regression
- **Phase 11 Booking Unit (`test-phase11-booking-unit.js`):** PASS (`ALL_PHASE11_GROUP1_UNIT_TESTS_PASSED`).
- **Phase 12–16 (20 bộ kiểm thử `test-phase12-group2.js` → `test-phase16-group7-validation.mjs`):** PASS toàn bộ (exit code `0`).
- **Backend syntax (`node --check` 25 files):** PASS (`BACKEND_SYNTAX_OK: 25 files`).
- **Frontend Lint (`oxlint`):** 0 warnings, 0 errors (82 files).
- **Frontend Build (`vite build`):** PASS.
- **`git diff --check`:** PASS (exit code `0`).

---

## 11. SQL Server Integration Status
- Các bài test Phase 16 Groups 5, 5.1, 7 chạy qua Express HTTP với **mock SQL pool** và `LocalStorageAdapter` trên thư mục tạm do sandbox không có kết nối mạng tới SQL Server `localhost:1433`.
- Kiểm thử tích hợp SQL Server 2022 Express trực tiếp cho Group 2 (phần DB) và Groups 5/7 cần được chạy lại ngoài sandbox trên môi trường có SQL Server hoạt động.

---

## 12. Browser Runtime QA Status
- **Chưa thực hiện** Browser Runtime QA trực tiếp trên Chrome trong Phase 16 (chỉ mới xác minh qua Vite SSR, unit tests, `oxlint` và `vite build`).

---

## 13. Technical Debt
1. `GET /api/website/assets` ở Backend chưa hỗ trợ tham số tìm kiếm `q` theo tên file ở tầng SQL (UI đang lọc trên trang hiện tại).
2. Chính sách thời hạn retention và tác vụ dọn file vật lý định kỳ cho Asset `pending_cleanup` / `retained_for_history` chưa chốt lịch vận hành.
3. Cloud Storage Adapter (S3/R2/Azure Blob) chưa triển khai (hiện chỉ có `LocalStorageAdapter`).

---

## 14. Các tính năng chưa triển khai
- **Publish Page & Restore Version APIs** (thuộc Phase 17 – Save, Publish & Versioning).
- **Template Apply-to-Existing-Page** (áp dụng mẫu đè lên trang đang mở trong Builder).
- **Cloud Storage & Background Cleanup Job**.

---

## 15. Kết luận phạm vi Phase 16
Phase 16 – Templates & Asset Management đã hoàn thành toàn bộ phạm vi Groups 1–8 trong kiến trúc không sửa schema DB, không chạy migration, không ảnh hưởng Auth, Booking Engine hoặc Profile, sẵn sàng chuyển tiếp sang **Phase 17 – Save, Publish & Versioning**.
