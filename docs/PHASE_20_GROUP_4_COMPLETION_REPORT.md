# PHASE 20 – GROUP 20.4 COMPLETION REPORT
## Frontend Multi-Store Management & Store Switcher

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-21

---

## 1. Files đã tạo / sửa

### Tạo mới
- `frontend/src/layouts/components/StoreSwitcher.jsx`
- `frontend/src/features/profile/CreateStoreModal.jsx`
- `frontend/src/features/website/__tests__/phase20-group4-multi-store.test.mjs`
- `docs/PHASE_20_GROUP_4_COMPLETION_REPORT.md`

### Chỉnh sửa
- `frontend/src/services/profileService.js` (`listMyProfiles`, `getProfileById`, `updateProfileById`, `updateProfileModulesById`, `checkSlug(..., profileId)`)
- `frontend/src/services/api.js` (`setActiveProfileContext`, `getActiveProfileContext`, `shouldAttachProfileHeader`, `applyAuthAndProfileHeaders`)
- `frontend/src/context/authContextObject.js` (`reconcileActiveProfile`)
- `frontend/src/context/AuthContext.jsx` (`profiles`, `activeProfileId`, `activeProfile`, `profilesLoading`, `switchProfile`, `setActiveProfile`, `refreshProfiles`)
- `frontend/src/layouts/components/Header.jsx` (tích hợp `StoreSwitcher` + cô lập Notification theo `notif_seen_${userId}_${profileId}`)
- `frontend/src/layouts/DashboardLayout.jsx` (`<Outlet key={activeProfileId || "no-profile"} />`)
- `frontend/src/layouts/DashboardLayout.css` (style responsive cho `StoreSwitcher`)
- `frontend/src/features/profile/ProfileManagementPage.jsx` (danh sách cửa hàng, chuyển cửa hàng, mở `CreateStoreModal`, sửa theo `getProfileById`/`updateProfileById`)
- `frontend/src/features/profile/ProfileManagement.css` (style Multi-Store cards & `CreateStoreModal`)
- `frontend/src/routes/AppRoutes.jsx` (`KeyedWebsiteBuilder` remount `WebsiteBuilderPage` theo `activeProfileId`)
- `docs/DEVELOPMENT_ROADMAP.md`

---

## 2. AuthContext State & Cơ chế lưu `activeProfileId`

- **State mới:** `profiles`, `activeProfileId`, `activeProfile` (và alias `profile`), `profilesLoading`, `switchProfile(profileId)`, `setActiveProfile(profileId)`, `refreshProfiles(...)`.
- **Cơ chế lưu & xác minh:**
  - Lưu `activeProfileId` theo từng Account trong `localStorage` (`activeProfileId_${accountId}`).
  - Khi tải trang hoặc đăng nhập (`verifySession` / `setAuthSession`), Frontend gọi `GET /api/profiles` (`listMyProfiles()`) và đối chiếu qua `reconcileActiveProfile`: chỉ giữ `activeProfileId` nếu Profile đó thực sự nằm trong danh sách trả về từ Backend; nếu đã bị xóa hoặc không còn quyền thì tự động fallback về `profiles[0]` (hoặc `null` nếu chưa có cửa hàng nào → `/onboarding`).
  - Khi `logout` / `clearAuthSession`: xóa sạch `token`, `user`, `profile`, toàn bộ key `activeProfileId_*`, và reset `setActiveProfileContext(null)`.

---

## 3. API Interceptor Behavior (`X-Profile-Id`)

- `applyAuthAndProfileHeaders` trong `frontend/src/services/api.js` tự động gắn `X-Profile-Id: activeProfileIdMemory` cho mọi Owner API (`/dashboard*`, `/services*`, `/availabilities*`, `/bookings*`, `/notifications*`, `/menu*`, `/restaurant*`, `/website/sites*`, `/website/pages*`, `/website/assets*`, `/website/ai*`).
- **Không gắn** (và chủ động xóa nếu có header cũ) cho `/auth/*`, `/public/*`, `/admin/*`, `/profiles*`, `/website/templates*`, và `/website/assets/*/file?token=...`.
- Không bao giờ gửi `undefined`, `null`, hoặc chuỗi rỗng. `ProtectedRoute` đợi `isCheckingAuth` (bao gồm cả `listMyProfiles`) hoàn tất trước khi render Dashboard nên các Owner request đầu tiên luôn có đúng `X-Profile-Id`.

---

## 4. Store Switcher UI & Multi-Store Management

- **Store Switcher (`Header.jsx` → `StoreSwitcher.jsx`):**
  - Hiển thị avatar/chữ cái đầu, tên cửa hàng, `BusinessType` (`Spa / Salon`, `Nhà hàng`, `Café / Trà sữa`).
  - Dropdown danh sách có scroll (`max-height: 260px`), highlight cửa hàng đang chọn (`FiCheck`), nút **Quản lý cửa hàng** (`/dashboard/profile`) và **Tạo cửa hàng mới** (`/dashboard/profile?action=create`).
  - Khi chọn cửa hàng khác: gọi `switchProfile(id)` (cập nhật `activeProfileId`, `setActiveProfileContext`) và điều hướng về `/dashboard`.
- **Profile Management (`ProfileManagementPage.jsx` + `CreateStoreModal.jsx`):**
  - Hiển thị toàn bộ cửa hàng của Owner dưới dạng card (tên, `/slug`, `BusinessType`, **Chuyển sang cửa hàng này**, **Xem Bio** `/public/:slug`).
  - `CreateStoreModal`: chọn `BusinessType`, nhập `shopName`, `slug`, `phone`, `themeColor`, `address`, `bio` → `POST /api/profiles` → `refreshProfiles({ preferredProfileId: created.id })`.

---

## 5. State / Cache / Notification / Website Builder Isolation

- **Layout:** `<Outlet key={activeProfileId || "no-profile"} />` trong `DashboardLayout.jsx` buộc unmount toàn bộ cây component trang cũ (hủy `AbortController` của các request cũ đang chạy) và mount mới cho cửa hàng mới.
- **Notifications (`Header.jsx`):** Đổi key sang `notif_seen_${user?.id || "anon"}_${profile?.id || "none"}`; mỗi khi `profile?.id` đổi, xóa ngay `notifications`, `notifError`, đóng dropdown và hủy request cũ qua `AbortController` trước khi fetch lại.
- **Website Builder (`AppRoutes.jsx`):** `KeyedWebsiteBuilder` truyền `key={activeProfileId || "no-profile"}` vào `<WebsiteBuilderPage />` để reset hoàn toàn `SiteId`, `page`, `assets`, `history`, `saveState` và `AiAssistantPanel` khi đổi cửa hàng.

---

## 6. Tests PASS / FAIL / BLOCKED

- `node frontend/src/features/website/__tests__/phase20-group4-multi-store.test.mjs`: **6/6 PASS** (`api.js` `X-Profile-Id` rules, `reconcileActiveProfile`, `StoreSwitcher`, `Sidebar` module isolation, `Header`, `CreateStoreModal`).
- `node frontend/src/features/website/__tests__/phase18-group5-3-notif-widget.test.mjs`: **2/2 PASS** (Header & Public Widget regression).
- `npm --prefix frontend run lint` (`oxlint`): **0 warnings, 0 errors (PASS)**.
- `npm --prefix frontend run build` (`vite build`): **PASS** (`767ms`).
- `git diff --check`: **PASS** (`0`).

---

## 7. Phần chưa triển khai (thuộc Group 20.5)

- Chưa chạy end-to-end Browser Runtime QA trên Chrome thật (Group 20.5 – Cross-Store Isolation Tests & Regression).
