# Phase 16 – Group 5: Asset Upload & Management APIs + Assets Map

## 1. Tổng quan API đã triển khai

### 1.1. Owner Asset Management (`/api/website/assets`)
Tất cả endpoint quản lý yêu cầu JWT hợp lệ (`authenticate`) và tài khoản `role === "owner"` với `ProfileId` & `SiteId` suy ra trực tiếp từ backend:

- `POST /api/website/assets`:
  - Nhận `multipart/form-data` (field file) qua `singleAssetUploadMiddleware` (giới hạn stream 2 MB + 64 KB multipart framing, trả `413` nếu vượt quá).
  - Kiểm tra magic bytes thực tế (`image/jpeg`, `image/png`, `image/webp`) và từ chối file rỗng, SVG/XML/HTML, MIME giả mạo hoặc vượt quá 2 MB.
  - Sinh `AssetId` bằng `crypto.randomUUID()` và lưu file qua `StorageAdapter` với prefix `sites/{siteId}/assets` (không dùng tên file gốc từ client làm `StorageKey`).
  - Lưu metadata vào `dbo.WebsiteAssets` (`IsDeleted = 0`). Nếu INSERT DB thất bại, thực hiện rollback xóa file qua `StorageAdapter.delete()` và log ngữ cảnh nếu rollback lỗi.
- `GET /api/website/assets`:
  - Danh sách Asset `IsDeleted = 0` thuộc `SiteId` của Owner, hỗ trợ phân trang (`page`, `limit` tối đa 50) và lọc `mimeType`. Không trả `StorageKey` hay đường dẫn nội bộ.
- `GET /api/website/assets/:assetId`:
  - Chi tiết 1 Asset thuộc `SiteId` (`400` nếu UUID không hợp lệ, `404` nếu không tồn tại hoặc thuộc Site khác).
- `GET /api/website/assets/:assetId/file`:
  - Phục vụ file ảnh cho Builder & Preview của Owner qua JWT Bearer hoặc signed query token ngắn hạn (`assetTokenUtils.js`, 15 phút, gắn chặt `assetId` + `siteId`), với header `X-Content-Type-Options: nosniff` và `Cache-Control: private, no-store`.
- `DELETE /api/website/assets/:assetId`:
  - Thực hiện trong transaction SQL (`UPDLOCK, HOLDLOCK` trên `dbo.WebsiteAssets` và `HOLDLOCK` trên `dbo.WebsitePages`).
  - Quét đệ quy toàn bộ `DraftJson` và `PublishedJson` của tất cả `WebsitePages` thuộc `SiteId` (gồm cả `Section -> Columns -> Grid -> Image.props.assetId` và `Gallery.props.assetIds`): nếu đang được tham chiếu, trả `409 Conflict` với `code: "ASSET_IN_USE"` và không sửa metadata hay file.
  - Kiểm tra `WebsitePageVersions` để phân loại `retentionStatus`: `"retained_for_history"` nếu còn tham chiếu trong lịch sử, hoặc `"pending_cleanup"` nếu không còn tham chiếu.
  - Thực hiện **Soft Delete** nguyên tử (`UPDATE dbo.WebsiteAssets SET IsDeleted = 1, DeletedAt = SYSUTCDATETIME() OUTPUT INSERTED.Id WHERE Id = @Id AND SiteId = @SiteId AND IsDeleted = 0`), trả `404` nếu request đồng thời thứ hai chạy sau khi dòng đã bị Soft Delete.
  - **Không xóa vật lý file đồng bộ trong `DELETE /api/website/assets/:assetId`** (cả trường hợp lịch sử lẫn không còn tham chiếu) để tuyệt đối không xảy ra trạng thái metadata còn active nhưng file vật lý đã bị xóa nếu DB lỗi; việc dọn file vật lý sau khi hết thời gian giữ lại được tách sang chính sách cleanup riêng.

### 1.2. Public Asset Delivery (`/api/public/assets/:assetId`)
- Không bật `express.static` cho thư mục lưu trữ.
- Chỉ phục vụ Asset có `IsDeleted = 0` **và** đang được tham chiếu trong ít nhất một trang `IsPublished = 1` (`PublishedJson`) của cùng `SiteId`.
- Asset chưa publish hoặc đã Soft Delete trả `404`.
- Header trả về: `Content-Type` theo `MimeType` đã xác thực, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=3600`.

---

## 2. `assetsMap` & Tích hợp Website Renderer

- `websiteService.getPageById` và `websiteService.getPagePreview` trả kèm `assetsMap` (`buildAssetsMapForSite(..., { mode: "owner" })`) sử dụng signed Owner URL.
- `buildAssetsMapForSite(..., { mode: "public", documents })` chỉ đưa các Asset đã xuất bản vào map cho Public Renderer.
- `ComponentRenderer.jsx`:
  - `Image` tra cứu `props.assetId` trong `liveData.assetsMap` và render `<img src={...} alt={...} style={{ objectFit }} />`; nếu thiếu hoặc đã xóa, hiển thị fallback `"Ảnh không khả dụng hoặc đã bị xóa"`.
  - `Gallery` tra cứu từng phần tử `props.assetIds` qua `liveData.assetsMap`, giữ nguyên fallback an toàn và tương thích ngược với template không có Asset.

---

## 3. Phạm vi cố ý chưa triển khai & Technical Debt
- Chưa triển khai Asset Library UI và Inspector Picker (thuộc **Group 6**).
- Chưa triển khai Cloud Storage Adapter (chờ Phase sau nếu chuyển khỏi `LocalStorageAdapter`).
- Chính sách retention thời hạn lưu file cho `WebsitePageVersions` khi Asset đã Soft Delete được giữ nguyên file vật lý an toàn cho tới khi chốt lịch dọn dẹp.
