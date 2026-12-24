# PHASE 22.4 – PUBLIC BIO PRESENTATION AUDIT

- **Project:** LongBio / BioBooking
- **Audit Date:** 2026-12-21
- **Files Audited:** `frontend/src/features/public/PublicBioPage.jsx`, `frontend/src/features/public/PublicBioPage.css`, `frontend/src/services/publicService.js`, `frontend/src/features/website/renderer/WebsiteRenderer.jsx`, `frontend/src/features/public/PublicMenuCatalogBlock.jsx`, `frontend/src/features/public/PublicTableReservationWidget.jsx`.

---

## 1. Kiến trúc hai luồng Public Bio hiện tại

1. **Luồng 1 – Published Website Builder (`publishedBioPage?.page?.documentJson`):**
   - `PublicBioPage.jsx` gọi `getPublicWebsiteOverview(slug)` và `getPublicPublishedPage(slug, homeBio.slug)`.
   - Nếu Owner đã publish trang `bio` (hoặc `isHome`), `PublicBioPage` render `<WebsiteRenderer mode="public" liveData={{ profile, services, availabilities, menu, assetsMap }} />`.
   - Nội dung do Owner thiết kế trong Website Builder được giữ nguyên từ `WebsitePages.PublishedJson`, không tự chèn thêm section trùng lặp và không bao giờ lộ Draft.
2. **Luồng 2 – Legacy Bio Fallback (chưa có trang Website Builder được publish):**
   - Render trực tiếp bằng `PublicBioPage.jsx` dựa trên dữ liệu từ `GET /api/public/:slug`.

---

## 2. Dữ liệu Public API (`GET /api/public/:slug`) hiện có

Backend `publicService.js` (`getPublicBioBySlug`) đã trả về đầy đủ:
- `businessType`, `enabledModules` (`spa_salon`, `restaurant`, `cafe`, `personal_brand`)
- `profile`: `slug`, `shopName`, `bio`, `avatarUrl`, `coverImageUrl`, `address`, `phone`, `publicEmail`, `zaloUrl`, `facebookUrl`, `instagramUrl`, `tiktokUrl`, `websiteUrl`, `themeColor`, `isPro`
- `gallery`: mảng các item `isActive = 1` sắp xếp theo `DisplayOrder ASC, CreatedAt ASC` (`id`, `assetId`, `imageUrl`, `caption`, `displayOrder`)
- `services`, `availabilities`, `menu`, `reservationOptions`

---

## 3. Các khoảng trống cần hoàn thiện trên `PublicBioPage.jsx`

1. **Hero / Cover Image:** `pub-banner` mới dùng `palette.grad`, chưa hiển thị `profile.coverImageUrl` và chưa xử lý fallback khi ảnh Cover lỗi.
2. **Media URL Resolution:** `avatarUrl`, `coverImageUrl`, `svc.imageUrl`, `gallery[].imageUrl` dạng `/api/public/assets/<uuid>` cần đi qua `resolveMediaUrl` để hiển thị đúng trên cả dev (`localhost:5173` -> `localhost:5000`) và production.
3. **Gallery Section & Lightbox:** `bioData.gallery` chưa được render trên Legacy Bio Fallback; cần lưới ảnh responsive, hiển thị `caption`, hỗ trợ xem ảnh lớn (lightbox modal, Escape/nút đóng) và tuyệt đối không có nút CRUD/edit/reorder.
4. **Contact & Social Links:** Chưa hiển thị `publicEmail` (`mailto:`), `instagramUrl`, `tiktokUrl`, `websiteUrl`; cần validate `http`/`https` trước khi render link ngoài.
5. **State isolation khi đổi `slug`:** Cần reset `bioData`, `publishedBioPage`, `selectedService`, `confirmedBooking`, `failedAvatarSrc`, `failedCoverSrc` khi `slug` thay đổi để không bao giờ hiển thị nhầm dữ liệu cửa hàng trước.
