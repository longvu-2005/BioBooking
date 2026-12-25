# PHASE 23 – GROUP 1: FIRST BIO AUDIT REPORT

- **Project:** LongBio / BioBooking
- **Date:** 2026-12-24
- **Status:** COMPLETED

---

## 1. Luồng đăng ký & điều hướng hiện tại

1. **AuthContext (`frontend/src/context/AuthContext.jsx`):**
   - Khi đăng nhập hoặc đăng ký thành công (`role === "owner"`), `AuthContext` gọi `listMyProfiles()` (`GET /api/profiles`).
   - `needsProfileSetup` được tính là `Boolean(user?.role === "owner" && !profilesLoading && profiles.length === 0)`.
2. **Routing (`PublicRoute.jsx`, `ProtectedRoute.jsx`, `AppRoutes.jsx`):**
   - Người dùng mới (`profiles.length === 0`) khi vào `/`, `/login`, `/register`, hoặc `/dashboard` đều được chuyển tới `/onboarding`.
   - Người dùng đã có Profile (`profiles.length > 0`) được chuyển tới `/dashboard` (và bị chặn quay lại `/onboarding`).

## 2. Đánh giá Onboarding & Dashboard hiện tại

- **OnboardingPage hiện tại (`frontend/src/features/onboarding/OnboardingPage.jsx`):**
  - Mới có 3 bước (`BusinessInformationStep`, `ContactInformationStep`, `BrandIdentityStep`), gọi `POST /api/profiles` một lần ở bước cuối rồi chuyển thẳng về `/dashboard`.
  - Thiếu màn hình Chào mừng, thiếu chọn loại Bio trực quan (gồm `personal_brand` và minh họa `Cửa hàng`), thiếu tích hợp `AssetLibraryModal` cho Avatar & Cover Image, thiếu xem trước Mobile/Desktop, thiếu lưu nháp từng bước & tiếp tục khi refresh, và thiếu bước Xuất bản / Chia sẻ URL thực tế.
- **Backend & Database:**
  - Đã có đầy đủ API: `POST /api/profiles`, `PUT /api/profiles/:profileId`, `GET /api/profiles/check-slug/:slug`, `POST /api/website/assets` (tự động tạo `WebsiteSite`), và `GET /api/public/:slug`.
  - `BusinessType` hỗ trợ 4 giá trị: `spa_salon`, `restaurant`, `cafe`, `personal_brand`.
  - **Đề xuất kỹ thuật cho `Cửa hàng (Shop)`:** Backend chưa có enum `retail_shop`; trong Phase 23 không tự thay đổi schema, UI sẽ cung cấp lựa chọn `Cửa hàng` ánh xạ an toàn sang `personal_brand` với `enabledModules: []` (trang trưng bày sản phẩm/liên hệ) và ghi nhận `retail_shop` cho phase mở rộng sau.
- **Dashboard (`PublicBioCard.jsx`, `QuickActionsCard.jsx`):**
  - `PublicBioCard.jsx` còn dòng chữ cũ *"Trang đặt lịch công khai sẽ hoạt động sau khi hoàn thiện tính năng Public Bio Page"* và chưa resolve `/api/public/assets/...` qua `resolveMediaUrl`.
  - `QuickActionsCard.jsx` chưa có gợi ý hoàn thiện Bio theo loại hình (Gallery, Menu/Dịch vụ, Liên hệ) có thể bỏ qua.
