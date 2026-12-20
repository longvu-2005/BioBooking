# LONG BIO – MULTI-BUSINESS PLATFORM ARCHITECTURE ANALYSIS

**Dự án:** LongBio / BioBooking (`D:\VIỆC LÀM\BioBooking`)
**Phạm vi:** Phân tích kiến trúc & đề xuất mở rộng nền tảng SaaS đa ngành (Spa/Salon, Nhà hàng/Quán ăn, Café/Trà sữa, và các ngành mở rộng tương lai).
**Nguyên tắc:** Tài liệu phân tích thuần túy — **không chỉnh sửa source code, không tạo/chạy migration, không thay đổi database**, bảo toàn toàn bộ nghiệp vụ Phase 11–17.

---

## 1. Current Architecture Assessment

### 1.1. Database hiện tại (10 bảng trên SQL Server 2022 Express – `BioBookingDB`)

1. **Nhóm Core & Spa/Salon hiện hữu (6 bảng):**
   - `dbo.Accounts`: `Id` (PK, `UniqueIdentifier`), thông tin đăng nhập, `Role` (`owner` / `admin`), `IsActive`, `SessionVersion` (Phase 10).
   - `dbo.Profiles`: `Id` (PK), `AccountId` (UQ, FK -> `Accounts.Id`), `Slug` (UQ), `ShopName`, `Bio`, `AvatarUrl`, `Address`, `Phone`, `ZaloUrl`, `FacebookUrl`, `ThemeColor`, `IsPro`, `CreatedAt`. **Chưa có cột phân loại ngành (`BusinessType`) hoặc cấu hình module.**
   - `dbo.Services`: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `Name`, `Description`, `Price`, `DurationMinutes`, `ImageUrl`, `IsActive`.
   - `dbo.Availabilities`: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `DayOfWeek` (`0..6`), `StartTime`, `EndTime`, `SlotInterval`, `IsDayOff`.
   - `dbo.Bookings`: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `ServiceId` (FK -> `Services.Id`), `CustomerName`, `CustomerPhone`, `CustomerNote`, `BookingDate`, `StartTime`, `TotalPrice`, `DurationMinutes`, `Status` (`pending`, `confirmed`, `completed`, `cancelled`), `CreatedAt`.
   - *(Lưu ý kiểm chứng từ code: Không tồn tại bảng `dbo.Notifications`; `notificationService.js` truy vấn động `TOP 15` từ `dbo.Bookings INNER JOIN dbo.Services`.)*
2. **Nhóm Hybrid Website Builder (4 bảng Phase 12):**
   - `dbo.WebsiteSites`: `Id` (PK), `ProfileId` (UQ, FK -> `Profiles.Id`), `SiteName`, `GlobalThemeJson`, `Status` (`draft` | `published`), `CreatedAt`, `UpdatedAt`.
   - `dbo.WebsitePages`: `Id` (PK), `SiteId` (FK -> `WebsiteSites.Id`), `PageType` (`bio` | `landing`), `Name`, `Slug`, `SeoDescription`, `IsHome`, `DraftJson`, `PublishedJson`, `DraftVersion`, `PublishedVersion`, `IsPublished`, `CreatedAt`, `UpdatedAt`, `PublishedAt` (kèm `UX_WebsitePages_Site_Bio`, `UX_WebsitePages_Site_Home`, `CK_WebsitePages_Home_Bio`, `CK_WebsitePages_PublishedStateConsistency`).
   - `dbo.WebsitePageVersions`: `Id` (PK), `PageId` (FK -> `WebsitePages.Id`), `VersionNumber`, `DocumentJson`, `Note`, `CreatedAt`, `CreatedBy` (FK -> `Accounts.Id`), `UQ_WebsitePageVersions_Page_Ver`.
   - `dbo.WebsiteAssets`: `Id` (PK), `SiteId` (FK -> `WebsiteSites.Id`), `FileName`, `MimeType`, `FileSize`, `StorageKey`, `PublicUrl`, `IsDeleted`, `CreatedAt`, `DeletedAt`.

### 1.2. Đánh giá mức độ phụ thuộc Spa/Salon

| Tầng | Thành phần tái sử dụng được ngay (Business-Agnostic) | Thành phần đang gắn chặt với Spa/Salon |
|---|---|---|
| **Database** | `Accounts`, `Profiles`, `Availabilities` (giờ mở cửa theo thứ), `WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets`. | `Services` (`DurationMinutes`), `Bookings` (bắt buộc `ServiceId`, không có `PartySize`/`TableId`/`ApprovalMode`). |
| **Backend** | `authService`, `profileService`, `adminService`, `websiteService`, `websiteAssetService`, `LocalStorageAdapter`, `documentValidator`, `errorHandler`, `authMiddleware`. | `bookingService.js` (1 slot/toàn shop theo `ServiceId` + `DurationMinutes`, luôn insert `'pending'`), `dashboardService.js` (`activeServicesCount`, `Bookings JOIN Services`), `notificationService.js` (`Bookings JOIN Services`), `publicService.js` (`getPublicBioBySlug`, `getPublicPublishedPageBySlug` luôn query `Services`). |
| **Frontend** | `AuthLayout`, `DashboardLayout`, `ProfileManagementPage`, `SettingsPage`, `AdminDashboardPage`, `WebsitePagesPage`, `WebsiteBuilderPage`, `WebsiteRenderer`, `PublicWebsitePage`, `useViewportDevice`, toàn bộ Design/History/DnD engines. | `Sidebar.jsx` (hardcode menu `Dịch vụ`, `Lịch hẹn`, `FiScissors`), `ServicesPage.jsx`, `BookingsPage.jsx`, `AvailabilityPage.jsx`, `DashboardPage.jsx`/`StatCards.jsx`, `PublicBioPage.jsx`, `PublicBookingWidget.jsx`, `ComponentRegistry` (`Services`, `Booking`). |

### 1.3. Bảo vệ Test & Tài liệu hiện hữu (Phase 11–17)

- **Các regression test bắt buộc bảo vệ:**
  - Phase 11 Booking Engine (`test-phase11-booking-unit.js`, SQL Server concurrency tests).
  - Phase 12–15 Website Builder, DnD, Design System, Responsive (`14` test files).
  - Phase 16 Templates & Assets (`7` test files, trong đó `test-phase16-group2-apis.mjs` cần SQL Server thật).
  - Phase 17 Save/Publish/Unpublish/History/Restore/Public Website (`7` test files).
- **Giới hạn đã ghi nhận trước đây:**
  - `test-phase16-group2-apis.mjs` và concurrency SQL Server thật cho Phase 17 chưa chạy trong sandbox offline (`localhost:1433` `ETIMEDOUT`).
  - Browser Runtime QA tổng thể Phase 13–17 chưa chạy trên Chrome QA.

---

## 2. Existing Business Capabilities

Hệ thống hiện có đầy đủ năng lực cho **mô hình 1 (Spa / Salon / Dịch vụ theo giờ)**:
- **Auth & Multi-tenant Owner Isolation:** JWT + `SessionVersion` + `req.user.id -> Profiles.Id` (chống cross-shop).
- **Service & Availability Management:** CRUD dịch vụ (`Price`, `DurationMinutes`, `IsActive`), cấu hình lịch làm việc 7 ngày (`StartTime`, `EndTime`, `SlotInterval`, `IsDayOff`).
- **Booking Engine (Phase 11):** `SERIALIZABLE` + `UPDLOCK, HOLDLOCK` trên `Profiles` và `Bookings`, timezone `Asia/Ho_Chi_Minh`, state machine `pending -> confirmed/cancelled`, `confirmed -> completed/cancelled`, chặn `completed` trước giờ kết thúc dự kiến, `409` conflict handling.
- **Hybrid Website Builder (Phase 12–17):** 14 component types, Drag & Drop, Undo/Redo, Design System (38 properties), Responsive Visibility, System Templates, Asset Upload/Management (`StorageAdapter`), Draft/Publish/Unpublish, Version History/Restore, và Public Website (`/public/:slug`, `/public/:slug/:pageSlug`).

---

## 3. Multi-Business Architecture Proposal

### 3.1. Phân tích 3 phương án

1. **Phương án 1 – Một cửa hàng chỉ có một loại hình chính (`Single Business Type`):**
   - Mỗi `Profile` chọn 1 `BusinessType` (`spa_salon`, `restaurant`, `cafe`, ...).
   - *Ưu điểm:* UI/UX gọn, onboarding đơn giản, ít xung đột nghiệp vụ.
   - *Nhược điểm:* Nếu một tiệm Café kết hợp Workshop hoặc Spa có bán đồ uống/combo sẽ bị bó cứng nếu hardcode `if/else` theo `BusinessType`.
2. **Phương án 2 – Một cửa hàng kích hoạt tự do nhiều loại hình (`Multi-Module Toggle`):**
   - *Ưu điểm:* Linh hoạt tối đa.
   - *Nhược điểm:* Dashboard & Public Page dễ rối với chủ quán nhỏ, tăng độ phức tạp điều hướng và validate nếu không có cấu hình mặc định theo ngành.
3. **Phương án 3 – Core Platform dùng chung + Business Modules theo `PrimaryBusinessType` & `ProfileModules` (KHUYẾN NGHỊ):**
   - Mỗi `Profile` có `BusinessType` chính (`spa_salon` mặc định cho dữ liệu cũ, `restaurant`, `cafe`, ...) để xác định **Preset giao diện, thuật ngữ, template gợi ý và module mặc định**, đồng thời quản lý quyền bật/tắt module qua bảng/cấu hình `ProfileModules` (`service_booking`, `menu_catalog`, `table_reservation`).
   - **Lý do chọn:** Tách biệt sạch Core Platform và Domain Modules; giữ nguyên 100% Spa/Salon đang chạy (`spa_salon` bật `service_booking`), cho phép Nhà hàng/Café dùng đúng nghiệp vụ Menu + Bàn + Đặt bàn mà không ép món ăn vào `Services`, và sẵn sàng mở rộng ngành mới chỉ bằng việc đăng ký Module mới.

### 3.2. Phân tách Core Platform vs Business Modules

```text
+-------------------------------------------------------------------+
|                         CORE PLATFORM                             |
| - Accounts & Auth (JWT, SessionVersion, RBAC)                     |
| - Profiles & BusinessConfig (BusinessType, EnabledModules)        |
| - Website Builder & Public Website (Sites/Pages/Versions/Assets)  |
| - Availabilities (Opening hours per weekday)                      |
| - Common Notification Feed & Dashboard Aggregator                 |
| - Shared StorageAdapter & Error/Security Middlewares              |
+---------------------------------+---------------------------------+
                                  |
        +-------------------------+-------------------------+
        v                         v                         v
+--------------------+  +--------------------+  +--------------------+
| SERVICE & APPT     |  | RESTAURANT MENU    |  | TABLE & RESERVATION|
| MODULE (Spa/Salon) |  | MODULE (F&B)       |  | MODULE (F&B)       |
| - Services         |  | - MenuCategories   |  | - DiningAreas/Tables|
| - Slot Engine      |  | - MenuItems        |  | - TableReservations|
| - Bookings (P11)   |  | - Availability/Sort|  | - Auto/Manual Appr |
+--------------------+  +--------------------+  +--------------------+
```

---

## 4. Restaurant Business Workflow

### 4.1. Menu Management (Nhà hàng & Café / Trà sữa)
- **Menu Categories:** Tên danh mục, mô tả ngắn, thứ tự hiển thị (`SortOrder`), trạng thái (`IsActive`).
- **Menu Items:** Thuộc `CategoryId` & `ProfileId`, gồm Tên món (`Name`), Mô tả (`Description`), Giá (`Price`), Ảnh (`AssetId` tham chiếu `WebsiteAssets` hoặc URL an toàn), Tag/Badge (`Signature`, `BestSeller`, `Spicy` - tùy chọn), Trạng thái bán (`available` | `sold_out` | `hidden`), Thứ tự (`SortOrder`).
- Hiển thị trực tiếp trên Public Website thông qua Component mới `MenuCatalog` (hoặc `MenuSection`) mà không đụng bảng `dbo.Services`.

### 4.2. Table Management
- **Khu vực (`DiningAreas` - tùy chọn/mở rộng) hoặc thuộc tính `AreaName` trên bàn:** VD: *Tầng 1, Sân vườn, Phòng VIP*.
- **Bàn (`RestaurantTables`):** `TableCode` / `TableName` (VD: `B01`, `VIP-02`), `AreaName`, `Capacity` (sức chứa tối đa, >= 1), `MinCapacity` (tùy chọn), `Status` (`active` | `maintenance` | `inactive`), `AllowCombine` (`BIT` — cho phép ghép bàn khi khách đoàn lớn).
- **Ghép bàn (Table Combining):** Khi nhóm khách (`PartySize`) lớn hơn sức chứa 1 bàn đơn, hệ thống (hoặc chủ quán khi duyệt) có thể gán nhiều bàn có `AllowCombine = 1` trong cùng `TableReservationTables` sao cho `SUM(Capacity) >= PartySize`.

### 4.3. Table Reservation & Approval Settings
- **Thông tin đặt bàn:** `CustomerName`, `CustomerPhone`, `ReservationDate`, `ArrivalTime`, `DurationMinutes` (mặc định cấu hình quán, VD: 90 hoặc 120 phút), `PartySize` (số người >= 1), `AreaPreference` (tùy chọn), `CustomerNote`, `SpecialRequests` (ghế trẻ em, sinh nhật, ít đá/không hành...).
- **Trạng thái đặt bàn:** `pending` → `confirmed` / `rejected` / `cancelled`; `confirmed` → `seated` / `completed` / `no_show` / `cancelled`.
- **Cấu hình duyệt (`ReservationApprovalMode` trong `RestaurantSettings`):**
  1. **`AUTO_APPROVE`:**
     - Backend mở `sql.Transaction(SERIALIZABLE)` + khóa `dbo.Profiles WITH (UPDLOCK, HOLDLOCK)`.
     - Kiểm tra ngày/giờ đến nằm trong `Availabilities` (không phải `IsDayOff`, hợp lệ theo giờ mở/đóng).
     - Truy vấn các bàn `active` và các `TableReservations` đang chiếm bàn (`Status IN ('pending', 'confirmed', 'seated')`) có khoảng thời gian `[ArrivalTime, ArrivalTime + DurationMinutes)` giao nhau với yêu cầu mới.
     - Tìm 1 bàn trống có `Capacity >= PartySize` (ưu tiên `Capacity` nhỏ nhất vừa đủ — best-fit), hoặc tổ hợp bàn `AllowCombine = 1` có tổng `Capacity >= PartySize` (nếu bật ghép bàn).
     - **Đủ bàn & sức chứa:** Insert reservation với `Status = 'confirmed'` và insert `TableReservationTables` gán bàn ngay trong cùng transaction.
     - **Không đủ bàn/sức chứa:** Từ chối ngay (HTTP `409 CAPACITY_EXHAUSTED` / `NO_TABLE_AVAILABLE`), **không** tạo bản ghi `confirmed`.
  2. **`MANUAL_APPROVAL`:**
     - Backend vẫn kiểm tra ngày/giờ mở cửa và tổng sức chứa lý thuyết tối đa của quán (`PartySize <= MaxBookableCapacity`), sau đó tạo reservation ở `Status = 'pending'` (chưa khóa cứng bàn hoặc giữ bàn tạm theo chính sách quán).
     - Chủ quán vào Dashboard xem yêu cầu `pending`, chọn bàn (`tableIds[]`) và bấm **Xác nhận** (`confirmed`) — lúc này Backend khóa transaction kiểm tra trùng bàn/sức chứa trước khi chuyển `confirmed` — hoặc **Từ chối** (`rejected`) kèm lý do.
     - Notification feed & trạng thái tra cứu thông báo kết quả cho khách/chủ quán.

### 4.4. Chống đặt trùng bàn & vượt sức chứa khi đồng thời (Concurrency Control)
- Tuyệt đối không dựa vào kiểm tra ở Frontend.
- Mọi thao tác **tạo đặt bàn `AUTO_APPROVE`** và **duyệt/gán bàn `MANUAL_APPROVAL`** phải chạy trong `sql.Transaction(ISOLATION_LEVEL.SERIALIZABLE)` với thứ tự khóa cố định:
  1. `SELECT Id FROM dbo.Profiles WITH (UPDLOCK, HOLDLOCK) WHERE Id = @ProfileId` (tuần tự hóa theo từng cửa hàng, tránh deadlock chéo).
  2. `SELECT ... FROM dbo.RestaurantTables WITH (UPDLOCK, HOLDLOCK) WHERE ProfileId = @ProfileId AND Status = 'active'`.
  3. `SELECT ... FROM dbo.TableReservations r INNER JOIN dbo.TableReservationTables rt ... WITH (UPDLOCK, HOLDLOCK) WHERE r.ProfileId = @ProfileId AND r.ReservationDate = @Date AND r.Status IN ('confirmed', 'seated')` (và `'pending'` nếu giữ chỗ trước).
  4. Kiểm tra overlap thời gian (`reqStart < existEnd && reqEnd > existStart`) và tổng sức chứa thực tế của các bàn chưa bị chiếm.
  5. Insert/Update trong cùng transaction rồi `COMMIT`; nếu xung đột hoặc hết chỗ trả `409`.

---

## 5. Database Design Proposal

### 5.1. Mở rộng bảng hiện có (Additive, Backward-Compatible)
- **`dbo.Profiles`** (thêm cột có giá trị mặc định để 100% profile cũ không lỗi):
  - `BusinessType VARCHAR(30) NOT NULL DEFAULT 'spa_salon'` (`'spa_salon' | 'restaurant' | 'cafe' | ...`)
  - `EnabledModules NVARCHAR(500) NULL` (JSON array hoặc dùng bảng riêng `dbo.ProfileModules (ProfileId, ModuleKey, IsEnabled)`).

### 5.2. Bảng mới cho Restaurant / Café Module
1. **`dbo.RestaurantSettings`**: `ProfileId` (PK/FK -> `Profiles.Id`), `ApprovalMode` (`'AUTO_APPROVE' | 'MANUAL_APPROVAL'`, default `'MANUAL_APPROVAL'`), `DefaultDiningMinutes` (`INT DEFAULT 90`), `AllowTableCombine` (`BIT DEFAULT 1`), `MaxPartySize` (`INT DEFAULT 20`), `UpdatedAt`.
2. **`dbo.MenuCategories`**: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `Name`, `Description`, `SortOrder`, `IsActive`, `CreatedAt`, `UpdatedAt`.
3. **`dbo.MenuItems`**: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `CategoryId` (FK -> `MenuCategories.Id`), `Name`, `Description`, `Price` (`INT`), `AssetId` (FK nullable -> `WebsiteAssets.Id`), `AvailabilityStatus` (`'available' | 'sold_out' | 'hidden'`), `SortOrder`, `IsFeatured` (`BIT DEFAULT 0`), `CreatedAt`, `UpdatedAt`.
4. **`dbo.RestaurantTables`**: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `TableCode` (`NVARCHAR(30)`), `TableName` (`NVARCHAR(100)`), `AreaName` (`NVARCHAR(100)`), `Capacity` (`INT`), `AllowCombine` (`BIT DEFAULT 1`), `Status` (`'active' | 'maintenance' | 'inactive'`), `SortOrder`, `CreatedAt`, `UQ (ProfileId, TableCode)`.
5. **`dbo.TableReservations`**: `Id` (PK), `ProfileId` (FK -> `Profiles.Id`), `CustomerName`, `CustomerPhone`, `ReservationDate` (`DATE`), `ArrivalTime` (`TIME`), `DurationMinutes` (`INT`), `PartySize` (`INT`), `AreaPreference` (`NVARCHAR(100) NULL`), `CustomerNote` (`NVARCHAR(1000) NULL`), `SpecialRequests` (`NVARCHAR(500) NULL`), `Status` (`'pending' | 'confirmed' | 'rejected' | 'seated' | 'completed' | 'cancelled' | 'no_show'`), `RejectionReason` (`NVARCHAR(300) NULL`), `CreatedAt`, `UpdatedAt`.
6. **`dbo.TableReservationTables`** (Bảng nối N-N hỗ trợ cả 1 bàn và ghép nhiều bàn): `ReservationId` (FK -> `TableReservations.Id`), `TableId` (FK -> `RestaurantTables.Id`), `PK (ReservationId, TableId)`.

---

## 6. API Design Proposal

### 6.1. Core Profile / Business Type
- `PATCH /api/profiles/me`: mở rộng tùy chọn cập nhật `businessType` (có kiểm soát) / `enabledModules`.

### 6.2. Owner Restaurant & Café APIs (Prefix mới, không đụng `/api/services` & `/api/bookings`)
- **Menu:**
  - `GET / POST / PUT / DELETE /api/menu/categories`
  - `GET / POST / PUT / PATCH / DELETE /api/menu/items` (hỗ trợ toggle nhanh `sold_out`)
- **Tables & Settings:**
  - `GET / PUT /api/restaurant/settings` (`approvalMode`, `defaultDiningMinutes`, `allowTableCombine`)
  - `GET / POST / PUT / PATCH / DELETE /api/restaurant/tables`
- **Reservations:**
  - `GET /api/reservations?status=&date=&search=`
  - `PATCH /api/reservations/:id/status` (hỗ trợ `confirmed` kèm `tableIds[]`, `rejected` kèm `reason`, `seated`, `completed`, `cancelled`, `no_show` với optimistic check `expectedStatus`).

### 6.3. Public F&B APIs (Prefix `/api/public/:slug/...`)
- `GET /api/public/:slug/menu`: trả danh mục & món đang bán (`available` / `sold_out` hiển thị badge, ẩn `hidden`), kèm `assetsMap`.
- `GET /api/public/:slug/reservation-options?date=&partySize=`: trả khung giờ mở cửa & thông tin khả dụng bàn (không lộ thông tin khách khác).
- `POST /api/public/:slug/reservations`: tạo đặt bàn (`AUTO_APPROVE` tự gán bàn & trả `confirmed`, hoặc `409` nếu hết bàn; `MANUAL_APPROVAL` tạo `pending`).

---

## 7. Frontend Architecture Proposal

1. **Dynamic Sidebar & Routes (`Sidebar.jsx`, `AppRoutes.jsx`):**
   - Đọc `profile.businessType` / `enabledModules` từ `AuthContext` hoặc `profileService.getMyProfile()`.
   - `spa_salon`: giữ nguyên `Dịch vụ`, `Lịch hẹn`, `Khung giờ hoạt động`.
   - `restaurant` / `cafe`: hiển thị `Thực đơn (Menu)`, `Quản lý bàn` (hoặc `Khu vực & Chỗ ngồi`), `Đặt bàn`, `Khung giờ mở cửa`.
2. **Dashboard & Notifications (`DashboardPage.jsx`, `Header.jsx`):**
   - `dashboardService.getOverview` trả `businessType` và `statistics`/`recentItems` phù hợp module đang kích hoạt (Spa trả `recentBookings` + `activeServicesCount`; F&B trả `recentReservations` + `activeTablesCount` + `activeMenuItemsCount`).
3. **Website Builder & Public Renderer Extensions:**
   - Thêm Component Registry mới (đồng bộ Frontend + Backend `componentRegistry.js` + `documentValidator.js`):
     - `MenuCatalog`: hiển thị thực đơn theo danh mục, giá, ảnh (`assetId` qua `assetsMap`), trạng thái *Còn món / Tạm hết*.
     - `TableReservation`: widget đặt bàn (Ngày, Giờ đến, Số người, Khu vực ưu tiên, Yêu cầu đặc biệt) gọi `POST /api/public/:slug/reservations` khi `mode === "public"`.
   - Bổ sung System Templates cho `restaurant` và `cafe` vào `templateRegistry.js`.

---

## 8. Backward Compatibility Plan

1. **Spa / Salon Services, Availability & Booking Engine (Phase 11):**
   - Không sửa schema hay logic của `dbo.Services`, `dbo.Availabilities`, `dbo.Bookings`, `bookingService.js`, `BookingsPage.jsx`, `ServicesPage.jsx`.
   - Mọi Profile hiện hữu mặc định `BusinessType = 'spa_salon'` nên toàn bộ route `/api/services`, `/api/bookings`, `/api/public/:slug/slots`, `/api/public/:slug/bookings` hoạt động y nguyên 100%.
2. **Website Builder, Draft/Publish/Version History & Assets (Phase 12–17):**
   - Giữ nguyên `schemaVersion = 1`, `WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets`.
   - `WebsiteRenderer` chỉ render component mới (`MenuCatalog`, `TableReservation`) khi document thực sự chứa node đó; các website Spa đã publish trước đây không bị ảnh hưởng.
   - `PublicBioPage.jsx` giữ nguyên fallback cho `/public/:slug` và tương thích `PublicBookingWidget` cho component `Booking`.

---

## 9. Phase & Group Roadmap

### Phân loại hiện trạng tổng thể
- **Đã hoàn thành:** Auth/RBAC, Profile/Onboarding, Spa Services, Availability, Phase 11 Booking Engine, Dashboard/Notifications (Spa), Website Builder & DnD & Design System & Responsive & Templates & Assets & Save/Publish/Unpublish/Version History/Public Website (Phase 12–17).
- **Đã có nhưng cần mở rộng:** `Profiles` (thêm `BusinessType`/`EnabledModules`), `OnboardingPage` (chọn ngành), `Sidebar` + `Dashboard` + `Notifications` (đa ngành), `ComponentRegistry` + `PublicService` + `TemplateRegistry` (thêm Menu & Table Reservation).
- **Chưa có:** `RestaurantSettings`, `MenuCategories`, `MenuItems`, `RestaurantTables`, `TableReservations`, `TableReservationTables`, UI Quản lý Menu/Bàn/Đặt bàn, `MenuCatalog` & `TableReservation` Builder components.
- **Technical debt & SQL Server verification:** Cần chạy live SQL Server tests (`test-phase16-group2-apis.mjs`, concurrency Phase 17, và concurrency Table Reservation mới) trên SQL Server 2022 Express thật; tối ưu Vite bundle chunking.

### Đề xuất Roadmap chi tiết (Phase 18 – Multi-Business & Restaurant/Café Expansion)

- **Phase 18 – Group 1: Multi-Business Core Foundation (`BusinessType` & `EnabledModules`)**
  - *Mục tiêu:* Thêm phân loại ngành cho `Profiles` mà không phá vỡ dữ liệu Spa cũ.
  - *DB:* `ALTER TABLE dbo.Profiles ADD BusinessType VARCHAR(30) NOT NULL DEFAULT 'spa_salon'`, `EnabledModules NVARCHAR(500) NULL` (migration an toàn, không reset DB).
  - *Backend:* Cập nhật `profileService.js`, `publicService.js` trả `businessType`/`enabledModules`; giữ nguyên `/api/services`, `/api/bookings`.
  - *Frontend:* `BusinessInformationStep.jsx` / `ProfileManagementPage.jsx` cho chọn ngành; `Sidebar.jsx` render menu theo module.
  - *API mới/sửa:* Mở rộng `POST/PUT/GET /api/profiles`.
  - *Test & Regression:* Test migration idempotent, fallback profile cũ `'spa_salon'`, regression toàn bộ Phase 11–17.
  - *Acceptance Criteria:* Shop cũ vẫn chạy Spa 100%; tạo được shop `restaurant`/`cafe`.
  - *Dependencies:* Không (Group nền tảng đầu tiên).

- **Phase 18 – Group 2: Restaurant & Café Menu Management**
  - *Mục tiêu:* CRUD danh mục & món ăn/đồ uống, gắn ảnh từ `WebsiteAssets`.
  - *DB:* Tạo `dbo.MenuCategories`, `dbo.MenuItems` (FK `AssetId -> WebsiteAssets.Id`).
  - *Backend:* `menuService.js`, `menuController.js`, `menuRoutes.js`, public `GET /api/public/:slug/menu` (kèm `assetsMap`).
  - *Frontend:* `MenuManagementPage.jsx` tại `/dashboard/menu`, tích hợp `AssetLibraryModal`.
  - *Test & Regression:* Ownership isolation, toggle `sold_out`, kiểm tra asset cross-site, regression Phase 16 Asset Delete scan (cảnh báo/chặn xóa Asset đang dùng trong Menu nếu áp dụng).
  - *Acceptance Criteria:* Chủ quán Restaurant/Café quản lý được Menu đầy đủ; Public API trả đúng món đang bán.
  - *Dependencies:* Group 1.

- **Phase 18 – Group 3: Table Management & Restaurant Settings**
  - *Mục tiêu:* Quản lý bàn, khu vực, sức chứa, ghép bàn và cấu hình `AUTO_APPROVE` / `MANUAL_APPROVAL`.
  - *DB:* Tạo `dbo.RestaurantSettings`, `dbo.RestaurantTables`.
  - *Backend:* `restaurantTableService.js`, routes `/api/restaurant/settings`, `/api/restaurant/tables`.
  - *Frontend:* `TablesManagementPage.jsx` tại `/dashboard/tables`.
  - *Test & Regression:* Unique `TableCode` theo `ProfileId`, validation `Capacity >= 1`, isolation đa shop.
  - *Acceptance Criteria:* Chủ quán cấu hình được danh sách bàn và chế độ duyệt đặt bàn.
  - *Dependencies:* Group 1.

- **Phase 18 – Group 4: Table Reservation Engine & Concurrency**
  - *Mục tiêu:* Đặt bàn công khai & quản lý đặt bàn cho chủ quán theo `AUTO_APPROVE` và `MANUAL_APPROVAL`.
  - *DB:* Tạo `dbo.TableReservations`, `dbo.TableReservationTables`.
  - *Backend:* `reservationService.js` (`SERIALIZABLE` + `UPDLOCK, HOLDLOCK` theo thứ tự `Profiles -> RestaurantTables -> TableReservations`), APIs `GET /api/public/:slug/reservation-options`, `POST /api/public/:slug/reservations`, `GET /api/reservations`, `PATCH /api/reservations/:id/status`.
  - *Frontend:* `ReservationsPage.jsx` tại `/dashboard/reservations` (lọc trạng thái, chọn bàn gán khi duyệt `MANUAL_APPROVAL`).
  - *Test & Regression:* **Bắt buộc test concurrency trên SQL Server thật**: 10 request đặt bàn đồng thời cho bàn cuối cùng / vượt tổng sức chứa không được double-book; `AUTO_APPROVE` vs `MANUAL_APPROVAL`; regression Phase 11 Booking Engine.
  - *Acceptance Criteria:* Zero double-booking bàn, zero vượt sức chứa, state transitions chặt chẽ (`409` khi conflict).
  - *Dependencies:* Group 1 & Group 3.

- **Phase 18 – Group 5: Website Builder F&B Components, Templates & Public Integration**
  - *Mục tiêu:* Đưa Menu và Đặt bàn vào Website Builder & Public Website Renderer.
  - *DB:* Không đổi schema DB.
  - *Backend:* Cập nhật `componentRegistry.js`, `documentValidator.js` (thêm `MenuCatalog`, `TableReservation`), `templateRegistry.js` (thêm System Templates cho Restaurant/Café), `publicService.js` (`getPublicPublishedPageBySlug` trả thêm `menuCategories`/`menuItems`/`restaurantSettings` khi shop có module F&B).
  - *Frontend:* `MenuCatalogBlock.jsx`, `PublicTableReservationWidget.jsx`, cập nhật `ComponentRenderer.jsx`, `PublicBioPage.jsx`, `DashboardService`/`NotificationService`.
  - *Test & Regression:* Parity Frontend-Backend Registry, SSR render `MenuCatalog`/`TableReservation`, regression Phase 12–17 Builder & Public Website.
  - *Acceptance Criteria:* Chủ quán Restaurant/Café kéo thả được Menu & Đặt bàn trên Builder, Publish và khách đặt bàn thành công trên `/public/:slug`.
  - *Dependencies:* Group 2, Group 3, Group 4.

- **Phase 18 – Group 6: Multi-Business Regression, SQL Server Concurrency Verification & Documentation**
  - *Mục tiêu:* Kiểm chứng toàn diện trên SQL Server 2022 Express thật + Browser QA + tài liệu hoàn tất.
  - *Test & Regression:* Toàn bộ Phase 11–18 tests, live SQL Server concurrency tests cho cả Booking Engine và Table Reservation Engine.
  - *Dependencies:* Groups 1–5.

---

## 10. Risks and Technical Considerations

1. **Deadlock & Race Condition khi ghép bàn:** Nếu nhiều request đồng thời chọn các tập bàn giao nhau, cần giữ cố định thứ tự khóa `Profiles` → `RestaurantTables` → `TableReservations` trong `SERIALIZABLE` transaction.
2. **Xóa Asset đang gắn vào MenuItem:** Cần cập nhật `assetReferenceScanner` (hoặc kiểm tra FK `MenuItems.AssetId` với `ON DELETE NO ACTION`) để tránh xóa nhầm ảnh món ăn đang hiển thị trên Public Menu.
3. **Đổi `BusinessType` sau khi đã có dữ liệu:** Không nên cho phép xóa dữ liệu cũ khi đổi loại hình; chỉ chuyển đổi module hiển thị hoặc khóa đổi `BusinessType` nếu đã có giao dịch phát sinh (hoặc dùng `EnabledModules`).
4. **Backward Compatibility của `Dashboard` & `Notifications`:** Cần giữ nguyên shape JSON cho `spa_salon` để không làm gãy `DashboardPage.jsx` và `Header.jsx` hiện tại.

---

## 11. Recommended Implementation Order & Đề xuất Group đầu tiên

**Thứ tự triển khai khuyến nghị:** `Group 1 (Core Multi-Business)` → `Group 2 (Menu)` & `Group 3 (Tables & Settings)` → `Group 4 (Reservation Engine & SQL Concurrency)` → `Group 5 (Builder & Public Integration)` → `Group 6 (Full Regression & Live SQL/Browser QA)`.

### Đề xuất Group đầu tiên nên triển khai: **Phase 18 – Group 1: Multi-Business Core Foundation**
- **Lý do:**
  1. Tạo nền tảng phân loại `BusinessType` (`spa_salon` mặc định cho dữ liệu cũ) và `EnabledModules` ngay ở `dbo.Profiles` và `Sidebar`/`AppRoutes` mà không làm thay đổi bất kỳ hành vi nào của Spa/Salon (Phase 11–17).
  2. Mọi module sau (Menu, Tables, Reservations, Builder F&B Templates) đều phụ thuộc vào việc `Profile` biết cửa hàng thuộc loại hình nào và module nào đang được bật.
  3. Rủi ro regression thấp nhất vì chỉ là thay đổi mang tính additive (bổ sung cột có `DEFAULT 'spa_salon'` và cấu hình điều hướng).
