# PHASE 23 – GROUP 3: PROFILE & ASSET INTEGRATION REPORT

## 1. Mục tiêu

Kết nối luồng First Bio Onboarding với các Backend Profile, Asset và Public Bio APIs hiện có mà không thay đổi database schema, không phá vỡ Multi-Store (`CreateStoreModal`, `ProfileManagementPage`), Booking, Reservation hay Website Builder.

## 2. APIs tái sử dụng

- `GET /api/profiles/check-slug/:slug`: Kiểm tra tính khả dụng của `slug` theo thời gian thực ở Bước 3.
- `POST /api/profiles`: Tạo Profile Bio nháp đầu tiên khi hoàn thành Bước 3 (`createProfile` trong `profileService.js`).
- `PUT /api/profiles/:profileId`: Cập nhật bản nháp khi quay lại chỉnh sửa Bước 3, lưu Avatar/Cover ở Bước 4 và xác nhận xuất bản ở Bước 6 (`updateProfileById`).
- `GET /api/profiles/:profileId`: Hydrate lại dữ liệu bản nháp từ SQL Server khi người dùng tải lại trang (`getProfileById`).
- `POST /api/website/assets` & `GET /api/website/assets`: Tải lên và chọn ảnh đại diện / ảnh bìa thông qua `AssetLibraryModal` ở Bước 4.
- `GET /api/public/:slug`: Xác thực trang Bio công khai hoạt động thực sự trước khi hiển thị trạng thái đã xuất bản ở Bước 6 (`getPublicBio`).

## 3. Ràng buộc & Bảo vệ dữ liệu

- Kiểm tra owner scoping: `createProfile` chỉ cho phép `owner`, `updateProfileById` và `getProfileById` kiểm tra quyền sở hữu `AccountId` qua `resolveOwnerProfileContext`.
- Chống trùng slug: `POST /api/profiles` trả HTTP `409` khi slug đã thuộc tài khoản khác; `checkSlugAvailability` loại trừ `AccountId` của chính owner đang chỉnh sửa bản nháp.
- Không tạo Profile trùng lặp khi quay lại bước trước hoặc nhấn lưu nhiều lần: `draftProfileId` được giữ trong state và marker, mọi lần lưu tiếp theo gọi `PUT /api/profiles/:profileId`.
- Không tạo trạng thái xuất bản giả: Bước 6 chỉ hiển thị màn hình thành công sau khi `PUT /api/profiles/:profileId` và `GET /api/public/:slug` đều thành công.

## 4. Kết quả kiểm thử Backend SQL thực tế

Chạy `node backend/test-phase23-first-bio.mjs` trên `BioBookingDB` (tự động dọn dẹp dữ liệu test sau khi chạy):

- `BusinessType & default modules contract`: **PASS**
- `Group 3: Create draft Bio profile via createProfile`: **PASS**
- `Group 3: Duplicate slug check & excludeProfileId behavior`: **PASS**
- `Group 3/4: Draft update via updateProfileById does not duplicate profile & enforces owner scoping`: **PASS**
- `Group 3/5: Public Bio endpoint returns newly published Bio`: **PASS**

Tổng kết: **5/5 PASS**.
