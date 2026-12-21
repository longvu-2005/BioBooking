# LONG BIO – MULTI-STORE ARCHITECTURE ASSESSMENT

> **Phạm vi:** Chỉ đọc và phân tích code + database thực tế (`BioBookingDB`). Không sửa code, không tạo/chạy migration, không thay đổi dữ liệu.

---

## 1. Kiến trúc hiện tại

Hệ thống hiện tại vận hành theo mô hình **1 Owner (`Accounts`) = 1 Business Profile (`Profiles`)**:
- **Database (`BioBookingDB`)**: Bảng `dbo.Profiles` có constraint `UQ__Profiles__349DA5A73053DF77` ép **`AccountId` UNIQUE**, khóa cứng quan hệ 1–1 giữa `Accounts` và `Profiles`.
- **Backend**: 11 service/validator sử dụng mẫu `SELECT ... FROM dbo.Profiles WHERE AccountId = @AccountId` và lấy `recordset[0]`, không nhận `profileId` ngữ cảnh cửa hàng đang chọn.
- **Frontend**: `AuthContext` lưu duy nhất 1 object `profile` trong `localStorage` và state; không có `profiles[]`, không có `activeProfileId`, không có Store Switcher trên Dashboard/Header/Sidebar.

---

## 2. Quan hệ User – Profile – Website – Business Data

| Entity / Bảng | Khóa cha trực tiếp | Quan hệ hiện tại | Độc lập theo cửa hàng (`ProfileId`)? |
|---|---|---|---|
| `Accounts` (Owner) | — | Root tài khoản | — |
| `Profiles` | `AccountId` → `Accounts.Id` | **1–1** (do `UQ` trên `AccountId`) | Đây là entity Cửa hàng; `Slug` UNIQUE toàn cục |
| `ProfileModules` | `ProfileId` → `Profiles.Id` | 1–N theo `ProfileId` | Độc lập theo `ProfileId` |
| `Services` | `ProfileId` → `Profiles.Id` | 1–N (`UQ (Id, ProfileId)`) | Độc lập theo `ProfileId` |
| `Availabilities` | `ProfileId` → `Profiles.Id` | 1–N (`UQ (ProfileId, DayOfWeek)`) | Độc lập theo `ProfileId` |
| `Bookings` | `ProfileId`, `(ProfileId, ServiceId)` | 1–N (composite FK) | Độc lập theo `ProfileId` |
| `MenuCategories` | `ProfileId` → `Profiles.Id` | 1–N (`UQ (ProfileId, Id)`) | Độc lập theo `ProfileId` |
| `MenuItems` | `ProfileId`, `(ProfileId, CategoryId)` | 1–N (composite FK) | Độc lập theo `ProfileId` |
| `RestaurantSettings` | `ProfileId` → `Profiles.Id` | 1–1 theo `ProfileId` | Độc lập theo `ProfileId` |
| `RestaurantTables` | `ProfileId` → `Profiles.Id` | 1–N (`UQ (ProfileId, TableCode)`) | Độc lập theo `ProfileId` |
| `TableReservations` & `TableReservationTables` | `ProfileId` & composite FK | 1–N (composite FK) | Độc lập theo `ProfileId` |
| `WebsiteSites` | `ProfileId` → `Profiles.Id` | **1–1** (`UQ_WebsiteSites_ProfileId`) | Độc lập theo `ProfileId` |
| `WebsitePages` | `SiteId` → `WebsiteSites.Id` | 1–N theo `SiteId` | Độc lập theo `SiteId` → `ProfileId` |
| `WebsitePageVersions` | `PageId` → `WebsitePages.Id`, `CreatedBy` → `Accounts.Id` | 1–N | Độc lập theo `PageId` (audit theo `CreatedBy`) |
| `WebsiteAssets` | `SiteId` → `WebsiteSites.Id` | 1–N | Độc lập theo `SiteId` → `ProfileId` |
| `Notifications` (dynamic) | Tổng hợp từ `Bookings` / `TableReservations` | Động theo `ProfileId` | Hiện service chỉ lấy 1 `ProfileId` đầu tiên |
| `Dashboard / Reports` | Tổng hợp theo `ProfileId` | Động theo `ProfileId` | Hiện service chỉ lấy 1 `ProfileId` đầu tiên |
| `Trial / Subscription` | `Profiles.IsPro` (`bit`) | Chưa có cột Trial trên `Accounts` | **Rủi ro**: `IsPro` đang nằm trên `Profiles` thay vì `Accounts` |

---

## 3. Danh sách bảng / API / Frontend Component đang giới hạn một cửa hàng

### A. Database
- `dbo.Profiles`: `UQ__Profiles__349DA5A73053DF77` (`UNIQUE (AccountId)`).

### B. Backend (`WHERE AccountId = @AccountId` lấy 1 dòng duy nhất)
- `authService.js` (`getProfileByAccountId` trả 1 `profile` duy nhất cho `login` / `getMe`).
- `profileService.js` (`createProfile` chặn tạo Profile thứ 2; `GET /me`, `PUT /me`, `PATCH /me/modules` chỉ xử lý 1 profile; thiếu `GET /api/profiles` liệt kê cửa hàng).
- `dashboardService.js`, `serviceService.js`, `availabilityService.js`, `bookingService.js`, `notificationService.js`.
- `websiteService.js`, `websiteAssetService.js`, `websiteAiService.js`.
- `menuValidator.js` (`getOwnerMenuContext`) và `restaurantValidator.js` (`getOwnerRestaurantContext`).

### C. Frontend
- `AuthContext.jsx`: lưu 1 `profile` duy nhất trong `localStorage("profile")`, chưa có `profiles[]` và `activeProfileId`.
- `OnboardingPage.jsx` & `ProfileManagementPage.jsx`: chỉ tạo/sửa 1 profile đầu tiên, chưa có UI tạo cửa hàng mới sau onboarding.
- `Header.jsx` & `Sidebar.jsx` & `DashboardLayout.jsx`: chưa có Store Switcher, key `notif_seen_${user?.id}` trong `Header.jsx` chưa tách theo `profileId`.
- `api.js`: chưa gửi `X-Profile-Id` (hoặc route param) cho request nghiệp vụ đang chọn.

---

## 4. Danh sách thành phần ĐÃ hỗ trợ nhiều cửa hàng (Multi-Store Ready ở tầng dữ liệu)

- **Public APIs (`publicRoutes.js`, `publicController.js`, `publicService.js`)**: Phân giải hoàn toàn theo `Profiles.Slug` (`UQ` trên `Slug`) — mỗi cửa hàng có `/public/:slug`, `/public/:slug/website`, `/public/:slug/menu`, `/public/:slug/bookings`, `/public/:slug/reservations` độc lập.
- **Tất cả bảng nghiệp vụ Phase 11–18**: Đều cô lập theo `ProfileId` hoặc `SiteId` (có composite FK bảo vệ cross-profile ở `Bookings`, `MenuItems`, `TableReservationTables`).
- **Website Builder & AI Website Assistant**: Cô lập theo `SiteId` → `ProfileId`; `aiConversationStore` khóa theo `(accountId, profileId, pageId)`.

---

## 5. Các lỗi Ownership / Isolation tiềm ẩn khi lên Multi-Store

1. **IDOR / Cross-Store Mixing nếu client gửi `profileId` không kiểm tra `AccountId`**: Khi bỏ `UQ(AccountId)`, mọi helper `resolveActiveOwnerProfile(pool, accountId, userRole, requestedProfileId)` bắt buộc phải query `WHERE Id = @ProfileId AND AccountId = @AccountId`, trả `403`/`404` nếu không khớp.
2. **Stale Data trên Frontend khi đổi cửa hàng**: Nếu giữ cùng component instance khi đổi `activeProfileId` (`DashboardPage`, `ServicesPage`, `MenuManagementPage`, `WebsiteBuilderPage`, `AiAssistantPanel`), dữ liệu hoặc `AiProposal` của cửa hàng A có thể hiển thị trên cửa hàng B nếu không reset state / remount theo `activeProfileId`.
3. **Notification badge dùng chung `localStorage` (`notif_seen_${user?.id}`)**: Sẽ đánh dấu đã đọc chéo giữa cửa hàng A và cửa hàng B nếu không đổi key thành `notif_seen_${user?.id}_${profile?.id}`.
4. **Trial / Pro gắn trên `Profiles.IsPro`**: Nếu giữ `IsPro` hoặc gắn Trial trên `Profiles`, 1 Owner tạo 10 cửa hàng có thể nhận 10 lần Trial miễn phí.

---

## 6. Những thay đổi kiến trúc cần thiết

1. **Database**:
   - Gỡ bỏ `UNIQUE` constraint trên `dbo.Profiles(AccountId)` (`UQ__Profiles__349DA5A73053DF77`), thay bằng non-unique index `IX_Profiles_AccountId` để tối ưu query danh sách cửa hàng theo Owner.
   - Giữ `UQ` trên `Profiles(Slug)` và `WebsiteSites(ProfileId)` (1 cửa hàng = 1 Site = 1 Slug công khai).
   - Quy hoạch `IsPro` / `Trial` về `Accounts` (hoặc bảng `Subscriptions` gắn `AccountId`) khi triển khai Billing sau này.
2. **Backend**:
   - Tạo helper tập trung `resolveOwnerProfileContext(pool, accountId, userRole, requestedProfileId)`:
     - Nếu có `X-Profile-Id` (hoặc param/query `profileId`): kiểm tra UUID hợp lệ và `WHERE Id = @ProfileId AND AccountId = @AccountId` (không khớp → `404`/`403`).
     - Nếu không truyền `requestedProfileId`: lấy cửa hàng đầu tiên (`ORDER BY CreatedAt ASC, Id ASC`) để giữ tương thích ngược 100% với client/test cũ.
   - Bổ sung API: `GET /api/profiles` (danh sách cửa hàng của Owner), `POST /api/profiles` (cho phép tạo thêm cửa hàng mới), `GET/PUT /api/profiles/:profileId`, `PATCH /api/profiles/:profileId/modules`.
   - Cập nhật 11 service/validator sử dụng `resolveOwnerProfileContext(..., req.headers["x-profile-id"])`.
3. **Frontend**:
   - Mở rộng `AuthContext`: `profiles[]`, `activeProfileId`, `activeProfile`, `switchProfile(profileId)`.
   - `api.js`: tự động đính kèm header `X-Profile-Id: activeProfileId` cho mọi API `/api/*` (trừ `/auth`, `/public`).
   - `Header.jsx` / `Sidebar.jsx`: thêm **Store Switcher** + nút **"Tạo cửa hàng mới"**; remount `<Outlet key={activeProfileId} />` trong `DashboardLayout.jsx` khi đổi cửa hàng để triệt tiêu 100% stale state!

---

## 7. Đánh giá khả năng tương thích với Phase 11–19

- **Phase 11 (Booking Engine)**: Tương thích hoàn toàn vì `Services`, `Availabilities`, `Bookings` đã dùng `ProfileId` + composite FK `UQ_Services_Id_Profile`.
- **Phase 12–17 (Website Builder)**: Tương thích hoàn toàn vì `WebsiteSites` gắn `ProfileId`, mọi tài nguyên gắn `SiteId`. Chỉ cần `websiteService` / `websiteAssetService` nhận `activeProfileId`.
- **Phase 18 (Multi-Business F&B)**: Tương thích hoàn toàn vì `BusinessType` và `ProfileModules` đã gắn trên `Profiles` (mỗi cửa hàng có thể chọn loại hình riêng: cửa hàng A là Spa, cửa hàng B là Nhà hàng!).
- **Phase 19 (AI Website Assistant)**: Tương thích hoàn toàn vì `aiConversationStore` đã khóa theo `(accountId, profileId, pageId)`.

---

## 8. Đề xuất Roadmap triển khai theo từng Group nhỏ (Phase 20 – Multi-Store)

- **Group 20.1 – Database Migration & Central Profile Resolver**: Gỡ `UQ(AccountId)` trên `dbo.Profiles`, thêm `IX_Profiles_AccountId`, viết `resolveOwnerProfileContext` hỗ trợ `X-Profile-Id` + backward compatibility.
- **Group 20.2 – Profile Management Multi-Store APIs**: `GET /api/profiles`, tạo nhiều cửa hàng (`POST /api/profiles`), cập nhật theo `:profileId`, giữ `/me` tương thích ngược.
- **Group 20.3 – Service Layer Propagation**: Cập nhật toàn bộ 11 service/validator (`dashboard`, `service`, `availability`, `booking`, `menu`, `restaurant`, `tableReservation`, `notification`, `website`, `websiteAsset`, `websiteAi`) đọc `req.profileId` / `X-Profile-Id`.
- **Group 20.4 – Frontend Store Switcher & Isolation**: Cập nhật `AuthContext` (`profiles`, `activeProfileId`), `api.js` interceptor (`X-Profile-Id`), Store Switcher trong `Header`, `<Outlet key={activeProfileId} />` trong `DashboardLayout`, tạo cửa hàng mới, `notif_seen_${userId}_${profileId}`.
- **Group 20.5 – Cross-Store Isolation Tests & Regression**: Test isolation chéo giữa Store A và Store B trên toàn bộ Phase 11–19 + SQL Server + Browser QA.

---

## 9. Phân loại mức độ ưu tiên

- **BLOCKER (Phải xử lý trước khi hỗ trợ Multi-Store)**:
  1. Constraint `UQ__Profiles__349DA5A73053DF77` trên `dbo.Profiles(AccountId)` đang chặn ở tầng DB.
  2. `profileService.createProfile` và 11 backend services query `WHERE AccountId = @AccountId` lấy `recordset[0]`.
  3. `AuthContext` & `api.js` chưa quản lý `activeProfileId` / `X-Profile-Id`.
- **HIGH (Có thể gây sai dữ liệu hoặc lỗi nghiệp vụ)**:
  1. Không reset/remount Dashboard & Website Builder state khi đổi cửa hàng (`<Outlet key={activeProfileId} />`).
  2. Kiểm tra chặt quyền sở hữu `WHERE Id = @ProfileId AND AccountId = @AccountId` cho mọi request có `X-Profile-Id` để chống IDOR.
  3. `Profiles.IsPro` / Trial nếu gắn vào `Profile` sẽ tạo lỗ hổng nhận nhiều Trial trên 1 Owner.
- **MEDIUM (Cần hoàn thiện để trải nghiệm tốt)**:
  1. Tách key `notif_seen_${user?.id}_${profile?.id}` trong `Header.jsx`.
  2. UX chuyển cửa hàng mượt mà, lưu `activeProfileId` vào `localStorage`, xử lý khi đang ở `/dashboard/website/builder/:pageId` của cửa hàng A mà đổi sang cửa hàng B (điều hướng về `/dashboard/website/pages`).
- **LOW (Cải thiện sau)**:
  1. Thống kê tổng hợp đa cửa hàng (Multi-Store Overview) trên Dashboard tổng nếu Owner muốn xem doanh thu/lịch hẹn gộp.
