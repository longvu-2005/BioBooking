# PHASE 22.5 – PUBLIC BIO BROWSER VERIFICATION REPORT

- **Project:** LongBio / BioBooking
- **Verification Date:** 2026-12-24
- **Target URL:** `http://localhost:5173/public/ho-vu`
- **Chrome QA Endpoint:** `http://127.0.0.1:9222` (`Chrome/159.0.8154.112`, isolated `--user-data-dir` scratch profile)
- **Overall Status:** **MCP CONNECTION FIXED & LIVE `spa_salon` VERIFICATION PASSED** (items requiring missing DB data remain **NOT TESTED**)

---

## 1. Chrome DevTools MCP Connection Resolution

- **Nguyên nhân trước đó:** Sau khi server restart hoặc khi Chrome QA không còn chạy dưới dạng tiến trình nền giữ cổng `9222`, `chrome-devtools-qa` MCP báo `ECONNREFUSED 127.0.0.1:9222` (hoặc trước đó tìm `DevToolsActivePort` khi port `9222` chưa mở).
- **Cách khắc phục:** Khởi chạy Chrome QA bằng tiến trình nền `IsDaemon: true` (`Start-Process ... -Wait`) với `--remote-debugging-port=9222` và `--user-data-dir` riêng trong thư mục scratch (không đụng chạm profile Chrome cá nhân mặc định).
- **Xác nhận kết nối:**
  - `http://127.0.0.1:9222/json/version` -> `Chrome/159.0.8154.112`, `webSocketDebuggerUrl` hợp lệ.
  - `chrome-devtools-qa` `list_pages` -> liệt kê thành công `1: Họ Vũ | LongBio (http://localhost:5173/public/ho-vu)`.

---

## 2. Dữ liệu thực tế trên `BioBookingDB` (`ho-vu`)

- `Slug`: `ho-vu`, `ShopName`: `Họ Vũ`, `BusinessType`: `spa_salon`
- `AvatarUrl`: loaded (`474x592`, `complete: true`, `naturalWidth: 474`)
- `CoverImageUrl`: `null` (hiển thị gradient fallback đúng thiết kế)
- `PublicEmail`, `Phone`, `Address`, `ZaloUrl`, `FacebookUrl`, `InstagramUrl`, `TikTokUrl`, `WebsiteUrl`: `null` (không render chip rỗng)
- `ActiveGalleryCount`: `0` (không render section Gallery rỗng)
- `ActiveServicesCount`: `1` (`Sơn nhà`, `60 phút`, `200.000 ₫`)
- `PublishedPagesCount`: `0` (Legacy Bio Fallback)

---

## 3. Kết quả kiểm tra Browser Verification

| Hạng mục | Trạng thái | Chi tiết thực tế quan sát được |
|---|---|---|
| Kết nối `chrome-devtools-qa` MCP (`127.0.0.1:9222`) | **PASS** | `list_pages`, `evaluate_script`, `resize_page`, `take_screenshot`, `list_console_messages`, `list_network_requests` hoạt động |
| Hero, Shop Name, Business Type, Slug, Avatar, Cover fallback | **PASS** | `Họ Vũ`, `Spa / Salon`, `longbio.vn/ho-vu`, Avatar `474x592` (`naturalWidth: 474`), không broken image |
| Services, Weekly Hours, CTA (`Đặt lịch ngay`) | **PASS** | 1 dịch vụ hiển thị đầy đủ; 7 ngày giờ hoạt động; click dịch vụ mở form `#pub-date` và gọi `GET /api/public/ho-vu/slots` (`200`) |
| Không gửi booking thật | **PASS** | Chỉ mở date/slots picker, không submit form |
| Responsive Desktop (`1440x900`) | **PASS** | `innerWidth: 1440`, `scrollWidth: 1425`, `overflow: false`, `heroWidth: 680`, CTA visible |
| Responsive Tablet (`768x1024`) | **PASS** | `innerWidth: 768`, `scrollWidth: 753`, `overflow: false`, `heroWidth: 680` |
| Responsive Mobile (`resize_page` 430 / 375) | **PASS (at min desktop window `500px`)** | Desktop Chrome window clamp ở `innerWidth: 500`, `scrollWidth: 485`, `overflow: false`, `heroWidth: 453`; full-page screenshot lưu tại `steps/5601/media_0.png` |
| Console Errors | **PASS (0 errors)** | Chỉ có 1 browser autofill issue không chặn: `[issue] A form field element should have an id or name attribute (count: 3)` |
| Network Requests | **PASS (0 HTTP >= 400)** | `GET /api/public/ho-vu/slots?...` trả `[200]` |
| Cover Image, Gallery, Lightbox, `Escape`, Contact/Social links, Google Maps | **NOT TESTED** | Profile `ho-vu` trong `BioBookingDB` chưa có dữ liệu các trường này (`null` / `0`) |
| `restaurant`, `cafe`, `personal_brand`, Multi-Store slug switching, Published Website Builder | **NOT TESTED** | `BioBookingDB` hiện chỉ có 1 Profile `spa_salon` (`ho-vu`) với `PublishedPagesCount = 0` |

---

## 4. Vấn đề nhỏ ghi nhận (không sửa ngoài phạm vi)

1. Form đặt lịch trên `PublicBioPage.jsx` có 3 trường input (`Họ và tên`, `Số điện thoại`, `Ghi chú`) chưa có `id` hoặc `name` attribute (Chrome DevTools ghi nhận 1 autofill `[issue]` mức thông báo, không phải lỗi JS). Có thể bổ sung `id`/`name` ở đợt polish sau.
2. Để Browser E2E kiểm tra trực tiếp `Gallery`, `CoverImageUrl`, `Social Links`, `restaurant`, `cafe`, `personal_brand`, và `Published Website Builder`, cần có dữ liệu mẫu tương ứng trong `BioBookingDB`.
