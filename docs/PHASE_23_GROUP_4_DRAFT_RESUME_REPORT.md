# PHASE 23 – GROUP 4: DRAFT SAVE & RESUME REPORT

## 1. Vấn đề cần giải quyết

Trước Phase 23, `ProtectedRoute` (`mode="onboarding"`) chuyển hướng ngay khỏi `/onboarding` về `/dashboard` khi `profiles.length > 0`. Nếu người dùng mới tạo Profile ở Bước 3 để lưu nháp xuống SQL Server rồi tiếp tục qua Bước 4–6 (hoặc nhấn F5 tải lại trang), họ sẽ bị đẩy khỏi `/onboarding` trước khi xem trước và xuất bản Bio.

## 2. Cơ chế Draft Save & Resume đã triển khai

- [authContextObject.js](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/context/authContextObject.js):
  - `FIRST_BIO_ONBOARDING_KEY_PREFIX = "longbio_first_bio_onboarding_"`
  - `normalizeFirstBioOnboardingState(raw)` chuẩn hóa `{ profileId, step (1..6), bioTypeOption, isPublished }`.
  - `isFirstBioOnboardingInProgress({ user, profilesLoading, profiles, onboardingState })` chỉ trả về `true` khi:
    - `user.role === "owner"` và `!profilesLoading`
    - `onboardingState` tồn tại, `isPublished === false`, `profileId` thuộc danh sách `profiles` hiện có của owner.
- [AuthContext.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/context/AuthContext.jsx):
  - Cung cấp `isCompletingFirstBio`, `firstBioOnboardingState`, `setFirstBioOnboardingProgress`, `clearFirstBioOnboardingProgress`.
  - Xóa marker trong `clearAuthSession()` khi đăng xuất.
- [ProtectedRoute.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/routes/ProtectedRoute.jsx) & [PublicRoute.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/routes/PublicRoute.jsx):
  - Sử dụng `needsProfileSetup || isCompletingFirstBio` để giữ người dùng đang làm dở First Bio ở `/onboarding`, đồng thời không bao giờ ép người dùng đã hoàn thành onboarding (hoặc tạo cửa hàng thứ 2 qua `CreateStoreModal`) quay lại `/onboarding`.
- [OnboardingPage.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/onboarding/OnboardingPage.jsx):
  - Sau khi `createProfile` thành công ở Bước 3, gọi `setFirstBioOnboardingProgress` **trước** `refreshProfiles` để route guard không redirect sớm.
  - Khi tải lại trang, `OnboardingPage` đọc `firstBioOnboardingState.profileId`, gọi `GET /api/profiles/:profileId` để hydrate toàn bộ dữ liệu từ SQL Server và khôi phục đúng `currentStep`.
  - Khi bấm **"Đi đến Dashboard"** ở Bước 6, gọi `clearFirstBioOnboardingProgress()` và điều hướng tới `/dashboard`.

## 3. Kết quả kiểm thử

- `frontend/test-phase23-first-bio.mjs` (`Group 4: Draft resume & onboarding guard state helpers`): **PASS**.
- `backend/test-phase23-first-bio.mjs` (`Draft update via updateProfileById does not duplicate profile`): **PASS**.
