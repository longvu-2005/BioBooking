# PHASE 21.3 – PUBLIC BIO FRONTEND EXPERIENCE REPORT

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-21

---

## 1. Files đã sửa / tạo

- **Sửa:**
  - `frontend/src/features/public/PublicBioPage.jsx`
  - `frontend/src/features/public/PublicBioPage.css`
  - `frontend/src/features/public/PublicMenuCatalogBlock.jsx`
  - `docs/DEVELOPMENT_ROADMAP.md`
- **Tạo mới:**
  - `frontend/src/features/website/__tests__/phase21-group3-public-bio.test.mjs`
  - `docs/PHASE_21_GROUP_3_PUBLIC_BIO_FRONTEND_REPORT.md`

---

## 2. UI & Tính năng đã hoàn thành

1. **Business-type-aware & Module-aware Public Bio (`PublicBioPage.jsx`):**
   - Tải song song `getPublicBio(slug)` và `getPublicWebsiteOverview(slug)` bằng `Promise.allSettled`.
   - Bảo toàn 100% nhánh Website Builder: nếu có trang Bio đã xuất bản (`publishedBioPage?.page?.documentJson`), tiếp tục render qua `WebsiteRenderer` (`mode="public"`) kèm thanh điều hướng Landing Pages và truyền thêm `menu` vào `liveData`.
   - Ở nhánh Legacy/Default Bio Fallback: đọc `businessType` và `enabledModules` thực tế từ API (kèm fallback tương thích ngược):
     - **Brand Hero:** Badge loại hình (`Spa / Salon`, `Nhà hàng / Quán ăn`, `Café / Trà sữa`), avatar + fallback chữ cái, mô tả, nút **Gọi điện** (`tel:`), **Zalo**, **Facebook**, **Chỉ đường** (Google Maps search URL khi có `address`), và nút CTA cuộn mượt xuống phần hành động chính.
     - **`service_booking` (`spa_salon`):** Danh sách dịch vụ (có thumbnail nếu `svc.imageUrl` tồn tại, giá, thời lượng) + form chọn ngày/slot/khách hàng. Ẩn hoàn toàn khi module tắt hoặc với cửa hàng `restaurant`/`cafe`.
     - **`menu_catalog` (`restaurant`, `cafe`):** Render `<PublicMenuCatalogBlock />` với dữ liệu từ `bioData.menu` (không gọi trùng API).
     - **`table_reservation` (`restaurant`, `cafe`):** Render `<PublicTableReservationWidget />`.
     - **Giờ hoạt động:** Hiển thị lịch tuần với badge `Hôm nay` và trạng thái `Nghỉ` màu đỏ cho ngày nghỉ (`isDayOff`).
   - **Loading / Empty / Error States:** Loading skeleton (`pub-skeleton`), empty states khi chưa có dịch vụ/thực đơn, và màn hình lỗi rõ ràng khi slug không tồn tại hoặc tài khoản bị khóa.

2. **Nâng cấp `PublicMenuCatalogBlock.jsx`:**
   - Tabs lọc theo danh mục (`Tất cả`, từng `Category`), nhóm món theo danh mục kèm mô tả danh mục.
   - Card món hiển thị ảnh (có `onError` ẩn gọn khi ảnh lỗi), tên món, mô tả (`description`), giá VND, badge **Nổi bật** (`isFeatured`) và badge **Tạm hết** (`availabilityStatus === "sold_out"`).

---

## 3. API Fields đã sử dụng

Từ `GET /api/public/:slug`:
- `businessType`, `enabledModules`
- `profile`: `slug`, `shopName`, `bio`, `avatarUrl`, `address`, `phone`, `zaloUrl`, `facebookUrl`, `themeColor`
- `services`: `id`, `name`, `description`, `price`, `durationMinutes`, `imageUrl`
- `availabilities`: `dayOfWeek`, `startTime`, `endTime`, `slotInterval`, `isDayOff`
- `menu`: `categories` (`id`, `name`, `description`, `sortOrder`), `items` (`id`, `categoryId`, `name`, `description`, `price`, `imageUrl`, `availabilityStatus`, `isFeatured`)
- `reservationOptions`: `settings`, `areas`

---

## 4. Test Cases & Regression

- `node frontend/src/features/website/__tests__/phase21-group3-public-bio.test.mjs`: **7/7 PASS** (`spa_salon` có/tắt booking, `restaurant` có menu multi-category + badges + reservation & tắt reservation, `cafe` thiếu avatar/address, published Website Builder bio, loading skeleton & error state).
- `node frontend/src/features/website/__tests__/phase17-group7-public-website.test.mjs`: **PASS (3/3)**.
- `node frontend/src/features/website/__tests__/phase18-group2-menu-management.test.mjs`: **PASS (5/5)**.
- `node frontend/src/features/website/__tests__/phase18-group4-reservations.test.mjs`: **PASS (4/4)**.
- `npm --prefix frontend run lint` (`oxlint`): **0 warnings, 0 errors (PASS)**.
- `npm --prefix frontend run build` (`vite build`): **PASS**.
- `git diff --check`: **PASS (`0`)**.

---

## 5. Phần chưa hoàn thành / Ngoài phạm vi

- Ảnh Cover (`CoverImageUrl` trên `Profiles`) chưa có trong DB schema hiện tại (thuộc Group tùy chọn sau).
- Chưa chụp ảnh Browser Runtime QA thực tế trên Chrome trong Group này (kiểm thử tổng thể sẽ thực hiện ở bước QA cuối dự án).
