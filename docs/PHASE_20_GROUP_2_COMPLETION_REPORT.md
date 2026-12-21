# PHASE 20 – GROUP 20.2 COMPLETION REPORT
## Profile Management Multi-Store APIs

**Trạng thái:** COMPLETED  
**Ngày hoàn thành:** 2026-12-21

---

## 1. Files đã tạo / sửa

### Chỉnh sửa
- `backend/src/services/profileService.js`:
  - Gỡ chặn tạo Profile thứ 2 trong `createProfile`.
  - Tái sử dụng `resolveOwnerProfileContext` và `businessModules.js` / `checkBusinessTypeTransitionAllowed`.
  - Thêm `listMyProfiles`, `getProfileById`, `updateProfileById`, `updateProfileModulesById`.
- `backend/src/controllers/profileController.js`:
  - Thêm `listProfiles`, `getProfileById`, `updateProfileById`, `updateProfileModulesById`.
- `backend/src/routes/profileRoutes.js`:
  - Khai báo static routes (`/business-types`, `/me`, `/me/modules`, `/check-slug/:slug`) trước dynamic routes (`/:profileId`) và bổ sung `GET /api/profiles`, `GET /api/profiles/:profileId`, `PUT /api/profiles/:profileId`, `PATCH /api/profiles/:profileId/modules`.
- `docs/DEVELOPMENT_ROADMAP.md`: Cập nhật trạng thái Group 20.2.

### Tạo mới
- `backend/test-phase20-group2-profile-apis.mjs`
- `docs/PHASE_20_GROUP_2_COMPLETION_REPORT.md`

*Không chỉnh sửa Frontend, Auth flow, Admin APIs, hay 11 service nghiệp vụ khác.*

---

## 2. APIs và Response thực tế

| Method & Endpoint | Mô tả | Status & Response |
|---|---|---|
| `GET /api/profiles` | Danh sách cửa hàng của Owner (`ORDER BY CreatedAt ASC, Id ASC`) | `200` `{ success: true, message, data: { profiles: [...] } }` |
| `POST /api/profiles` | Tạo cửa hàng mới cho Owner (`AccountId` từ JWT, ignore `accountId`/`isPro`) | `201` `{ success: true, message, data: { profile } }` (hoặc `409` khi trùng `slug`) |
| `GET /api/profiles/:profileId` | Chi tiết cửa hàng của Owner | `200` `{ success: true, message, data: { profile } }` (`400 INVALID_PROFILE_ID`, `403 PROFILE_ACCESS_DENIED`, `404 PROFILE_NOT_FOUND`) |
| `PUT /api/profiles/:profileId` | Cập nhật cửa hàng (`Id <> @ProfileId` check slug, ignore `accountId`/`isPro`) | `200` `{ success: true, message, data: { profile } }` |
| `PATCH /api/profiles/:profileId/modules` | Cập nhật `businessType` và `enabledModules` độc lập cho cửa hàng | `200` `{ success: true, message, data: { profile } }` |

Tất cả truy vấn đều dùng parameterized SQL (`sql.UniqueIdentifier`, `sql.VarChar`, `sql.NVarChar`) và xác thực quyền sở hữu (`WHERE Id = @ProfileId AND AccountId = @AccountId`) thông qua `resolveOwnerProfileContext`.

---

## 3. Tests PASS / FAIL / BLOCKED

- `node backend/test-phase20-group2-profile-apis.mjs`: **PASS**
  - Đủ **15/15 kịch bản HTTP API** (list, tạo Profile thứ 2, `BusinessType` khác nhau, `ProfileModules` độc lập, get detail, cross-owner GET/PUT/PATCH bị từ chối `404`, admin bị từ chối `403`, duplicate slug `409` khi create và update kể cả trùng slug cửa hàng khác của cùng Owner, invalid `ProfileId` `400 INVALID_PROFILE_ID`, invalid `BusinessType` `400`, unsupported module `400`, spoofed `accountId`/`isPro` bị bỏ qua, Owner khác & Profile cũ nguyên vẹn).
  - **Live SQL Integration (`BioBookingDB`):** **PASS** (chạy trong `sql.Transaction` rollback, xác minh tạo nhiều Profile cho cùng 1 `AccountId`, `listMyProfiles`, `getProfileById`, `updateProfileById`, duplicate slug `409`, cross-owner `404` trên SQL Server thật).
- `node backend/test-phase20-group1-multi-store.mjs`: **PASS** (11/11 unit + SQL integration).
- `node backend/test-phase18-group1-multi-business.mjs`: **PASS** (7/7 groups).
- `node --check` cho `profileService.js`, `profileController.js`, `profileRoutes.js`: **PASS** (`0`).
- `git diff --check`: **PASS** (`0`).

---

## 4. SQL Server Integration Status

- **Đã chạy thực tế trên `BioBookingDB` (`localhost\SQLEXPRESS`)** trong transaction rollback an toàn (không để lại dữ liệu rác).
- Lưu ý: Trên `BioBookingDB` hiện tại, migration Phase 18 (`BusinessType`, `ProfileModules`) chưa được apply trên DB local này nên `getMultiBusinessSchemaCapabilities` trả về `hasBusinessType: false`, và các bài test đa ngành/`ProfileModules` chạy trên in-memory Express HTTP mock song song với live SQL integration cho `Profiles` multi-store.

---

## 5. Phần chưa triển khai & Rủi ro cần xác nhận

1. **Service Layer Propagation (Group 20.3):** 11 service nghiệp vụ (`dashboard`, `service`, `availability`, `booking`, `menu`, `restaurant`, `tableReservation`, `notification`, `website`, `websiteAsset`, `websiteAi`) vẫn đang query `WHERE AccountId = @AccountId` (chỉ đọc cửa hàng đầu tiên).
2. **Frontend Multi-Store UX (Group 20.4):** `AuthContext`, `api.js` (`X-Profile-Id`), Store Switcher chưa triển khai.
3. **Slug Availability check (`GET /api/profiles/check-slug/:slug`):** Hiện vẫn loại trừ theo `AccountId` khi không có `profileId`; ở Group 20.4 khi Frontend gọi check slug cho cửa hàng thứ 2, cần truyền thêm `?profileId=...` hoặc kiểm tra toàn cục khi tạo cửa hàng mới để tránh Owner tự trùng slug của chính mình trước khi submit.
4. **IsPro / Trial:** `Profiles.IsPro` vẫn giữ nguyên theo phạm vi; cần quyết định đưa `IsPro` / Subscription về `Accounts` trước khi mở tính phí/Trial.
