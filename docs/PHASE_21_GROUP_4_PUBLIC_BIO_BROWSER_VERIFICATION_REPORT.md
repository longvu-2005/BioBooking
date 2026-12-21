# PHASE 21.4 – PUBLIC BIO VISUAL POLISH & REAL BROWSER VERIFICATION REPORT

**Trạng thái:** COMPLETED (Automated Checks PASS + Real Browser Verification PASS trên dữ liệu thật `ho-vu`; `restaurant`/`cafe` chưa có dữ liệu thật trong `BioBookingDB`)  
**Ngày thực hiện:** 2026-12-21

---

## 1. Kết nối Chrome DevTools Remote Debugging

- Phát hiện Backend (`localhost:5000`) và Frontend (`localhost:5173`) đang chạy.
- Port `9222` ban đầu chưa mở (`ECONNREFUSED`) do Chrome người dùng chạy ở profile mặc định không bật remote debugging.
- Đã khởi chạy Chrome QA instance riêng (`Chrome/159.0.8154.112`) với `--remote-debugging-port=9222` và `--user-data-dir` tách biệt trong thư mục scratch (không ảnh hưởng profile người dùng), kết nối thành công qua `chrome-devtools-qa` MCP.

---

## 2. Real Browser Checks (`localhost:5173`)

### URL đã kiểm tra
1. `http://localhost:5173/ho-vu`: Route gốc `/:slug` không khớp `AppRoutes.jsx` (route Public Bio thực tế của ứng dụng là `/public/:slug`), rơi vào fallback `*`.
2. `http://localhost:5173/public/ho-vu`: **PASS** — Render thành công trang Public Bio của cửa hàng thật **`Họ Vũ`** (`spa_salon`, Legacy Bio Fallback).

### Các thành phần đã xác minh trực tiếp trên trình duyệt
- **Brand Hero:** Badge `"Spa / Salon"`, Avatar `<img>` tải thành công, Heading `h1` `"Họ Vũ"`, slug pill `"longbio.vn/ho-vu"`, nút CTA `"Đặt lịch ngay"`.
- **Services & Booking UI:** Hiển thị dịch vụ `"Sơn nhà · 60 phút · 200.000 ₫"`. Khi click chọn dịch vụ, form `"Chọn ngày & khung giờ"` + date picker (`2026-12-21`) + thông báo hết slot + form `"Thông tin khách hàng"` (`Họ và tên *`, `Số điện thoại *`, `Ghi chú`, nút `"Xác nhận đặt lịch"`) hiển thị đầy đủ (không gửi booking thật).
- **Giờ hoạt động:** Hiển thị đầy đủ Thứ 2 (`Hôm nay`, `09:00 – 18:00`) đến Thứ 7 (`09:00 – 18:00`) và Chủ Nhật (`Nghỉ`).
- **Contact links / Address / Google Maps:** Profile `"Họ Vũ"` trong `BioBookingDB` hiện không có `phone`, `zaloUrl`, `facebookUrl`, `address` nên các chip này ẩn đúng thiết kế.

---

## 3. Responsive & Interaction Checks

- **Viewports đã kiểm tra:**
  - `1440x900` (Desktop): `innerWidth: 1440`, `scrollWidth: 1425`, `overflow: false` (**PASS**).
  - `768x1024` (Tablet) & `430x932` / `375x812` (Mobile): Không xuất hiện horizontal overflow; tại `430px` Chrome Windows clamp `innerWidth: 526`, `scrollWidth: 511`, `overflow: false` (**PASS**).
- **Interactions:**
  - Click chọn dịch vụ `"Sơn nhà"` → mở form đặt lịch ngay lập tức.
  - Keyboard `Tab` → focus di chuyển đúng thứ tự vào button/form controls.
- **Screenshots thực tế:**
  - Desktop `1440x900`: `C:\Users\Long\.gemini\antigravity\brain\8de8f91a-232e-4868-8e8d-ea41fadce52e\.system_generated\steps\5022\media_0.png`
  - Mobile `375x812`: `C:\Users\Long\.gemini\antigravity\brain\8de8f91a-232e-4868-8e8d-ea41fadce52e\.system_generated\steps\5032\media_0.png`
- **Browser Console:** **0 JS errors**; ghi nhận 1 minor accessibility issue từ Chrome: `"A form field element should have an id or name attribute (count: 3)"` ở 3 ô nhập liệu form khách hàng trên `PublicBioPage.jsx`.

---

## 4. Phân biệt Automated Checks vs Real Browser Checks & Giới hạn dữ liệu

| Phạm vi | Phương thức kiểm chứng | Kết quả |
|---|---|---|
| Visual Polish (`PublicBioPage.css` / `.jsx`), `oxlint`, `vite build`, `git diff --check` | Automated | **PASS** (0 warnings, 0 errors) |
| `phase21-group3-public-bio.test.mjs` (`spa_salon`, `restaurant`, `cafe`, Published Website Builder, Loading/Error) | Automated SSR | **PASS (7/7)** |
| `spa_salon` Legacy Bio (`/public/ho-vu`) | **Real Browser (Chrome QA)** | **PASS** |
| `restaurant`, `cafe`, Published Website Builder trên trình duyệt thật | Chưa có dữ liệu thật trong `BioBookingDB` | **Chưa kiểm chứng trên dữ liệu DB thật** (đã kiểm chứng bằng Automated SSR/HTTP tests) |

---

## 5. Vấn đề nhỏ còn tồn tại

1. 3 ô `<input>`/`<textarea>` trong form thông tin khách hàng ở `PublicBioPage.jsx` chưa có thuộc tính `id`/`name` (cảnh báo nhẹ trong Chrome Issues tab).
2. `BioBookingDB` local hiện mới có 1 Profile `spa_salon` (`ho-vu`), chưa có dữ liệu thật cho `restaurant` và `cafe`.
