# PHASE 23 – GROUP 7: ONBOARDING RECOVERY & ASSET LIBRARY INTEGRATION REPORT

## 1. Nguyên nhân hai vấn đề

1. **Draft Recovery Across Devices (Task 1):**
   - Bảng `dbo.Profiles` trước đây không có cột lưu trạng thái hoặc bước Onboarding (`OnboardingStatus`, `OnboardingStep`).
   - Tiến trình Onboarding chỉ lưu trong `localStorage` (`longbio_first_bio_onboarding_<accountId>`), dẫn đến khi xóa `localStorage` hoặc đăng nhập trên trình duyệt/thiết bị khác, `GET /api/profiles` trả về Profile nháp giống hệt tài khoản đã hoàn thành Bio nên hệ thống không khôi phục được bước đang làm dở.
2. **Asset Library 404 với Profile mới (Task 2):**
   - Trong [websiteAssetService.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/services/websiteAssetService.js), `listAssets()` ném `404 ("Website Site chưa được khởi tạo.")` khi Profile mới chưa có bản ghi trong `dbo.WebsiteSites` (vì `WebsiteSites` chỉ được khởi tạo lười qua `ensureWebsiteSiteForProfile` khi upload ảnh hoặc vào Website Builder).

---

## 2. Giải pháp & Files thay đổi

### Database & Migration
- **Có thay đổi schema (additive, không mất dữ liệu cũ):**
  - Backup trước khi chạy: `C:\Program Files\Microsoft SQL Server\MSSQL16.SQLEXPRESS\MSSQL\Backup\BioBookingDB_Pre_Phase23_7_20261225.bak` (849 pages).
  - Migration script: [phase-23-group7-onboarding-recovery.sql](file:///d:/VIỆC%20LÀM/BioBooking/database/scripts/phase-23-group7-onboarding-recovery.sql)
    - Thêm `OnboardingStatus VARCHAR(20) NOT NULL DEFAULT ('completed')` (`CK_Profiles_OnboardingStatus`: `'in_progress' | 'completed'`).
    - Thêm `OnboardingStep TINYINT NULL` (`CK_Profiles_OnboardingStep`: `NULL` hoặc `1..6`).
    - Tất cả dữ liệu `dbo.Profiles` hiện có tự động mang `OnboardingStatus = 'completed'`, không ép tài khoản cũ quay lại onboarding.
  - Preflight & Postcheck: [phase-23-group7-preflight-postcheck.sql](file:///d:/VIỆC%20LÀM/BioBooking/database/scripts/phase-23-group7-preflight-postcheck.sql) (`TotalProfiles=1`, `CompletedProfiles=1`, `InProgressProfiles=0`, `HasOnboardingStatus=1`, `HasOnboardingStep=1`).
  - Rollback script: [phase-23-group7-onboarding-recovery.rollback.sql](file:///d:/VIỆC%20LÀM/BioBooking/database/scripts/phase-23-group7-onboarding-recovery.rollback.sql).

### Backend
- [websiteAssetService.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/services/websiteAssetService.js): `listAssets()` vẫn kiểm tra owner/profile scoping qua `getOwnerProfile()`, nhưng khi `!site` (Profile mới chưa có `WebsiteSites`) trả về HTTP `200` với `{ assets: [], pagination: { page, limit, total: 0, totalPages: 1 } }` thay vì `404` và không tạo `WebsiteSites` dư thừa.
- [profileController.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/controllers/profileController.js), [profileService.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/services/profileService.js), [authService.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/services/authService.js):
  - Validate & lưu `onboardingStatus`, `onboardingStep` vào `dbo.Profiles` (có kiểm tra `hasOnboardingTracking` để tương thích ngược).
  - `formatProfileResponse()` trả `onboardingStatus` và `onboardingStep` trong mọi API Profile.

### Frontend
- [authContextObject.js](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/context/authContextObject.js): Thêm `findOnboardingProfile(profiles)` và ưu tiên `onboardingStatus === "in_progress"` từ Backend trong `isFirstBioOnboardingInProgress()` (trạng thái `"completed"` từ Backend ghi đè `localStorage` cũ).
- [OnboardingPage.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/onboarding/OnboardingPage.jsx):
  - Lưu `onboardingStatus: "in_progress"` và `onboardingStep` xuống Backend khi tạo nháp (Bước 3), lưu Bước 4–6, và khi quay lại/tiếp tục.
  - Hydrate lại `draftProfileId`, `formData` và `currentStep` trực tiếp từ `backendDraftProfile` khi đăng nhập từ thiết bị/trình duyệt khác hoặc khi mất `localStorage`.
  - Khi bấm *"Xuất bản Bio"* ở Bước 6, cập nhật `onboardingStatus: "completed"`, `onboardingStep: null` xuống SQL Server.

---

## 3. Kết quả kiểm thử (PASS / FAIL / BLOCKED)

| Hạng mục | Kết quả | Chi tiết |
|---|---|---|
| SQL Migration + Backup + Postcheck (`BioBookingDB`) | **PASS** | Backup `BioBookingDB_Pre_Phase23_7_20261225.bak`, 1 Profile cũ giữ nguyên `'completed'` |
| `node frontend/test-phase23-first-bio.mjs` | **PASS (5/5)** | Bao gồm test khôi phục cross-device không cần `localStorage` & Backend completed override |
| `node backend/test-phase23-first-bio.mjs` | **PASS (5/5)** | Contract + SQL Server `createProfile` / `updateProfileById` / `getPublicBioBySlug` |
| `node backend/test-phase23-e2e-http.mjs` | **PASS (9/9)** | Bao gồm `GET /api/website/assets?page=1&limit=12` trả `200` (`assets: []`) cho Profile mới + `onboardingStatus`/`onboardingStep` + Multi-Store |
| Chrome E2E QA (`127.0.0.1:9222`, `375x812`, `430x932`, `768x1024`, `1440x900`) | **PASS** | Clear `localStorage` ở Bước 5 -> Login lại khôi phục đúng Bước 5 từ SQL Server; 0 console errors; 0 local HTTP >= 400 errors (Asset Library 200) |
| `node frontend/test-phase22-group3-owner-bio.mjs` & `group4-public-bio.mjs` | **PASS** | Regression Owner Bio & Public Bio |
| `node backend/test-phase22-group2-bio-foundation.mjs` | **PASS** | Regression Bio Foundation & Assets trên `BioBookingDB` |
| `npm --prefix frontend run lint` (`oxlint`) | **PASS** | `0 warnings, 0 errors` |
| `npm --prefix frontend run build` (`vite build`) | **PASS** | Build thành công |

---

## 4. Giới hạn còn lại

- Bước 1–2 (trước khi người dùng hoàn thành Bước 3 để tạo dòng `dbo.Profiles` đầu tiên trong SQL Server) vẫn sử dụng `localStorage` vì chưa có bản ghi Profile trong database để gắn `OnboardingStep`; ngay khi hoàn thành Bước 3 trở đi, toàn bộ tiến trình và bước hiện tại được đồng bộ trực tiếp trong SQL Server xuyên thiết bị.
