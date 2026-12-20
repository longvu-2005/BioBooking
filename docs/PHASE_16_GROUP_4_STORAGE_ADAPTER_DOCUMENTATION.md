# Phase 16 – Group 4: Storage Adapter & LocalStorageAdapter

## 1. Kiến trúc Storage Abstraction Layer

Tầng lưu trữ file cho Hybrid Website Builder được đặt tại `backend/src/website/storage/` để tách biệt hoàn toàn nghiệp vụ quản lý Website Asset (`websiteService`) khỏi cơ chế lưu trữ vật lý (`fs`, thư mục local, hoặc Cloud Object Storage trong tương lai).

Các module thuộc tầng này:
- `StorageAdapter.js`: Contract lớp cơ sở (`StorageAdapter`) và hàm kiểm tra `assertValidStorageAdapter()`.
- `LocalStorageAdapter.js`: Triển khai lưu trữ trên hệ thống file cục bộ cho môi trường development/self-hosted.
- `storageFactory.js`: Khởi tạo tập trung (`createStorageAdapter`, `getStorageAdapter`, `resetStorageAdapter`) dựa trên biến môi trường.
- `storageKeyUtils.js`: Chuẩn hóa `storageKey` và khóa chặt đường dẫn vật lý trong `rootDir`.
- `storageErrors.js`: Tạo lỗi vận hành có cấu trúc (`storageCode`, `statusCode`, `isOperational = true`) không làm lộ thông tin đường dẫn nội bộ.
- `index.js`: Export điểm vào thống nhất cho các service backend.

---

## 2. Contract `StorageAdapter`

Mọi adapter phải kế thừa hoặc triển khai đầy đủ 5 phương thức sau:

| Phương thức | Tham số | Kết quả trả về | Mô tả |
|---|---|---|---|
| `save(buffer, options)` | `Buffer`, `{ prefix?, mimeType?, extension? }` | `Promise<{ storageKey, mimeType, size, publicUrl }>` | Lưu Buffer với tên file ngẫu nhiên (UUID), không ghi đè file đã có |
| `get(storageKey)` | `string` | `Promise<{ buffer, storageKey, size }>` | Đọc Buffer từ storage theo `storageKey` hợp lệ |
| `delete(storageKey)` | `string` | `Promise<{ deleted, storageKey }>` | Xóa file theo `storageKey`; trả `deleted: false` nếu file không còn tồn tại |
| `exists(storageKey)` | `string` | `Promise<boolean>` | Kiểm tra file vật lý có tồn tại không; trả `false` an toàn nếu key không hợp lệ |
| `getPublicUrl(storageKey)` | `string` | `string \| null` | Trả về URL phân phối công khai nếu đã cấu hình cơ chế serving, hoặc `null` |

---

## 3. Cấu trúc & Cơ chế hoạt động của `LocalStorageAdapter`

- **Thư mục gốc (`rootDir`)**:
  - Ưu tiên `options.rootDir`, sau đó đến `process.env.STORAGE_LOCAL_ROOT`.
  - Mặc định development: `path.resolve(process.cwd(), "storage", "website-assets")` (nằm ngoài `src/` và không tự expose qua `express.static`).
  - Tự động tạo thư mục khi `createIfMissing !== false`.
- **Lưu file (`save`)**:
  - Kiểm tra `Buffer.isBuffer(buffer)` và `buffer.length > 0`.
  - Sinh tên file vật lý hoàn toàn bằng `crypto.randomUUID()` (bỏ qua hoàn toàn `originalName` từ client).
  - Xác định phần mở rộng từ `mimeType` hợp lệ (`image/jpeg` -> `jpg`, `image/png` -> `png`, `image/webp` -> `webp`) hoặc `extension` an toàn.
  - Ghi file bằng `fs.promises.writeFile(..., { flag: "wx" })` để đảm bảo không bao giờ ghi đè file đang tồn tại (`STORAGE_CONFLICT` nếu trùng).
- **Quy tắc `storageKey` & Chống Path Traversal**:
  - Chỉ chấp nhận ký tự `[a-zA-Z0-9._/-]`, tối đa 512 ký tự.
  - Từ chối ngay mọi chuỗi chứa null byte (`\0`), backslash (`\`), ký tự `%` (encoded traversal như `%2e%2e%2f`), dấu `:` (drive letter), đường dẫn bắt đầu/kết thúc bằng `/`, hoặc segment `.` / `..`.
  - Sử dụng `path.resolve` + `path.relative(rootResolved, targetPath)` và `fs.promises.realpath` để bảo đảm cả đường dẫn logic lẫn symlink đều nằm hoàn toàn bên trong `rootDir`.
  - Mọi lỗi I/O và giá trị trả về tuyệt đối không chứa đường dẫn tuyệt đối của máy chủ.

---

## 4. Cấu hình Environment Variables

| Biến môi trường | Mặc định (Development) | Production | Ý nghĩa |
|---|---|---|---|
| `STORAGE_PROVIDER` | `local` (nếu bỏ trống) | **Bắt buộc cấu hình** (`local` hoặc provider được hỗ trợ; thiếu hoặc sai sẽ throw `STORAGE_CONFIG_ERROR`) | Chọn Storage Adapter đang dùng |
| `STORAGE_LOCAL_ROOT` | `<cwd>/storage/website-assets` | Đường dẫn thư mục lưu trữ chỉ định | Thư mục gốc cho `LocalStorageAdapter` |
| `STORAGE_PUBLIC_BASE_URL` | `null` | Base URL HTTP/relative khi có kênh phân phối an toàn | Tiền tố tạo `publicUrl` trong `getPublicUrl()` |

---

## 5. Giới hạn hiện tại & Phần cố ý chưa triển khai trong Group 4

1. **Chưa có cơ chế Public Delivery / Static Serving:** `express.static` chưa được bật cho thư mục upload nhằm tránh rủi ro phục vụ file tùy tiện khi chưa có route/header bảo mật (`X-Content-Type-Options: nosniff`). Do đó `getPublicUrl()` mặc định trả `null` nếu chưa cấu hình `STORAGE_PUBLIC_BASE_URL`.
2. **Chưa tích hợp Upload API & Multer:** Các endpoint `POST /api/website/assets`, `GET /api/website/assets`, `DELETE /api/website/assets/:assetId`, kiểm tra magic bytes, và lưu metadata vào `dbo.WebsiteAssets` thuộc phạm vi **Group 5**.
3. **Chưa có Asset Library UI & Inspector Picker:** Giao diện quản lý ảnh và `assetsMap` trên `ComponentRenderer` thuộc phạm vi **Group 6**.
4. **Chưa triển khai Cloud Adapter:** Không tạo Cloud Adapter giả trong Group 4; khi cần tích hợp S3/R2/Azure Blob, chỉ cần tạo class kế thừa `StorageAdapter` (triển khai đủ 5 phương thức) và đăng ký thêm nhánh `provider` trong `storageFactory.js` mà không cần sửa `websiteService`.

---

## 6. Cách chạy kiểm thử Group 4

```powershell
node "C:\Users\Long\.gemini\antigravity\brain\8de8f91a-232e-4868-8e8d-ea41fadce52e\scratch\test-phase16-group4-storage.js"
```

Bộ test tự tạo thư mục tạm trong `os.tmpdir()` và tự xóa sạch sau khi chạy xong.
