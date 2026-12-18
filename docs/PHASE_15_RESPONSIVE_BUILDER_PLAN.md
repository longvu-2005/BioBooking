# Phase 15 – Responsive Builder: Implementation Plan

**Trạng thái:** PLANNING / CHỜ PHÊ DUYỆT (Chưa triển khai code)  
**Tiền đề đã hoàn thành:** Phase 12 (Builder Foundation), Phase 13 (Drag & Drop Engine), Phase 14 (Design System & Inspector – Groups 1–6 APPROVED).  
**Schema Version:** Giữ nguyên `schemaVersion = 1` (không thay đổi Database schema hoặc tạo migration).

---

## 1. Khảo sát hiện trạng (Inventory)

### A. Chức năng đã hoàn thành
1. **Desktop / Tablet / Mobile Viewport Switching & Canvas Sizing:**
   - `WebsiteBuilderPage.jsx` quản lý state `device` (`"desktop" | "tablet" | "mobile"`).
   - `BuilderToolbar.jsx` có cụm nút chuyển thiết bị (`Desktop`, `Tablet 768px`, `Mobile 390px`).
   - `BuilderCanvas.jsx` và `WebsiteBuilderPage.css` co giãn khung `.wb-canvas-frame--desktop` (`1120px`), `.wb-canvas-frame--tablet` (`768px`), `.wb-canvas-frame--mobile` (`390px`).
2. **Responsive Styles & Layout Engine + Inspector:**
   - `stylePropertyRegistry.js` đánh dấu `responsiveSupported`, `styleUpdateEngine.js` kiểm tra `canUseResponsiveOverride`, `BuilderInspector` (Style, Layout, Advanced) hiển thị trạng thái `Kế thừa` / `Override` / `Desktop only`, hỗ trợ chỉnh và reset từng property theo breakpoint.
   - `styleUtils.js` (`mergeResponsiveStyles`, `mergeResponsiveLayout`, `resolveGridAndGapStyles`) áp dụng thứ tự ưu tiên `responsive[device] -> base -> props -> default`, đồng thời giữ quy tắc Mobile mặc định `1` cột và Flex `direction = "column"` khi chưa có override.
3. **Preview theo Breakpoint & Touch-friendly Operations:**
   - `BuilderToolbar` + `BuilderCanvas` hỗ trợ Preview Mode ở cả 3 thiết bị.
   - Phase 13 Group 4 đã hoàn thiện nút Lên/Xuống, phím tắt `Alt+↑/↓`, `Chuyển tới...` (Move to Target) và responsive tablet inspector (`769px–1080px`).

### B. Chức năng đang có nhưng chưa đầy đủ
1. **Responsive Visibility (`node.visibility`):**
   - **Đã có:** Backend `documentValidator.js` (`validateVisibility`) đã validate `{ desktop, tablet, mobile }` boolean; `styleUtils.js` (`isNodeVisibleOnDevice`) và `SectionRenderer.jsx` / `ComponentRenderer.jsx` đã ẩn node ở `mode === "preview"` và làm mờ (`is-hidden-on-device`) kèm badge `Ẩn trên ${device}` ở `mode === "builder"`.
   - **Thiếu:** Chưa có hàm cập nhật `visibility` qua `historyEngine` và chưa có UI toggle `Desktop / Tablet / Mobile` trong Inspector (hiện tab `Advanced` chỉ hiển thị read-only trong `PropertyTable`).
2. **Reset Responsive Overrides hàng loạt:**
   - **Đã có:** `styleUpdateEngine.js` đã triển khai `resetNodeStyles(document, nodeId, { includeLayout: true, breakpoint })`, nhưng Inspector hiện chỉ gọi `resetNodeStyleProperty` cho từng property đơn lẻ.
   - **Thiếu:** Chưa có nút UI trong Inspector để reset toàn bộ overrides của `tablet` hoặc `mobile` trên node đang chọn về kế thừa Desktop.

### C. Chức năng hoàn toàn chưa triển khai
1. **Copy Desktop settings to Tablet / Mobile:** Chưa có helper copy có chọn lọc các property hỗ trợ responsive từ `desktop` sang `tablet` hoặc `mobile` (lọc qua `canUseResponsiveOverride` để không vi phạm Backend Validator).
2. **Responsive Editing UX trên Left Sidebar & Canvas:**
   - `BuilderLeftSidebar.jsx` (cây Layers) chưa hiển thị chỉ báo node đang bị ẩn trên thiết bị hiện tại hoặc đang có responsive overrides.
   - Chưa có nút toggle trên Canvas meta bar để tạm ẩn hoàn toàn các phần tử có `visibility[device] === false` khi muốn xem bố cục thực tế mà không cần chuyển sang Preview.
3. **Auto Viewport Breakpoint Hook (`useViewportDevice`):** `WebsiteRenderer` hiện nhận `device` qua prop; cần một hook `matchMedia` chuẩn hóa cho ngữ cảnh Public/Preview thực tế khi không truyền cứng `device`.

---

## 2. Kế hoạch chia Groups cho Phase 15

### Group 1 – Responsive Visibility Engine & Inspector Controls
1. **Mục tiêu:** Cho phép Owner bật/tắt hiển thị Section và Component độc lập trên `Desktop`, `Tablet`, `Mobile` từ Inspector và hỗ trợ Undo/Redo.
2. **Chức năng:**
   - Tạo `setNodeVisibility(document, nodeId, breakpoint, visible)` trong `styleUpdateEngine.js` (immutable, trả `noOp: true` nếu giá trị không đổi, đồng bộ với `documentValidator.validateVisibility`).
   - Nối handler `handleUpdateVisibility` qua `pushHistoryState` và `resolveSelectedNode` trong `WebsiteBuilderPage.jsx`.
   - Thêm nhóm điều khiển **Hiển thị theo thiết bị (Visibility)** (3 toggle buttons `Desktop`, `Tablet`, `Mobile`) vào tab `Advanced` của `BuilderInspector.jsx` (thay cho dòng JSON thô trong `PropertyTable`).
3. **File dự kiến tạo/sửa:**
   - `frontend/src/features/website/engine/styleUpdateEngine.js`
   - `frontend/src/features/website/builder/AdvancedInspector.jsx`
   - `frontend/src/features/website/builder/BuilderInspector.jsx`
   - `frontend/src/features/website/builder/WebsiteBuilderPage.jsx`
   - `frontend/src/features/website/builder/WebsiteBuilderPage.css`
4. **Backend:** Không cần thay đổi (`documentValidator.js` đã hỗ trợ `visibility`).
5. **Database:** Không thay đổi.
6. **Test cases & Acceptance Criteria:**
   - Toggle `visibility.mobile = false` trên Section & Component → `validateWebsiteDocument` PASS.
   - SSR `mode === "preview"` trên `mobile` trả về `null`; `desktop` và `tablet` vẫn render bình thường.
   - SSR `mode === "builder"` trên `mobile` gắn class `is-hidden-on-device` và badge `Ẩn trên mobile`.
   - Undo/Redo khôi phục đúng `visibility`; thao tác `noOp` không tạo history entry.
7. **Dependencies:** Phase 14 Group 5.
8. **Rủi ro & giới hạn:** Nếu Owner ẩn tất cả component trên Mobile mà Canvas ẩn hẳn thì không click chọn lại được; do đó giữ mặc định làm mờ (`0.45`) trong Builder Mode.

---

### Group 2 – Breakpoint Bulk Reset & Copy Desktop Utilities
1. **Mục tiêu:** Bổ sung thao tác đặt lại toàn bộ responsive overrides của một thiết bị và sao chép nhanh cấu hình hợp lệ từ Desktop sang Tablet/Mobile.
2. **Chức năng:**
   - Thêm helper `copyDesktopStylesToBreakpoint(document, nodeId, targetBreakpoint)` trong `styleUpdateEngine.js`: chỉ sao chép những key có `canUseResponsiveOverride(nodeKind, nodeType, key) === true` (cả `styles` và `layout`), bỏ qua property `Desktop only`, trả `noOp: true` nếu không có thay đổi.
   - Thêm thanh công cụ nhỏ khi `device !== "desktop"` trong `BuilderInspector.jsx`:
     - Hiển thị số lượng override hiện có trên `tablet`/`mobile`.
     - Nút **Reset toàn bộ {device}** (gọi `resetNodeStyles(doc, id, { includeLayout: true, breakpoint: device })`).
     - Nút **Sao chép từ Desktop** (gọi `copyDesktopStylesToBreakpoint`).
3. **File dự kiến tạo/sửa:**
   - `frontend/src/features/website/engine/styleUpdateEngine.js`
   - `frontend/src/features/website/builder/BuilderInspector.jsx`
   - `frontend/src/features/website/builder/WebsiteBuilderPage.jsx`
   - `frontend/src/features/website/builder/WebsiteBuilderPage.css`
4. **Backend:** Không cần thay đổi.
5. **Database:** Không thay đổi.
6. **Test cases & Acceptance Criteria:**
   - Copy Desktop → Tablet chỉ copy `responsiveSupported` props, KHÔNG copy `fontFamily`, `width`, `borderWidth`, `opacity`, `boxShadow` → `validateWebsiteDocument` PASS.
   - Bulk reset Mobile chỉ xóa `responsive.mobile`, giữ nguyên `desktop` và `responsive.tablet`.
   - Undo khôi phục đầy đủ overrides trước khi bulk reset hoặc copy.
7. **Dependencies:** Phase 15 Group 1.
8. **Rủi ro & giới hạn:** Không ghi đè ngược từ Tablet/Mobile lên Desktop; không cho phép copy sang `"desktop"`.

---

### Group 3 – Responsive Editing UX & Public Viewport Hook
1. **Mục tiêu:** Nâng cao trải nghiệm chỉnh sửa đa thiết bị trên Layers/Canvas và cung cấp hook nhận diện thiết bị thực tế cho Shared Renderer.
2. **Chức năng:**
   - Cập nhật `BuilderLeftSidebar.jsx` (Layers tree): hiển thị badge nhỏ khi node đang ẩn trên `device` hiện tại hoặc có responsive override trên `device`.
   - Thêm tùy chọn toggle **"Ẩn phần tử đã tắt"** (UI-only state, không vào History) trên thanh meta của `BuilderCanvas.jsx` để Owner xem nhanh bố cục Mobile/Tablet sạch sẽ.
   - Tạo hook `useViewportDevice` (`frontend/src/features/website/renderer/useViewportDevice.js`) dùng `window.matchMedia` (`<= 768px` → `mobile`, `769px..1080px` → `tablet`, `> 1080px` → `desktop`) sẵn sàng cho Public Renderer.
   - Kiểm tra Drag & Drop slot và nested `Columns`/`Grid` trên frame `768px` và `390px` không bị tràn ngang.
3. **File dự kiến tạo/sửa:**
   - `frontend/src/features/website/builder/BuilderLeftSidebar.jsx`
   - `frontend/src/features/website/builder/BuilderCanvas.jsx`
   - `frontend/src/features/website/builder/WebsiteBuilderPage.jsx`
   - `frontend/src/features/website/builder/WebsiteBuilderPage.css`
   - `frontend/src/features/website/renderer/useViewportDevice.js`
4. **Backend:** Không cần thay đổi.
5. **Database:** Không thay đổi.
6. **Test cases & Acceptance Criteria:**
   - Thay đổi `hideHiddenNodesOnCanvas` UI state không tạo history entry.
   - Layers hiển thị đúng badge ẩn/override theo `device`.
   - `resolveDeviceFromWidth(width)` (pure function trong `useViewportDevice.js`) map chính xác `390 -> mobile`, `768 -> mobile`, `769 -> tablet`, `1080 -> tablet`, `1081 -> desktop`.
7. **Dependencies:** Phase 15 Group 2.
8. **Rủi ro & giới hạn:** Hook `useViewportDevice` có fallback an toàn `"desktop"` khi `window` không tồn tại (SSR).

---

### Group 4 – Phase 15 Regression & Documentation
1. **Mục tiêu:** Kiểm thử hồi quy toàn bộ Phase 12–15 và hoàn thiện tài liệu Phase 15.
2. **Chức năng:**
   - Chạy toàn bộ test Phase 12–15 (bao gồm SSR visibility, bulk reset, copy desktop, mobile defaults, inheritance, history).
   - Chạy lint (`oxlint`), build (`vite build`), backend syntax check, `git diff --check`.
   - Tạo `docs/PHASE_15_RESPONSIVE_BUILDER_DOCUMENTATION.md` và cập nhật `docs/DEVELOPMENT_ROADMAP.md`.
3. **Backend / Database:** Không thay đổi.
4. **Dependencies:** Phase 15 Groups 1–3.
