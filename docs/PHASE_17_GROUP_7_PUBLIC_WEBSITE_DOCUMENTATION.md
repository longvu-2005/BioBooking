# PHASE 17 – GROUP 7: PUBLIC WEBSITE, ASSET INTEGRATION & UNPUBLISH DOCUMENTATION

**Project:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phase:** 17 – Save, Publish & Versioning
**Group:** 7 – Public Website & Asset Integration + Unpublish
**Status:** COMPLETED (Unit/Integration Mock DB tests, SSR/Component tests, Lint, Build, and Syntax Checks PASS; Live SQL Server & Browser Runtime QA pending Group 8 / final QA)

---

## 1. Mục tiêu & Nguyên tắc An toàn

Group 7 hoàn thiện vòng đời xuất bản (Unpublish Page) và lớp Public Website cho khách truy cập cuối:

1. **Unpublish Page (`POST /api/website/pages/:pageId/unpublish`):** Cho phép Owner hủy xuất bản một Page đang ở trạng thái Published một cách atomic, bảo toàn `DraftJson`, `DraftVersion`, và toàn bộ `WebsitePageVersions`.
2. **Public Website Read APIs:**
   - `GET /api/public/:slug/website`: Trả về thông tin `profile`, `site`, và danh sách các trang đã xuất bản (`isPublished = 1`).
   - `GET /api/public/:slug/pages/:pageSlug`: Trả về chi tiết một Page đã xuất bản (`documentJson` từ `PublishedJson` only) cùng `profile`, `services`, `availabilities`, và `assetsMap` (`mode: "public"`).
3. **Draft Isolation tuyệt đối:** Mọi Public endpoint (`GET /api/public/:slug/website`, `GET /api/public/:slug/pages/:pageSlug`, `GET /api/public/assets/:assetId`) không bao giờ đọc hoặc trả về `DraftJson`, `DraftVersion`, asset chỉ nằm trong Draft, hoặc asset đã soft-delete.
4. **Public Website Renderer & Phase 11 Booking Integration:** Render trang Public qua `WebsiteRenderer` (`mode="public"`) tại `/public/:slug` (Bio/Home published hoặc legacy fallback) và `/public/:slug/:pageSlug` (Landing/Bio published), tích hợp trực tiếp `PublicBookingWidget` với Phase 11 Booking Engine (`GET /api/public/:slug/slots`, `POST /api/public/:slug/bookings`).

---

## 2. Backend Implementation

### 2.1. Unpublish API (`POST /api/website/pages/:pageId/unpublish`)

- **Files:**
  - `backend/src/middlewares/errorHandler.js` (bổ sung `"PUBLISHED_VERSION_CONFLICT"` vào `SAFE_APP_CODES`)
  - `backend/src/services/websiteService.js` (`unpublishPage`)
  - `backend/src/controllers/websiteController.js` (`unpublishPage`)
  - `backend/src/routes/websiteRoutes.js` (`POST /pages/:pageId/unpublish`)
- **Behavior & DB Constraints:**
  - Xác thực Owner từ `req.user.id` (không nhận `profileId` từ client). Cross-shop hoặc không tồn tại trả `404`.
  - Transaction sử dụng `WITH (UPDLOCK, HOLDLOCK)` trên `dbo.WebsitePages`.
  - Kiểm tra `IsPublished === true`; nếu đang unpublished hoặc `expectedPublishedVersion` không khớp `PublishedVersion`, trả HTTP `409` với `code: "PUBLISHED_VERSION_CONFLICT"`.
  - Tuân thủ `CK_WebsitePages_PublishedStateConsistency`: cập nhật đồng bộ `IsPublished = 0`, `PublishedJson = NULL`, `PublishedVersion = NULL`, `PublishedAt = NULL`, `UpdatedAt = SYSUTCDATETIME()`.
  - Đếm số Page còn lại trong `WebsiteSites` có `IsPublished = 1`: nếu còn > 0 thì giữ `WebsiteSites.Status = 'published'`, chỉ chuyển về `'draft'` khi `PublishedCount = 0`.
  - Giữ nguyên `DraftJson`, `DraftVersion` và không xóa bản ghi nào trong `WebsitePageVersions`.

### 2.2. Public Website APIs & Public Asset Delivery

- **Files:**
  - `backend/src/services/publicService.js` (`getPublicWebsiteOverviewBySlug`, `getPublicPublishedPageBySlug`)
  - `backend/src/controllers/publicController.js` (`getPublicWebsiteOverview`, `getPublicPublishedPage`)
  - `backend/src/routes/publicRoutes.js` (`GET /:slug/website`, `GET /:slug/pages/:pageSlug`)
- **Route Ordering (`publicRoutes.js`):**
  1. `GET /assets/:assetId`
  2. `GET /:slug/website`
  3. `GET /:slug/pages/:pageSlug`
  4. `GET /:slug`
  5. `GET /:slug/slots`
  6. `POST /:slug/bookings`
- **Public Asset Integration:**
  - `getPublicPublishedPageBySlug` xây dựng `assetsMap` bằng `buildAssetsMapForSite(pool, site.Id, { mode: "public", documents: [publishedDoc] })`, chỉ gắn URL `/api/public/assets/${id}` cho asset đang hoạt động (`IsDeleted = 0`) và được tham chiếu trong `PublishedJson`.
  - `GET /api/public/assets/:assetId` (`websiteAssetService.getPublicAssetFile`) chỉ serve khi asset không bị soft-delete và tồn tại tham chiếu trong `PublishedJson` của một page `IsPublished = 1`; không lộ đường dẫn filesystem nội bộ.

---

## 3. Frontend Implementation

### 3.1. Unpublish UI & Versioning Workflow

- **Files:**
  - `frontend/src/services/websiteService.js` (`unpublishPage`, xử lý `PUBLISHED_VERSION_CONFLICT` trong `formatVersioningApiError`)
  - `frontend/src/features/website/engine/versioningActions.js` (`executeUnpublishAction`)
  - `frontend/src/features/website/builder/UnpublishConfirmModal.jsx`
  - `frontend/src/features/website/builder/BuilderToolbar.jsx`
  - `frontend/src/features/website/builder/WebsiteBuilderPage.jsx`
- **Behavior:**
  - Nút **Hủy xuất bản** trên `BuilderToolbar` chỉ hiển thị khi `page?.isPublished === true`.
  - Hiển thị `UnpublishConfirmModal` giải thích rõ trang sẽ ngừng hiển thị công khai trong khi bản nháp (`Draft`) và lịch sử phiên bản (`WebsitePageVersions`) vẫn được giữ nguyên.
  - Gửi kèm `expectedPublishedVersion` (optimistic concurrency). Khi gặp HTTP `409` (`PUBLISHED_VERSION_CONFLICT`), không tự động retry mà thông báo rõ để Owner tải lại trạng thái mới nhất.

### 3.2. Public Website Pages & Phase 11 Booking Widget

- **Files:**
  - `frontend/src/services/publicService.js` (`getPublicWebsiteOverview`, `getPublicPublishedPage`)
  - `frontend/src/features/public/PublicBookingWidget.jsx`
  - `frontend/src/features/website/renderer/ComponentRenderer.jsx`
  - `frontend/src/features/public/PublicWebsitePage.jsx`
  - `frontend/src/features/public/PublicBioPage.jsx`
  - `frontend/src/routes/AppRoutes.jsx` (`/public/:slug/:pageSlug`)
- **Behavior:**
  - `PublicWebsitePage` render trang theo route `/public/:slug/:pageSlug` qua `WebsiteRenderer` (`mode="public"`, `useViewportDevice()`), phân biệt rõ trạng thái `loading`, `404` (chưa xuất bản / không tồn tại), và `error` (kèm nút **Thử lại**).
  - `PublicBioPage` (`/public/:slug`) kiểm tra `getPublicWebsiteOverview(slug)` để tìm trang `bio` (hoặc `isHome`) đã xuất bản; nếu có sẽ load `getPublicPublishedPage(slug, homePage.slug)` và render bằng `WebsiteRenderer` (`mode="public"`), nếu chưa có trang Website Builder nào được xuất bản thì fallback về giao diện Bio truyền thống.
  - `ComponentRenderer`: khi `type === "Booking"` và `mode === "public"`, render `PublicBookingWidget` kết nối trực tiếp `getPublicSlots` và `createPublicBooking` (Phase 11 Booking Engine), xử lý xung đột slot `409`, chọn ngày/dịch vụ/khung giờ; trong `builder`/`preview` giữ nguyên bản preview tĩnh không gọi API đặt lịch.

---

## 4. Verification Summary

- `node backend/test-phase17-group7-public-website.mjs`: **3/3 test groups PASS** (30 scenarios với Mock SQL DB & HTTP server thật: Unpublish auth/isolation/Draft preservation/Site status transition/409 conflict, Public Overview & Page Detail published-only isolation, Public Asset delivery).
- `node frontend/src/features/website/__tests__/phase17-group7-public-website.test.mjs`: **3/3 test groups PASS** (API wrappers, `PublicWebsitePage` loading/404/error/render + `PublicBookingWidget`, `UnpublishConfirmModal` + `executeUnpublishAction` + 409 no auto-retry).
- Backend syntax checks (`node --check` trên 7 file backend liên quan): **PASS**.
- Frontend lint (`npm --prefix frontend run lint`): **0 warnings, 0 errors**.
- Frontend production build (`npm --prefix frontend run build`): **PASS**.
- **Chưa chạy trong Group 7:** Live SQL Server integration test cho Unpublish/Public Website và Browser Runtime QA trên Chrome.
