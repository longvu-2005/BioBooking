# Phase 17 – Group 4: Version History & Version Detail API

## 1. APIs đã triển khai

### 1.1. `GET /api/website/pages/:pageId/versions`
- **Mục đích:** Lấy danh sách lịch sử các phiên bản đã Publish của một Page theo thứ tự `VersionNumber DESC`.
- **Query Parameters:**
  - `page`: số nguyên dương `>= 1`, mặc định `1`.
  - `limit`: số nguyên từ `1` đến `50`, mặc định `10`.
  - Tham số không hợp lệ (số âm, `0`, số thập phân, chuỗi không phải số, `limit > 50`) → HTTP `400`.
- **Response (`200`):**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "...",
          "pageId": "...",
          "versionNumber": 2,
          "note": "Second release",
          "createdAt": "2026-12-20T...",
          "createdBy": "...",
          "createdByName": "Chủ Tiệm A"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 10,
        "totalItems": 2,
        "totalPages": 1
      }
    }
  }
  ```
- Không tải `DocumentJson` trong truy vấn danh sách. Nếu Page chưa từng Publish → `200`, `items: []`, `totalItems: 0`.

### 1.2. `GET /api/website/pages/:pageId/versions/:versionId`
- **Mục đích:** Xem chi tiết snapshot bất biến của một phiên bản.
- **Response (`200`):**
  - `id`, `pageId`, `versionNumber`, `documentJson` (đã parse thành JSON object), `note`, `createdAt`, `createdBy`, `createdByName`.
- **Ownership & Isolation:** Dùng một truy vấn `INNER JOIN dbo.WebsitePages p ON p.Id = v.PageId` kiểm tra đồng thời `v.Id = @VersionId AND v.PageId = @PageId AND p.SiteId = @SiteId`. Nếu sai Page, sai Site hoặc không tồn tại → `404`.

---

## 2. Immutable Snapshots & Security
- Toàn bộ endpoint chỉ đọc (`GET`), không có route sửa/xóa `WebsitePageVersions`.
- Tất cả truy vấn đều dùng SQL parameterized (`@PageId`, `@SiteId`, `@VersionId`, `@Offset`, `@Limit`).
- `SiteId` luôn suy ra từ `JWT -> Profiles.Id -> WebsiteSites.Id`.

---

## 3. Test Results, Mock DB vs SQL Server & Technical Debt
- `backend/test-phase17-group4-version-history.mjs`: **4/4 nhóm test PASS** (bao quát đủ 30 kịch bản: Auth `401`, Owner isolation `404`, cross-page version `404`, empty history `200`, `VersionNumber DESC`, phân trang `OFFSET/FETCH` không trùng, `limit=50`, invalid query `400`, parsed `documentJson` + `createdByName`, immutable snapshot sau Save/Publish, không có route `PUT`/`DELETE`, lỗi DB trả `500` an toàn).
- **Mock DB vs SQL Server thật:** Test chạy trên mock SQL pool; thực thi `OFFSET/FETCH` và `JOIN` trên SQL Server 2022 Express thật chưa chạy trong sandbox do không kết nối `localhost:1433`.
- **Technical Debt:** Restore Version API, Unpublish API, Version History UI và Public Website integration chưa triển khai (thuộc Groups 5–7).
