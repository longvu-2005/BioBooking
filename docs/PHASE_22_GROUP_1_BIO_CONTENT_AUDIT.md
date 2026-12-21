# PHASE 22.1 – BIO CONTENT & PRESENTATION AUDIT

> **Phạm vi:** Chỉ đọc và phân tích code + database thực tế (`BioBookingDB`). Không sửa source code, không chạy migration, không thay đổi dữ liệu.

---

## I. Executive Summary

Hệ thống LongBio đã có nền tảng vững chắc gồm **Multi-Store** (Phase 20), **Website Builder + Asset Library** (Phase 12–17, 19), **Multi-Business F&B** (Phase 18) và **Public Bio Multi-Business Fallback** (Phase 21). Tuy nhiên, ở góc độ **Bio Content & Presentation** ("Your Business. Your Bio."):

1. **Core Profile & Social Links:** Mới hỗ trợ `ShopName`, `Slug`, `Bio`, `AvatarUrl`, `Address`, `Phone`, `ZaloUrl`, `FacebookUrl`, `ThemeColor` (`pink|purple|blue|green|orange`). **Thiếu** `CoverImage` (ảnh bìa), `Email` công khai, `Instagram`, `TikTok`, `Website` và `personal_brand` BusinessType.
2. **Avatar & Service Images:** `Profiles.AvatarUrl` và `Services.ImageUrl` hiện chỉ là **nhập URL thủ công** (`NVARCHAR(500)`), chưa tích hợp upload/chọn từ `WebsiteAssets` Asset Library (trong khi `MenuItems` đã tích hợp `AssetId` + `AssetLibraryModal`!).
3. **Gallery / Portfolio:** Đã có `Gallery` component trong Website Builder (`assetIds` tối đa 24 ảnh từ `WebsiteAssets`), nhưng **chưa có** trong Legacy Public Bio và chưa có metadata phân loại (title/description từng ảnh, category/before-after) cho Owner không dùng Builder.
4. **Database Drift Local:** Kiểm tra trực tiếp `BioBookingDB` cho thấy các bảng Phase 18 (`ProfileModules`, `MenuCategories`, `MenuItems`, `RestaurantSettings`, `RestaurantTables`, `TableReservations`) và cột `Profiles.BusinessType` **chưa được migrate** trên DB local hiện tại (`TABLES` chỉ có 10 bảng Phase 10–17).

---

## II. Existing Architecture (Luồng dữ liệu thực tế)

```
SQL Server (BioBookingDB)
  ├── Profiles (Id, AccountId, Slug, ShopName, Bio, AvatarUrl, Address, Phone, ZaloUrl, FacebookUrl, ThemeColor, IsPro [, BusinessType])
  ├── ProfileModules (ProfileId, ModuleKey, IsEnabled) [Migration Phase 18]
  ├── Services (Id, ProfileId, Name, Description, Price, DurationMinutes, ImageUrl, IsActive)
  ├── Availabilities (Id, ProfileId, DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff)
  ├── MenuCategories / MenuItems (AssetId -> WebsiteAssets) [Migration Phase 18]
  ├── RestaurantSettings / RestaurantTables / TableReservations [Migration Phase 18]
  └── WebsiteSites -> WebsitePages (DraftJson / PublishedJson) + WebsiteAssets (StorageAdapter)
        │
        ▼
Backend Express 5 (resolveOwnerProfileContext + X-Profile-Id / publicService by Slug)
  ├── Owner APIs: /api/profiles/*, /api/services/*, /api/menu/*, /api/restaurant/*, /api/website/*
  └── Public APIs: /api/public/:slug, /api/public/:slug/website, /api/public/:slug/pages/:pageSlug, /api/public/:slug/menu, /api/public/assets/:assetId
        │
        ▼
Frontend React 19
  ├── Owner: ProfileManagementPage, ServicesPage, MenuManagementPage, WebsiteBuilderPage (+ AssetLibraryModal)
  └── Public: PublicBioPage (Published WebsiteRenderer OR Legacy BusinessType-aware Fallback) & PublicWebsitePage
```

---

## III. Feature Inventory

| Feature | Database | Backend API | Owner UI | Public UI | Status | Source Files |
|---|---|---|---|---|---|---|
| Store Name, Slug, Bio | `Profiles` (`ShopName`, `Slug`, `Bio`) | `/api/profiles*`, `/api/public/:slug` | `ProfileManagementPage.jsx`, `CreateStoreModal.jsx` | `PublicBioPage.jsx` | **COMPLETED** | `profileService.js`, `publicService.js` |
| Address, Phone, Zalo, Facebook | `Profiles` (`Address`, `Phone`, `ZaloUrl`, `FacebookUrl`) | `/api/profiles*`, `/api/public/:slug` | `ProfileManagementPage.jsx` | `PublicBioPage.jsx` (`tel:`, Maps, links) | **COMPLETED** | `ProfileManagementPage.jsx`, `PublicBioPage.jsx` |
| Avatar / Logo | `Profiles.AvatarUrl` (`NVARCHAR(500)`) | `PUT /api/profiles/:id` (URL string) | Nhập URL thủ công (chưa upload/Asset picker) | `PublicBioPage.jsx` (fallback chữ cái) | **PARTIAL** | `ProfileManagementPage.jsx`, `profileController.js` |
| Cover Image | Chưa có cột trên `Profiles` | Chưa có | Chưa có (chỉ gradient `ThemeColor`) | Gradient banner | **MISSING** | `Profiles` schema, `PublicBioPage.jsx` |
| Email công khai, Instagram, TikTok, Website | Chưa có cột trên `Profiles` | Chưa có | Chưa có | Chưa có | **MISSING** | `Profiles` schema, `profileService.js` |
| BusinessType (`spa_salon`, `restaurant`, `cafe`) | `Profiles.BusinessType` (Phase 18 script) | `businessModules.js`, `profileService.js` | `ProfileManagementPage.jsx` | `PublicBioPage.jsx` | **COMPLETED** *(chưa migrate DB local)* | `businessModules.js`, `phase-18-group1-*.sql` |
| BusinessType `personal_brand` | Chưa có trong `CK_Profiles_BusinessType` | Chưa có trong `BUSINESS_TYPES` | Chưa có | Chưa có | **MISSING** | `businessModules.js` |
| Gallery / Portfolio | `WebsitePages.*Json` (`Gallery.props.assetIds`) + `WebsiteAssets` | `websiteAssetService.js` (`/api/website/assets`) | Chỉ có trong `WebsiteBuilderPage` (`AssetLibraryPanel`) | Chỉ có khi publish Website Builder; **chưa có** ở Legacy Bio | **PARTIAL** | `componentDefinitions.js`, `AssetLibraryModal.jsx` |
| Services (+ Image) | `Services` (`ImageUrl NVARCHAR(500)`) | `/api/services*` | `ServicesPage.jsx` (nhập `imageUrl` thủ công) | `PublicBioPage.jsx`, `ComponentRenderer.jsx` | **PARTIAL** | `serviceService.js`, `ServicesPage.jsx` |
| Menu (Categories, Items, AssetId, Featured, SoldOut) | `MenuCategories`, `MenuItems` (Phase 18 script) | `/api/menu/*`, `/api/public/:slug/menu` | `MenuManagementPage.jsx` (`AssetLibraryModal` upload) | `PublicMenuCatalogBlock.jsx` | **COMPLETED** *(chưa migrate DB local)* | `menuItemService.js`, `MenuItemFormModal.jsx` |
| Business Hours (`Availabilities`) | `Availabilities` | `/api/availabilities`, `/api/public/:slug` | `AvailabilityPage.jsx` | `PublicBioPage.jsx` | **COMPLETED** | `availabilityService.js`, `PublicBioPage.jsx` |
| Bio Customization (Theme, Typography, Layout, Visibility, Order) | `WebsitePages.*Json`, `WebsiteSites.GlobalThemeJson` | `websiteService.js` | Đầy đủ trong `WebsiteBuilderPage` (38+ style props, DnD, Responsive); Legacy chỉ có `themeColor` | `WebsiteRenderer` vs Legacy `THEME_PALETTES` | **COMPLETED** (Builder) / **PARTIAL** (Legacy) | `stylePropertyRegistry.js`, `WebsiteBuilderPage.jsx` |

---

## IV. Business Type Gap Analysis

1. **Spa / Salon (`spa_salon`):**
   - *Đã có:* Services (giá, thời lượng, mô tả), Booking, Weekly Hours, Contact/Maps, Website Builder (`Gallery`, `Pricing`, `Services`, `Booking`).
   - *Còn thiếu:* Upload/chọn ảnh cho Avatar & Service (`ImageUrl` mới là URL tay), Cover Image, và Portfolio/Gallery trên Legacy Bio.
2. **Restaurant (`restaurant`) & Café (`cafe`):**
   - *Đã có:* Menu Categories, Menu Items (ảnh từ `WebsiteAssets`, mô tả, giá, `isFeatured`, `sold_out`), Table Reservation, `PublicMenuCatalogBlock`, `PublicTableReservationWidget`.
   - *Còn thiếu:* Ảnh không gian quán (Cover / Gallery) ở Legacy Bio; migration Phase 18 chưa chạy trên `BioBookingDB` local.
3. **Personal Brand (`personal_brand`):**
   - *Hiện trạng:* **Chưa tồn tại** trong `businessModules.js` và `CK_Profiles_BusinessType`.
   - *Cần bổ sung nếu hỗ trợ:* `personal_brand` trong `BUSINESS_TYPES` (hỗ trợ module `bio_showcase` / `portfolio` / `service_booking` tùy chọn), khối kỹ năng/chuyên môn, liên kết mạng xã hội đầy đủ (`Instagram`, `TikTok`, `Website`, `Email`), và Portfolio grid.

---

## V. Multi-Store Compatibility

- **Đã cô lập tốt:** Mọi bảng `Services`, `Availabilities`, `Bookings`, `MenuCategories`, `MenuItems`, `RestaurantSettings`, `RestaurantTables`, `WebsiteSites`, `WebsitePages`, `WebsiteAssets` đều gắn `ProfileId` (hoặc `SiteId → ProfileId`).
- **Rủi ro cần kiểm soát khi mở rộng Bio Content:**
  1. Nếu cho phép `Profiles.AvatarUrl` / `CoverImage` / `Services` dùng `WebsiteAssets`: một số cửa hàng mới tạo qua `POST /api/profiles` **chưa có `WebsiteSite`** (vì Group 20.2 không tự tạo `WebsiteSite` khi tạo Profile). Nếu dùng `WebsiteAssets`, phải đảm bảo `WebsiteSite` được auto-init an toàn hoặc có `ProfileMedia` / `WebsiteAssets` gắn `SiteId` rõ ràng, và luôn validate cross-site ownership!
  2. Mọi API Bio Content mới bắt buộc đi qua `attachOwnerProfileContext` (`X-Profile-Id` → `resolveOwnerProfileContext`), tuyệt đối không lấy `Profile` đầu tiên theo `AccountId`.

---

## VI. UX & Presentation Gap

1. **Quản lý ảnh chưa đồng nhất:** `MenuItems` dùng `AssetLibraryModal` (upload file trực tiếp), trong khi `ProfileManagementPage` (`AvatarUrl`) và `ServicesPage` (`ImageUrl`) bắt Owner tự dán URL ảnh bên ngoài — rào cản lớn cho người dùng phổ thông.
2. **Legacy Bio vs Website Builder:** Legacy Bio đẹp nhưng cố định 1 layout hero + module; khi Owner thêm Gallery/Cover/Social mới (Instagram/TikTok/Website/Email), cả Legacy Bio lẫn `WebsiteBuilder` (`SocialLinks`, `Contact`, `Gallery`) cần hiển thị đồng nhất.
3. **Preview trước khi lưu:** `ProfileManagementPage` đã có `ProfilePreview` realtime, nhưng chưa có nút mở nhanh Preview cho cả Menu/Gallery; form khách hàng Public Bio còn thiếu `id`/`name` trên 3 input (issue Chrome từ Phase 21.4).

---

## VII. Recommended Implementation Plan

### Group 22.2 – Database & Backend Bio Content Foundation
- **Mục tiêu:** Bổ sung schema & API cho Core Bio mở rộng (`CoverImageUrl`, `PublicEmail`, `InstagramUrl`, `TikTokUrl`, `WebsiteUrl`), hỗ trợ `AvatarAssetId`/`CoverAssetId` (hoặc auto-init `WebsiteSite` an toàn cho Asset upload), bảng/cột Bio Gallery hoặc tái sử dụng `WebsiteAssets` + `ProfileGalleryItems` gắn `ProfileId`, và cân nhắc bổ sung `personal_brand` nếu chốt scope.
- **Files dự kiến:** `database/scripts/phase-22-*.sql`, `profileService.js`, `profileController.js`, `publicService.js`, `businessModules.js`.
- **Acceptance Criteria:** Migration idempotent + rollback an toàn; Multi-Store isolation 100% qua `resolveOwnerProfileContext`; `GET /api/public/:slug` trả đủ field mới tương thích ngược.

### Group 22.3 – Owner Bio Content Management
- **Mục tiêu:** Tích hợp Upload / Asset Library picker cho Avatar, Cover Image, Service Image và Bio Gallery/Portfolio trong Owner Dashboard (`ProfileManagementPage`, `ServicesPage`, tab/section Gallery).
- **Files dự kiến:** `ProfileManagementPage.jsx`, `ServicesPage.jsx`, `AssetLibraryModal.jsx`, `GalleryManagement` component.
- **Acceptance Criteria:** Owner upload trực tiếp ảnh Avatar/Cover/Service/Gallery, sắp xếp thứ tự Gallery, không rò rỉ ảnh giữa các Store khi chuyển `StoreSwitcher`.

### Group 22.4 – Public Bio Presentation
- **Mục tiêu:** Hiển thị Cover Image, Gallery/Portfolio responsive, Social links mở rộng (`Instagram`, `TikTok`, `Website`, `Email`), và đồng bộ `SocialLinks`/`Contact` trong `WebsiteRenderer` + `PublicBioPage.jsx`. Fix `id`/`name` accessibility trên form Public Bio.
- **Acceptance Criteria:** Legacy Bio và Published Website Builder hiển thị đồng nhất thông tin thương hiệu; 0 lỗi console, responsive `375px`–`1440px`.

### Group 22.5 – Integration & Real Browser Verification
- **Mục tiêu:** Kiểm thử tích hợp End-to-End Multi-Store (`spa_salon`, `restaurant`, `cafe`, `personal_brand` nếu có) trên SQL Server thật + Chrome QA + full regression Phase 17–22.

---

## VIII. Priority Matrix

- **P0 (Bắt buộc):**
  1. Chạy/đồng bộ các migration Phase 18 (`BusinessType`, `ProfileModules`, `Menu*`, `Restaurant*`) trên `BioBookingDB` trước hoặc song song Phase 22.2 để tránh lệch schema giữa code và DB thật.
  2. Hỗ trợ Upload/Asset picker cho Avatar, Cover Image và Service Image (loại bỏ phụ thuộc dán URL ngoài).
  3. Bổ sung `CoverImage` + Social Links (`Instagram`, `TikTok`, `Website`, `PublicEmail`) từ DB → API → Owner UI → Public Bio.
- **P1 (Quan trọng):**
  1. Bio Gallery / Portfolio độc lập theo `ProfileId` hiển thị trên cả Legacy Bio và Website Builder.
  2. Sửa `id`/`name` accessibility trên form khách hàng `PublicBioPage.jsx`.
- **P2 (Nâng cao / Có thể làm sau):**
  1. BusinessType `personal_brand` + khối kỹ năng/chuyên môn.
  2. Dynamic SEO OpenGraph tags (`og:title`, `og:image`, `og:description`) nếu cần SSR/edge meta.

---

## IX. Risks & Recommendations

1. **Schema Drift trên `BioBookingDB`:** Cần xác nhận và thực thi các script `phase-18-group1` → `group4` trên `BioBookingDB` trước khi kiểm thử live F&B/Multi-Business.
2. **WebsiteSite prerequisite cho Asset Upload:** Vì `WebsiteAssets` gắn `SiteId`, nếu Owner dùng Asset Library cho Avatar/Cover/Service trước khi mở Website Builder, Backend cần helper `ensureOwnerWebsiteSite(pool, profileId)` idempotent trong transaction để không bị `404 Website Site chưa được khởi tạo`.
3. **Không trùng lặp hệ thống ảnh:** Tái sử dụng `StorageAdapter` + `WebsiteAssets` (đã có magic-bytes, 2MB limit, soft-delete protection), không tạo thêm storage pipeline thứ hai.
