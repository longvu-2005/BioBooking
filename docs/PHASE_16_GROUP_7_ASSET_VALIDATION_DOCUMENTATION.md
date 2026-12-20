# Phase 16 – Group 7: Cross-Site Asset Validation & Lifecycle Hardening

## 1. Validation đã bổ sung

- **`assetOwnershipValidator.js`** (`backend/src/website/assets/assetOwnershipValidator.js`):
  - `validateDocumentAssetOwnership(poolOrTx, siteId, documentOrJson)` trích xuất toàn bộ `assetId` từ `Image.props.assetId` và `Gallery.props.assetIds` ở mọi độ sâu (`Section -> Columns -> Grid -> ...`) qua `extractReferencedAssetIds()`.
  - Thực hiện truy vấn SQL parameterized (`WHERE SiteId = @SiteId AND IsDeleted = 0 AND Id IN (...)`) để xác minh toàn bộ Asset tồn tại, chưa Soft Delete và thuộc đúng `SiteId` của trang.
  - Trả HTTP `400` với `code: "INVALID_ASSET_REFERENCE"` và thông báo chung, không để lộ `SiteId` hoặc thông tin Asset của cửa hàng khác.
- **Điểm tích hợp trong `websiteService.js`:**
  - `createPage`: kiểm tra trước khi `INSERT INTO dbo.WebsitePages`.
  - `createPageFromTemplate`: kiểm tra trước khi `INSERT INTO dbo.WebsitePages`.
  - `savePageDraft`: kiểm tra trước khi `UPDATE dbo.WebsitePages` (giữ nguyên `DraftJson` và `DraftVersion` nếu thất bại).
  - Hàm `validateDocumentAssetOwnership` cũng sẵn sàng để tái sử dụng trong `publishPage` và `restoreVersion` (các route Publish / Restore Version chưa mở trong codebase hiện tại).

---

## 2. Transaction & Lifecycle Behavior

- `deleteAsset`: sử dụng transaction (`UPDLOCK, HOLDLOCK` trên `dbo.WebsiteAssets`, `HOLDLOCK` trên `dbo.WebsitePages`), chặn `409 ASSET_IN_USE` khi Asset còn trong `DraftJson` hoặc `PublishedJson`, thực hiện Soft Delete nguyên tử và giữ nguyên file vật lý (`retained_for_history` / `pending_cleanup`).
- `getPagePreview` & `getPageById`: `assetsMap` chỉ bao gồm Asset có `SiteId = @SiteId AND IsDeleted = 0`, không trả `StorageKey` hay đường dẫn hệ thống.
- `getPublicAssetFile`: chỉ phục vụ Asset có `IsDeleted = 0` và được tham chiếu trong `PublishedJson` của trang `IsPublished = 1`.

---

## 3. Kết quả kiểm thử & Phân biệt phạm vi

- **Unit / Mock-DB HTTP Tests:** `test-phase16-group7-validation.mjs` + `test-phase16-group5-assets.mjs` + `test-phase16-group6-assets-ui.mjs` cùng toàn bộ regression Phase 12–16 PASS trong môi trường sandbox.
- **SQL Server Integration Tests thật:** Các test kết nối SQL Server `localhost:1433` trực tiếp chưa chạy trong sandbox (do giới hạn mạng cục bộ).

---

## 4. Technical Debt còn lại
- Endpoint `Publish Page` và `Restore Version` chưa có trong `websiteRoutes.js` (khi triển khai ở phase tiếp theo cần gọi lại `validateDocumentAssetOwnership(tx, site.Id, ...)` bên trong transaction).
- Chính sách retention và tác vụ dọn file vật lý định kỳ cho Asset `pending_cleanup` / `retained_for_history` chưa chốt lịch vận hành.
