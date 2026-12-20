# Phase 16 – Group 6: Asset Library UI & Builder Integration

## 1. Tổng quan giao diện & tích hợp

Group 6 hoàn thiện giao diện Thư viện hình ảnh (Asset Library) và kết nối trực tiếp vào Hybrid Website Builder:

- **Frontend Asset Service** (`frontend/src/services/websiteService.js`):
  - `uploadAsset(file, options)`: gửi `FormData` tới `POST /api/website/assets`, hỗ trợ `onUploadProgress` và không đặt cứng `Content-Type` để trình duyệt tự gắn multipart boundary.
  - `getAssets(params, config)`, `getAssetById(assetId, config)`, `deleteAsset(assetId)`.
  - `getAssetFileUrl(assetId)` (`/api/public/assets/:assetId`) và `getOwnerAssetFileUrl(assetId)` (`/api/website/assets/:assetId/file`).
  - `formatAssetApiError`: chuẩn hóa thông báo cho HTTP `400`, `401`, `403`, `404`, `409` (`ASSET_IN_USE`), `413` (`> 2 MB`), `500`.

- **Asset Library UI & Upload UX** (`AssetLibraryPanel.jsx`, `AssetLibraryModal.jsx`):
  - Hỗ trợ chế độ Modal chọn 1 ảnh (`modal-single` cho Image), chọn nhiều ảnh (`modal-multi` cho Gallery tối đa 24 ảnh theo `Gallery.allowedProps.assetIds.maxItems`), và chế độ Sidebar (`sidebar`).
  - Upload nhiều file tuần tự với kiểm tra định dạng phía client (`image/jpeg`, `image/png`, `image/webp`, chặn SVG) và giới hạn 2 MB, hiển thị tiến trình/lỗi từng file và nút thử lại cho file hợp lệ bị lỗi mạng.
  - Cập nhật ngay `liveData.assetsMap` khi upload thành công mà **không tạo Undo snapshot** cho Document và không reload toàn trang.
  - Có tìm kiếm theo tên file, lọc theo định dạng (`JPEG`, `PNG`, `WebP`), phân trang, xem chi tiết ảnh, xóa ảnh (hiển thị thông báo `409` nếu ảnh đang được sử dụng), và phím `Escape` đóng modal an toàn.

- **Image & Gallery Inspector** (`ContentInspector.jsx`, `BuilderInspector.jsx`):
  - **Image**: Xem thumbnail hiện tại (hoặc fallback khi thiếu/xóa), chọn/thay ảnh từ `AssetLibraryModal`, gỡ ảnh (`assetId: null`), chỉnh `alt` và `objectFit`.
  - **Gallery**: Chỉnh `title`, chọn/thêm nhiều ảnh từ `AssetLibraryModal` (tối đa 24 ảnh), đổi thứ tự lên/xuống và xóa ảnh khỏi danh sách.
  - Mọi cập nhật `props` đều đi qua `updateComponentProps()` trong `documentTreeEngine.js` (immutable) và `pushHistoryState()`, hỗ trợ đầy đủ **Undo / Redo** và giữ nguyên `styles`, `layout`, `responsive`, `id`.

- **Builder Left Sidebar & Renderer**:
  - Bổ sung tab **Assets** trong `BuilderLeftSidebar.jsx` để duyệt/upload và chèn nhanh ảnh vào `Image`/`Gallery` đang được chọn (không tự tạo component mới khi chưa chọn đúng loại).
  - `ComponentRenderer.jsx` resolve `Image.props.assetId` và `Gallery.props.assetIds` qua `liveData.assetsMap` với fallback an toàn khi thiếu Asset hoặc `assetsMap` rỗng/`null`.

---

## 2. Technical Debt & Lưu ý
- `GET /api/website/assets` ở Backend hiện lọc theo `mimeType` và phân trang; ô tìm kiếm tên file trong `AssetLibraryPanel` đang lọc trên tập kết quả của trang hiện tại (có thể bổ sung tham số `q` ở Backend khi thư viện ảnh lớn).
- Browser Runtime QA trực tiếp trên trình duyệt chưa chạy trong Group 6 (mới kiểm thử qua Vite SSR, `oxlint`, `vite build` và mocked API).
