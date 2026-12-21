# PHASE 21.1 – PUBLIC BIO EXPERIENCE AUDIT & GAP ANALYSIS

> **Phạm vi:** Chỉ đọc và kiểm tra code thực tế (Backend + Frontend). Không sửa code, không tạo migration, không thay đổi API contract.

---

## 1. Kiến trúc Public Bio hiện tại

Public Bio hiện vận hành theo **mô hình 2 nhánh (Dual-Path)** tại route `/public/:slug` (`PublicBioPage.jsx`):
1. **Nhánh Website Builder (Published Bio):** `PublicBioPage.jsx` gọi `GET /api/public/:slug` rồi gọi `GET /api/public/:slug/website`. Nếu có trang đã xuất bản (`pageType === "bio"` hoặc `isHome`), gọi tiếp `GET /api/public/:slug/pages/:pageSlug` và render bằng `WebsiteRenderer` (`mode="public"`), kèm thanh điều hướng tới các Landing Page đã xuất bản (`/public/:slug/:pageSlug`).
2. **Nhánh Legacy / Default Bio Fallback:** Khi cửa hàng chưa xuất bản trang nào từ Website Builder (trạng thái mặc định sau Onboarding), `PublicBioPage.jsx` render giao diện `.pub-page` dựng sẵn từ dữ liệu `GET /api/public/:slug`.

---

## 2. Danh sách Frontend Components & Backend APIs

### Backend (`backend/src/routes/publicRoutes.js`, `publicController.js`, `publicService.js`, `tableReservationService.js`, `websiteAssetController.js`)
- `GET /api/public/:slug` → trả `profile` (`slug`, `shopName`, `bio`, `avatarUrl`, `address`, `phone`, `zaloUrl`, `facebookUrl`, `themeColor`, `isPro`), `services`, `availabilities`.
- `GET /api/public/:slug/slots` → trả khung giờ trống đặt lịch dịch vụ.
- `POST /api/public/:slug/bookings` → tạo Booking dịch vụ (Phase 11).
- `GET /api/public/:slug/website` → trả `profile`, `site`, danh sách `pages` đã xuất bản (`IsPublished = 1`).
- `GET /api/public/:slug/pages/:pageSlug` → trả `profile`, `services`, `availabilities`, `page.documentJson` (`PublishedJson`), `assetsMap`.
- `GET /api/public/:slug/menu` → trả `profile`, `categories`, `items` (chỉ khi `menu_catalog` được bật).
- `GET /api/public/:slug/reservation-options` → trả `settings`, `areas`, `availabilities` (chỉ khi `table_reservation` được bật).
- `POST /api/public/:slug/reservations` → tạo Table Reservation (có rate limit `30 req/phút`).
- `GET /api/public/assets/:assetId` → trả file ảnh đã xuất bản (`IsDeleted = 0`, thuộc trang đã xuất bản).

### Frontend (`frontend/src/features/public/`, `frontend/src/features/website/renderer/`)
- `PublicBioPage.jsx` + `PublicBioPage.css` (trang Bio chính + fallback Booking Spa).
- `PublicWebsitePage.jsx` (trang Landing Page `/public/:slug/:pageSlug`).
- `PublicBookingWidget.jsx` (widget đặt lịch dịch vụ trong Website Builder).
- `PublicMenuCatalogBlock.jsx` (block hiển thị thực đơn trong Website Builder).
- `PublicTableReservationWidget.jsx` (widget đặt bàn trong Website Builder).
- `WebsiteRenderer.jsx` / `ComponentRenderer.jsx` / `BlockRenderer.jsx`.

---

## 3. Tình trạng từng chức năng

| Nhóm | Chức năng | Trạng thái | Ghi chú thực tế từ code |
|---|---|---|---|
| **Thương hiệu** | Tên cửa hàng (`shopName`), Avatar (`avatarUrl` + fallback chữ cái), `bio`, `themeColor` | **COMPLETED** | Có đầy đủ trên `Profiles` và `PublicBioPage`. |
| **Thương hiệu** | Ảnh Cover (`coverImageUrl`) | **MISSING** | Bảng `Profiles` và Legacy Hero chỉ dùng gradient (`THEME_PALETTES`); chưa có cột/UI ảnh Cover. |
| **Thương hiệu** | SĐT (`tel:`), Zalo (`zaloUrl`), Facebook (`facebookUrl`) | **COMPLETED** | Render dạng chip/link trên `PublicBioPage`. |
| **Thương hiệu** | Địa chỉ + Xem đường đi | **PARTIAL** | Hiển thị `address` dạng text `<span>`, chưa có link mở Google Maps chỉ đường. |
| **Thương hiệu** | Giờ hoạt động | **PARTIAL** | `availabilities` có trong API nhưng chưa có khối hiển thị giờ mở cửa tổng quan trên Hero/Info. |
| **Nội dung** | Services (tên, mô tả, giá, thời lượng) | **COMPLETED** | Hoạt động ở cả Legacy Bio và `WebsiteRenderer` (`Services` / `PublicBookingWidget`). |
| **Nội dung** | Menu (`categories`, `items`, `description`, `isFeatured`, `sold_out`) | **PARTIAL** | API `GET /api/public/:slug/menu` đã trả đủ `categories` + `items`, nhưng `PublicMenuCatalogBlock.jsx` mới render grid phẳng (bỏ qua phân nhóm `categories`, bỏ qua `description` & badge `isFeatured`), và **chưa có** trong Legacy Bio. |
| **Nội dung** | Gallery / Hình ảnh không gian | **PARTIAL** | Chỉ có trong Website Builder (`Image` / `Gallery`), chưa có ở Legacy Bio mặc định. |
| **Nội dung** | Sản phẩm / Giỏ hàng / Gửi yêu cầu mua hàng | **MISSING** | Hệ thống chưa có module Product / Order / Contact Form submit. |
| **Hành động** | Đặt lịch dịch vụ (`spa_salon`) | **COMPLETED** | Hoạt động ở cả Legacy Bio và `PublicBookingWidget`. |
| **Hành động** | Đặt bàn (`restaurant` / `cafe`) | **PARTIAL** | `PublicTableReservationWidget.jsx` hoạt động tốt trong Website Builder, nhưng **MISSING** trên Legacy Bio mặc định khi chưa publish Website Builder. |
| **Trạng thái** | Slug không tồn tại / Account bị khóa (`IsActive = 0`) | **COMPLETED** | `findActiveProfileBySlug` trả `404`; UI hiển thị màn hình lỗi rõ ràng. |

---

## 4. Đánh giá riêng theo `BusinessType`

1. **`spa_salon`:** Đáp ứng tốt nhất hiện nay. Legacy Bio và Website Builder đều hiển thị thương hiệu, liên hệ, danh sách dịch vụ (giá, thời lượng) và luồng đặt lịch hoàn chỉnh. Còn thiếu ảnh cover/gallery mặc định khi chưa dùng Website Builder và nút chỉ đường Google Maps.
2. **`restaurant`:** **Khoảng trống lớn ở Legacy Bio.** `GET /api/public/:slug` hiện không trả `businessType` và `enabledModules`. Nếu chủ nhà hàng mới tạo cửa hàng và chưa publish trang trong Website Builder, khách truy cập `/public/:slug` sẽ thấy giao diện chọn dịch vụ Spa (`"1. Chọn dịch vụ — Cửa hàng chưa cập nhật dịch vụ"`) thay vì Menu & Đặt bàn! Ngoài ra `PublicMenuCatalogBlock` chưa nhóm món theo danh mục và chưa hiển thị mô tả món ăn.
3. **`cafe`:** Tương tự `restaurant` — bị fallback nhầm sang UI `spa_salon` nếu chưa publish Website Builder; `PublicMenuCatalogBlock` chưa tối ưu hiển thị danh mục đồ uống/món nổi bật.

*Khả năng mở rộng:* Kiến trúc `businessModules.js` (`BUSINESS_TYPES` + `enabledModules`) đã sẵn sàng để mở rộng thêm ngành mới, nhưng `publicService.getPublicBioBySlug` và `PublicBioPage.jsx` cần đọc `businessType` + `enabledModules` thay vì hardcode `spa_salon`.

---

## 5. Các vấn đề UX / UI

1. **Responsive:** `PublicBioPage.css` (`.pub-container` max-width `560px`) hiển thị gọn trên mobile/desktop; `WebsiteRenderer` dùng `useViewportDevice` hỗ trợ 3 breakpoint.
2. **Thứ tự & CTA:** Khi dùng Legacy Bio, cửa hàng `restaurant`/`cafe` không có CTA "Xem thực đơn" hoặc "Đặt bàn".
3. **Tải trang tuần tự (Waterfall):** `PublicBioPage.jsx` hiện gọi `getPublicBio` → rồi `getPublicWebsiteOverview` → rồi `getPublicPublishedPage` tuần tự (3 vòng request nối tiếp).
4. **Empty states:** Khi chưa có dịch vụ/món hoặc chưa cấu hình giờ mở cửa, thông báo có hiển thị nhưng thiếu CTA liên hệ thay thế (Gọi điện / Zalo).
5. **SEO / Share Preview:** Chỉ cập nhật `document.title` phía client; chưa có meta description động từ `seoDescription` / `bio`.

---

## 6. Các vấn đề dữ liệu & Tích hợp Website Builder

- **Tích hợp đúng thiết kế:**
  - `WebsitePages.PublishedJson` tách biệt hoàn toàn với `DraftJson` (Public API chỉ query `IsPublished = 1 AND PublishedJson IS NOT NULL`).
  - Không lộ thông tin nhạy cảm của Owner (`Email`, `PasswordHash`, `SessionVersion`, `AccountId`).
  - Chỉnh sửa cửa hàng A không ảnh hưởng cửa hàng B (`Slug` và `SiteId` cô lập theo `ProfileId`).
- **Điểm cần lưu ý:**
  - `findActiveProfileBySlug` hiện chưa select `BusinessType` và `enabledModules` vào `profile` trả về cho Public API.
  - Khi Owner cập nhật thông tin ở `Profiles` (`ShopName`, `Bio`, `Phone`, `Address`), Legacy Bio cập nhật ngay, còn Website Builder chỉ lấy `liveData.profile` cho các block động (`Booking`, `Services`) chứ không tự ghi đè text tĩnh trong `PublishedJson` (đúng thiết kế, nhưng cần thông báo rõ cho Owner hoặc dùng biến/binding nếu muốn đồng bộ).

---

## 7. Danh sách chức năng cần triển khai (Gap List)

1. Bổ sung `businessType` & `enabledModules` vào `GET /api/public/:slug` (và `formatPublicProfile`) trong `backend/src/services/publicService.js`.
2. Nâng cấp Legacy Fallback của `PublicBioPage.jsx` để điều phối theo `businessType` / `enabledModules`:
   - `service_booking` (`spa_salon`): hiển thị Services + Booking CTA.
   - `menu_catalog` / `table_reservation` (`restaurant`, `cafe`): hiển thị `PublicMenuCatalogBlock` + `PublicTableReservationWidget`.
3. Nâng cấp `PublicMenuCatalogBlock.jsx`: nhóm món theo `categories` (tabs/sections), hiển thị `description`, badge `isFeatured` ("Nổi bật") và `sold_out` ("Tạm hết").
4. Bổ sung **Giờ hoạt động** tổng quan (từ `availabilities`) và link **Xem đường đi** (Google Maps `https://www.google.com/maps/search/?api=1&query=...`) cho `address` trên `PublicBioPage.jsx`.
5. Cải thiện UX/Performance: tải song song `getPublicBio` và `getPublicWebsiteOverview` bằng `Promise.allSettled`, bổ sung `meta description` động.
6. *(Tùy chọn mở rộng sau)* Bổ sung `CoverImageUrl` cho `Profiles` (cần migration nhỏ) nếu muốn Legacy Bio có ảnh bìa tùy chỉnh.

---

## 8. Đề xuất lộ trình Phase 21 theo thứ tự ưu tiên

- **Group 21.2 – Public Bio Multi-Business Parity (HIGH / CORE):** Trả `businessType` & `enabledModules` trong `GET /api/public/:slug`; cập nhật `PublicBioPage.jsx` hỗ trợ đầy đủ `spa_salon`, `restaurant`, `cafe` ở cả nhánh fallback lẫn Website Builder; nâng cấp `PublicMenuCatalogBlock.jsx` (category grouping, description, featured badge).
- **Group 21.3 – Public Bio UX, Contact Actions & Performance (MEDIUM):** Thêm khối Giờ hoạt động, link Google Maps chỉ đường từ `address`, tối ưu tải song song overview + bio, hoàn thiện empty/loading/error states & SEO meta tags.
- **Group 21.4 – Cover Image & Quick Bio Templates (LOW / OPTIONAL):** Bổ sung ảnh Cover (`CoverImageUrl` trên `Profiles`) và tối ưu onboarding/preview cho Bio.
