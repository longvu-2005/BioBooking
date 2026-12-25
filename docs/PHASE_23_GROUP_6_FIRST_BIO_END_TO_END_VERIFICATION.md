# PHASE 23.6 – FIRST BIO END-TO-END VERIFICATION REPORT

## 1. Tổng quan & Lỗi đã phát hiện + Khắc phục trong quá trình E2E

Trong quá trình kiểm thử End-to-End thực tế (Chrome DevTools Protocol + HTTP API + SQL Server `BioBookingDB`), đã phát hiện và sửa **3 lỗi tích hợp thực tế**:

1. **Logout xóa nhầm tiến trình Onboarding chưa hoàn tất (`AuthContext.jsx`, `OnboardingPage.jsx`):**
   - *Nguyên nhân:* `clearAuthSession()` và nút Đăng xuất trên `/onboarding` xóa `longbio_first_bio_onboarding_<accountId>` khỏi `localStorage`. Khi người dùng đăng xuất ở Bước 4–5 rồi đăng nhập lại (Tình huống 6), hệ thống không khôi phục được tiến trình Onboarding mà đẩy thẳng vào `/dashboard`.
   - *Khắc phục:* Giữ nguyên `longbio_first_bio_onboarding_<accountId>` theo từng `accountId` khi đăng xuất; chỉ xóa khi người dùng hoàn tất và bấm *"Đi đến Dashboard"*.
2. **Mất trạng thái Bước 1–3 trước khi lưu nháp Profile khi Refresh (`OnboardingPage.jsx`):**
   - *Nguyên nhân:* `persistStepMarker` trước đây bỏ qua khi chưa có `draftProfileId`.
   - *Khắc phục:* Lưu `{ profileId: null, step, bioTypeOption }` ở Bước 1–3 để Refresh giữa chừng vẫn giữ đúng bước và loại Bio đã chọn, đồng thời bổ sung `isSubmittingRef` chống double-click tạo Profile trùng.
3. **Bước 6 "Xuất bản Bio" bị redirect sớm khỏi `/onboarding` trước khi hiển thị màn hình chia sẻ URL (`OnboardingPage.jsx`, `authContextObject.js`):**
   - *Nguyên nhân:* `handlePublishBio` đặt `isPublished: true` và gọi `refreshProfiles()` (set `profilesLoading = true`), khiến `isFirstBioOnboardingInProgress` chuyển thành `false` và `ProtectedRoute` (`mode="onboarding"`) chuyển hướng sang `/dashboard` ngay lập tức.
   - *Khắc phục:* Giữ `isFirstBioOnboardingInProgress` ổn định khi `profilesLoading === true` nếu đang có `onboardingState.profileId` chưa kết thúc, và chỉ xóa marker khi người dùng bấm *"Đi đến Dashboard"* ở Bước 6.

---

## 2. Phân loại kết quả theo từng tình huống bắt buộc (Mục 1)

| # | Tình huống kiểm tra | Kết quả | Bằng chứng / Ghi chú |
|---|---|---|---|
| 1 | Đăng ký tài khoản mới / tài khoản owner chưa có Profile bắt đầu tạo Bio | **PASS** | `test-phase23-e2e-http.mjs` (`POST /api/auth/register` tạo account+Bio; tài khoản owner 0 profile đăng nhập chuyển hướng `/onboarding`) |
| 2 | Chọn từng BusinessType được hỗ trợ (`spa_salon`, `restaurant`, `cafe`, `shop` -> `personal_brand`, `personal_brand`) | **PASS** | `test-phase23-first-bio.mjs` + `test-phase23-e2e-http.mjs` + Chrome QA Step 2 |
| 3 | Nhập tên thương hiệu, slug và giới thiệu (`check-slug`) | **PASS** | Chrome QA Step 3 + `GET /api/profiles/check-slug/:slug` |
| 4 | Lưu Profile nháp (`POST /api/profiles`) | **PASS** | Chrome QA Step 3 + `BioBookingDB` xác nhận lưu 1 dòng `dbo.Profiles` |
| 5 | Refresh ở từng bước onboarding | **PASS** | Chrome QA xác nhận Refresh ở Bước 3 (pre-draft) và Bước 5 (hydrated từ `GET /api/profiles/:profileId`) |
| 6 | Đăng xuất rồi đăng nhập lại | **PASS** | Chrome QA Logout ở Bước 5 -> Login lại -> tự động khôi phục đúng Bước 5 |
| 7 | Mở lại onboarding từ browser context mới hoặc xóa `localStorage` | **FAIL (Giới hạn kiến trúc DB hiện tại)** | Xem phân tích chi tiết ở Mục 3 (Draft Recovery) |
| 8 | Khôi phục Profile nháp từ Backend (`GET /api/profiles`) | **PASS** (khi có marker) / **FAIL** (khi mất hoàn toàn `localStorage`) | Khi mất `localStorage`, Backend trả Profile trong `GET /api/profiles` nhưng không có cột đánh dấu bản nháp vs đã xuất bản |
| 9 | Không tạo Profile trùng khi quay lại, Refresh hoặc nhấn Continue nhiều lần | **PASS** | `SELECT COUNT(*) FROM dbo.Profiles WHERE AccountId = @AccountId` = `1` sau toàn bộ luồng |
| 10 | Chọn Avatar/Cover và xác nhận dữ liệu được lưu | **PASS** | `test-phase23-e2e-http.mjs` (`PUT /api/profiles/:profileId` lưu `avatarUrl`/`coverImageUrl`); Chrome QA mở modal Asset Library sạch sẽ (ghi nhận `GET /api/website/assets` trả `404` khi Profile mới chưa có `WebsiteSites`) |
| 11 | Xem Preview (Mobile / Desktop toggle) | **PASS** | Chrome QA xác nhận `.is-mobile` / `.is-desktop` chuyển đổi chính xác |
| 12 | Xuất bản Bio (Bước 6) | **PASS** | Chrome QA hiển thị *"Trang Bio của bạn đã được xuất bản!"* |
| 13 | Mở URL công khai và xác minh nội dung | **PASS** | Chrome QA `/public/<slug>` + `GET /api/public/:slug` trả đúng dữ liệu đã cập nhật |
| 14 | Truy cập lại `/` và `/onboarding` sau khi đã xuất bản | **PASS** | Chrome QA `/onboarding` sau xuất bản tự động chuyển hướng `/dashboard`; `/` hoạt động bình thường |
| 15 | Tài khoản đã có Bio trước đó không bị ép chạy lại First Bio Onboarding | **PASS** | `test-phase23-first-bio.mjs` (`isFirstBioOnboardingInProgress` = `false` khi `onboardingState === null`) |

---

## 3. Phân tích đặc biệt: Draft Recovery (Mục 2)

1. **Nếu `localStorage` mất nhưng Profile nháp còn trong SQL Server thì hệ thống có khôi phục được không?**
   - **Không tự động khôi phục được trạng thái "đang dở onboarding".** Vì bảng `dbo.Profiles` hiện tại **không có cột trạng thái Onboarding/Publish** (ví dụ `OnboardingStatus` hoặc `IsPublished`). Khi `localStorage` (`longbio_first_bio_onboarding_<accountId>`) bị xóa, `GET /api/profiles` chỉ trả về `[draftProfile]` giống hệt một tài khoản đã hoàn thành Bio từ trước -> hệ thống đưa người dùng vào `/dashboard` để tránh ép người dùng cũ quay lại `/onboarding` (Tình huống 15).
2. **Nếu người dùng đăng nhập trên browser hoặc thiết bị khác thì sao?**
   - Thiết bị mới không có `localStorage` của thiết bị cũ nên sẽ vào thẳng `/dashboard` thay vì tiếp tục Bước 4–6 trên `/onboarding`. Tuy nhiên dữ liệu đã lưu ở Bước 3 (tên, slug, bio, địa chỉ, màu chủ đạo) **vẫn an toàn trong SQL Server** và chỉnh sửa được ngay tại `/dashboard/profile`.
3. **Nếu `GET /api/profiles` trả về nhiều Profile thì có xác định đúng Bio đang onboarding không?**
   - **Có** nếu còn `longbio_first_bio_onboarding_<accountId>` (khớp theo `onboardingState.profileId`). Nếu mất `localStorage`, Multi-Store không phân biệt được Profile nào đang onboarding dở.
4. **Nếu Profile đã Published thì có vô tình quay lại onboarding không?**
   - **Không.** Sau khi bấm *"Đi đến Dashboard"*, marker được xóa nên các lần đăng nhập/truy cập `/onboarding` sau đó đều chuyển về `/dashboard`.
5. **Đề xuất xử lý (không thay đổi DB trong Phase 23.6):**
   - Trong phase nâng cấp schema tiếp theo, bổ sung `OnboardingCompleted BIT NOT NULL DEFAULT 1` (cho dữ liệu cũ) và `OnboardingStep TINYINT NULL` trên `dbo.Profiles`, trả về qua `formatProfileResponse()`. Khi `POST /api/profiles` tạo nháp ở Bước 3 sẽ đặt `OnboardingCompleted = 0, OnboardingStep = 4`; khi xác nhận Xuất bản ở Bước 6 sẽ cập nhật `OnboardingCompleted = 1, OnboardingStep = NULL`. Khi đó mọi trình duyệt/thiết bị đều khôi phục chính xác 100% từ Backend.

---

## 4. Kết quả Browser QA (Chrome `127.0.0.1:9222`) & Regression

- **Responsive Viewports (`375x812`, `430x932`, `768x1024`, `1440x900`):**
  - `/` (Homepage): **PASS** (`0` horizontal overflow trên cả 4 kích thước).
  - `/public/ho-vu` (Public Bio): **PASS** (`0` horizontal overflow trên cả 4 kích thước).
  - `/onboarding` Step 1: **PASS** (`0` horizontal overflow trên cả 4 kích thước).
  - Console errors: **0**.
  - HTTP errors >= 400 ghi nhận trong Chrome QA:
    - `403` từ `accounts.google.com/gsi/button` (Google GSI ngoài origin production — bình thường).
    - `404` từ `GET /api/website/assets?page=1&limit=12` khi mở Asset Library Modal ở Bước 4 cho Profile mới chưa có bản ghi `WebsiteSites` (UI vẫn cho phép mở modal và upload ảnh mới bình thường).
- **Automated Tests, Lint & Build (sau lần chỉnh sửa cuối):**
  - `node frontend/test-phase23-first-bio.mjs`: **PASS (5/5)**
  - `node backend/test-phase23-first-bio.mjs`: **PASS (5/5)**
  - `node backend/test-phase23-e2e-http.mjs`: **PASS (8/8)**
  - `node frontend/test-phase22-group3-owner-bio.mjs`: **PASS**
  - `node frontend/test-phase22-group4-public-bio.mjs`: **PASS**
  - `node backend/test-phase22-group2-bio-foundation.mjs`: **PASS**
  - `npm --prefix frontend run lint` (`oxlint`): **PASS (0 warnings, 0 errors)**
  - `npm --prefix frontend run build` (`vite build`): **PASS**
