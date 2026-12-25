# PHASE 23 – GROUP 2: ONBOARDING IMPLEMENTATION REPORT

## 1. Mục tiêu

Triển khai luồng **First Bio Onboarding 6 bước** tại `/onboarding` dành cho người dùng mới (`needsProfileSetup === true` hoặc đang hoàn thiện Bio đầu tiên `isCompletingFirstBio === true`), đảm bảo trải nghiệm tạo trang Bio đơn giản, không ép cấu hình quản lý cửa hàng phức tạp, hỗ trợ lưu nháp, xem trước Mobile/Desktop và chủ động xuất bản.

## 2. Files đã tạo / cập nhật

- [firstBioConfig.js](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/onboarding/firstBioConfig.js) (Mới):
  - `FIRST_BIO_STEPS` (6 bước: Chào mừng, Loại Bio, Thương hiệu, Hình ảnh, Xem trước, Xuất bản).
  - `BIO_TYPE_OPTIONS` (5 loại hình: `spa_salon`, `restaurant`, `cafe`, `shop`, `personal_brand`), kèm mô tả, nội dung mẫu, màu chủ đạo mặc định và module mặc định.
  - `slugifyShopName`, `getBioPreviewSuggestions`, `buildOnboardingProfilePayload`, `inferBioTypeOptionFromProfile`.
- [OnboardingPage.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/onboarding/OnboardingPage.jsx) (Cập nhật):
  - **Bước 1 – Chào mừng:** Thông điệp *"Chào mừng bạn đến với LongBio"*, *"Hãy tạo một trang Bio riêng để giới thiệu thương hiệu và kết nối với khách hàng."*, 3 điểm nổi bật ngắn gọn, CTA *"Bắt đầu tạo Bio"*.
  - **Bước 2 – Chọn loại Bio:** 5 thẻ chọn trực quan cho Spa/Salon, Nhà hàng/Quán ăn, Quán cà phê/Trà sữa, Cửa hàng (Shop) và Thương hiệu cá nhân.
  - **Bước 3 – Thông tin thương hiệu:** Nhập `shopName` (bắt buộc), `slug` (tự động gợi ý từ tên và kiểm tra realtime qua `GET /api/profiles/check-slug/:slug`), `bio` (tùy chọn), `address` (tùy chọn), `themeColor` (tùy chọn).
  - **Bước 4 – Hoàn thiện hình ảnh:** Tích hợp `AssetLibraryModal` (`mode="modal-single"`) để tải lên hoặc chọn `avatarUrl` và `coverImageUrl`, hỗ trợ xóa ảnh hoặc bỏ qua bước này.
  - **Bước 5 – Xem trước Bio:** Tái sử dụng `ProfilePreview` với toggle **Mobile (`375px`)** / **Desktop**, hiển thị gợi ý nhẹ không chặn cho các trường tùy chọn còn trống.
  - **Bước 6 – Hoàn tất và xuất bản:** Tóm tắt thông tin, nút **"Xuất bản Bio"**, sau khi xác nhận hiển thị đường dẫn công khai `/public/:slug`, nút **Sao chép URL**, **Mở trang Bio** và **Đi đến Dashboard**.
- [onboarding.css](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/onboarding/onboarding.css) (Cập nhật): Bổ sung style responsive cho 6 bước, lưới chọn 5 loại Bio, khung tải ảnh đại diện/ảnh bìa, khung xem trước Mobile/Desktop và màn hình hoàn tất.

## 3. Mapping loại hình `Cửa hàng (Shop)`

- Schema database `dbo.Profiles` (`CK_Profiles_BusinessType`) hiện hỗ trợ 4 giá trị: `spa_salon`, `restaurant`, `cafe`, `personal_brand`.
- Do Phase 23 không thay đổi schema database, lựa chọn **Cửa hàng (Shop)** ở Bước 2 được ánh xạ an toàn sang `businessType: "personal_brand"` với `enabledModules: []` trên UI để không ép quy trình đặt lịch/đặt bàn.

## 4. Kết quả kiểm tra

- `node frontend/test-phase23-first-bio.mjs`: **PASS (5/5)** (bao gồm test config 6 bước, 5 loại Bio, `slugifyShopName`, `getBioPreviewSuggestions`, SSR render `OnboardingPage`).
- `npm --prefix frontend run lint`: **0 errors, 0 warnings**.
- `npm --prefix frontend run build`: **PASS**.
