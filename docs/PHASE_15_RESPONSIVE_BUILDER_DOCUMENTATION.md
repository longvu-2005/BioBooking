# Phase 15 – Responsive Builder Documentation

**Trạng thái:** COMPLETED (Groups 1–4)  
**Schema Version:** `1` (không thay đổi Database schema hoặc tạo migration)

---

## 1. Tổng quan Phase 15

Phase 15 hoàn thiện trải nghiệm xây dựng và xem trước website đa thiết bị (**Desktop**, **Tablet**, **Mobile**) trên LongBio Hybrid Website Builder, đồng bộ từ Engine, History, Inspector, Layers, Canvas đến Shared Renderer và Viewport Hook.

---

## 2. Kiến trúc Responsive Builder

1. **State điều khiển thiết bị trong Builder (`WebsiteBuilderPage.jsx`):** Quản lý `device` (`"desktop" | "tablet" | "mobile"`) từ `BuilderToolbar` và truyền xuống `BuilderLeftSidebar`, `BuilderCanvas`, `BuilderInspector`.
2. **Engine (`styleUpdateEngine.js`):** Cung cấp `setNodeVisibility`, `copyDesktopStylesToBreakpoint`, `resetNodeStyles`, `countBreakpointOverrides`, `canUseResponsiveOverride`, `resolveInspectorPropertyState`.
3. **History (`historyEngine.js`):** Mọi thay đổi Document (visibility, copy desktop, bulk reset, per-property override/reset) đều đi qua `pushHistoryState` và đồng bộ `selectedNode` qua `resolveSelectedNode`.
4. **Shared Renderer (`WebsiteRenderer.jsx`, `SectionRenderer.jsx`, `BlockRenderer.jsx`, `ComponentRenderer.jsx`, `styleUtils.js`):** Render nhất quán giữa Builder, Preview và Public context dựa trên `device` và `mode`.
5. **Public Viewport Hook (`useViewportDevice.js`):** Phát hiện viewport thực tế của trình duyệt mà không can thiệp vào lựa chọn thủ công trong Builder.

---

## 3. Breakpoint Desktop / Tablet / Mobile

| Breakpoint | Chiều rộng (`useViewportDevice`) | Canvas Frame trong Builder |
| --- | --- | --- |
| `mobile` | `<= 767px` (`MOBILE_MAX: 767`) | `.wb-canvas-frame--mobile` (`max-width: 390px`) |
| `tablet` | `768px .. 1080px` (`TABLET_MAX: 1080`) | `.wb-canvas-frame--tablet` (`max-width: 768px`) |
| `desktop` | `>= 1081px` | `.wb-canvas-frame--desktop` (`max-width: 1120px`) |

- `WebsiteBuilderPage.css` có `@media (max-width: 1080px)` và `@media (max-width: 768px)` chỉ phục vụ bố cục shell của trình chỉnh sửa (sidebar/canvas/inspector), không xung đột với ngưỡng `767px / 1080px` của Renderer/Hook.

---

## 4. Visibility Data Model

- Cấu trúc `node.visibility` chuẩn: `{ desktop: boolean, tablet: boolean, mobile: boolean }`.
- Node không khai báo `visibility` hoặc thiếu key mặc định hiển thị (`true`) qua `isNodeVisibleOnDevice(visibility, device)`.
- `setNodeVisibility(document, nodeId, breakpoint, visible)` cập nhật immutable, trả `{ ok: true, noOp: true }` nếu trạng thái không đổi, không ảnh hưởng breakpoint khác, và bảo toàn `props`, `styles`, `layout`, `responsive`, `children`.

---

## 5. Responsive Style / Layout Overrides

- `desktop` chỉnh trực tiếp `node.styles` / `node.layout`.
- `tablet` chỉnh `node.responsive.tablet.styles` / `layout`.
- `mobile` chỉnh `node.responsive.mobile.styles` / `layout`.
- Khi breakpoint chưa có override, `resolveInspectorPropertyState` hiển thị giá trị kế thừa từ base (`isInherited: true`, badge `Kế thừa`).
- Các thuộc tính không hỗ trợ responsive (`canUseResponsiveOverride === false`) hiển thị badge `Desktop only` và bị khóa (`disabled`) trên Tablet/Mobile.
- Quy tắc mặc định Mobile khi không có override: Grid mặc định `1` cột và Flex `direction` mặc định `"column"`; khi có override rõ ràng trên Mobile thì override được ưu tiên sử dụng.

---

## 6. Copy Desktop và Reset Breakpoint

- **`copyDesktopStylesToBreakpoint(document, nodeId, breakpoint)`** (`breakpoint` chỉ nhận `"tablet"` hoặc `"mobile"`):
  - Chỉ sao chép các thuộc tính `styles` và `layout` từ Desktop mà `canUseResponsiveOverride` cho phép và `validateStylePropertyValue` hợp lệ.
  - Không sao chép Desktop-only properties, `props`, `children`, `id`, hoặc `visibility`.
  - Giữ nguyên mọi responsive key ngoài phạm vi copy và không ảnh hưởng breakpoint còn lại.
  - Trả `noOp: true` nếu dữ liệu không đổi.
- **Bulk Reset (`resetNodeStyles(document, nodeId, { includeLayout: true, breakpoint })`):**
  - Xóa sạch `responsive[breakpoint].styles` và `responsive[breakpoint].layout` của breakpoint đích; giữ nguyên Desktop, breakpoint còn lại, `visibility`, `props`, `children`.
- **UI Confirmation (`BuilderInspector.jsx`):**
  - Khu vực `Responsive Utilities` chỉ hiển thị khi `device` là `tablet` hoặc `mobile`, có hộp xác nhận inline (`Xác nhận` / `Hủy`, không dùng `window.confirm`).

---

## 7. Override Counter

- `countBreakpointOverrides(node, breakpoint)` đếm chính xác tổng số key trong `node.responsive[breakpoint].styles` và `node.responsive[breakpoint].layout`.
- Không đếm `visibility`, không đếm `desktop` hoặc breakpoint khác.
- Nút `Reset toàn bộ {Tablet|Mobile}` tự động `disabled` khi `overrideCount === 0`.

---

## 8. Layers Visibility Badges

- `BuilderLeftSidebar.jsx` nhận `device` và dùng `isNodeVisibleOnDevice(node.visibility, device)` cho cả `Section` và `LayerTreeNode` (kể cả nested components).
- Node bị ẩn trên `device` hiện tại hiển thị badge `Ẩn` (`wb-layer-vis-badge--hidden`, icon `FiEyeOff`) và làm mờ nhẹ row; node hiển thị có icon `FiEye`.
- `Section` bị ẩn không làm sai trạng thái visibility độc lập của các component con.
- Không sửa Document JSON và giữ nguyên các thao tác chọn, reorder, move, duplicate, delete.

---

## 9. Canvas Hidden Elements Toggle

- `WebsiteBuilderPage.jsx` quản lý UI-only state `showHiddenElements` (mặc định `true` để giữ nguyên hành vi Builder cũ hiển thị mờ node ẩn).
- Nút toggle trong `BuilderCanvas.jsx` meta bar (`Đang hiện phần tử ẩn` / `Đang ẩn phần tử tắt`) cho phép ẩn tạm các node đang tắt trên breakpoint hiện tại để xem bố cục sạch hơn.
- State này không nằm trong Document JSON, không tạo History snapshot, và không ảnh hưởng `mode === "preview"`.

---

## 10. `useViewportDevice`

- File: `frontend/src/features/website/renderer/useViewportDevice.js`.
- Export `VIEWPORT_BREAKPOINTS`, `resolveDeviceFromWidth(width)` và hook `useViewportDevice(defaultDevice = "desktop")`.
- SSR-safe (`typeof window === "undefined"` trả `defaultDevice`), dùng `window.matchMedia` (fallback `resolveDeviceFromWidth(window.innerWidth)`), lắng nghe `change`, `resize`, `orientationchange`, và cleanup đầy đủ khi unmount.

---

## 11. Builder và Public Renderer Separation

- **Builder Mode (`WebsiteBuilderPage.jsx`):** Dùng `device` do `BuilderToolbar` chọn thủ công; `useViewportDevice` không ghi đè lựa chọn này; `showHiddenElements` chỉ có tác dụng khi `mode === "builder"`.
- **Preview / Public Mode:** Luôn ẩn hoàn toàn node có `isNodeVisibleOnDevice(node.visibility, device) === false` (`return null`); Public Website / Public Preview sử dụng `useViewportDevice`.

---

## 12. Undo/Redo Behavior

- `setNodeVisibility`, `copyDesktopStylesToBreakpoint`, `resetNodeStyles` (Bulk Reset), `setNodeStyleProperty`, `resetNodeStyleProperty` đều đi qua `pushHistoryState`.
- Thao tác `noOp: true` hoặc bấm `Hủy` trong xác nhận inline không tạo History snapshot.
- UI-only states (`showHiddenElements`, `activeTab`, `pendingRespConfirm`) không đi vào History.

---

## 13. Validation và Giới hạn hiện tại

- Backend `documentValidator.js` kiểm tra `visibility` boolean cho `desktop`, `tablet`, `mobile`, cùng toàn bộ 38 style/layout properties, applicability và responsive whitelist.
- Không cho phép raw CSS, arbitrary HTML/JS hoặc `dangerouslySetInnerHTML`.

---

## 14. Test Coverage và Kết quả kiểm thử (Phase 12–15)

- **Tổng regression:** **153 / 153 PASS**, **0 FAIL**, exit code **0**:
  - `test-phase12-group2.js`: **13/13 PASS**
  - `test-phase13-group1-dnd.mjs`: **16/16 PASS**
  - `test-phase13-group2-dnd.mjs`: **9/9 PASS**
  - `test-phase13-group3-history.mjs`: **16/16 PASS**
  - `test-phase13-group4-a11y.mjs`: **11/11 PASS**
  - `test-phase14-group1-design.mjs`: **25/25 PASS**
  - `test-phase14-group2-inspector.mjs`: **15/15 PASS**
  - `test-phase14-group3-inspector.mjs`: **10/10 PASS**
  - `test-phase14-group4-inspector.mjs`: **10/10 PASS**
  - `test-phase14-group5-inspector.mjs`: **7/7 PASS**
  - `test-phase14-group6-audit.mjs`: **4/4 PASS**
  - `test-phase15-group1-visibility.mjs`: **8/8 PASS**
  - `test-phase15-group2-utilities.mjs`: **4/4 PASS**
  - `test-phase15-group3-ux.mjs`: **5/5 PASS**
- **Lint (`oxlint`):** 0 warnings, 0 errors.
- **Build (`vite build`):** thành công (175 modules).

---

## 15. Manual QA Checklist (Browser Runtime QA)

1. Mở Builder trên trình duyệt thật, chuyển `Desktop` / `Tablet` / `Mobile` và xác nhận khung Canvas + Toolbar đồng bộ.
2. Trong tab `Advanced`, bật/tắt `Responsive Visibility` trên từng thiết bị và kiểm tra badge `Ẩn` trên `Layers` + `is-hidden-on-device` trên Canvas.
3. Bật/tắt nút `Đang hiện phần tử ẩn` trên Canvas meta bar và xác nhận có thể chọn lại node ẩn từ `Layers`.
4. Ở `Tablet` / `Mobile`, thử `Sao chép từ Desktop` và `Reset toàn bộ {Tablet|Mobile}` với cả `Hủy` và `Xác nhận`, sau đó thử `Ctrl+Z` / `Ctrl+Shift+Z`.
5. Kiểm tra Preview Mode ở cả 3 thiết bị đảm bảo node bị ẩn không hiển thị.

---

## 16. Known Limitations và Technical Debt

1. Chưa chạy Browser Runtime QA thực tế trên trình duyệt cho Phase 14 & Phase 15.
2. Chưa kiểm thử `resize` / `orientationchange` của `useViewportDevice` trên trình duyệt thật.
3. `backgroundGradient` đã có ở Registry/Validator/Renderer nhưng chưa có Inspector control.
4. Tab `Content` hiện vẫn hiển thị read-only `props` từ Phase 14.
