# Phase 14 – Design System & Inspector Documentation

## 1. Kiến trúc Design System

Design System của **LongBio Hybrid Website Builder** được xây dựng theo mô hình metadata-driven với một nguồn sự thật duy nhất (Single Source of Truth), đồng bộ xuyên suốt 4 tầng:

1. **Property Registry** (`frontend/src/features/website/design/stylePropertyRegistry.js` & `backend/src/website/componentRegistry.js`): Định nghĩa 38 thuộc tính an toàn, kiểu dữ liệu, min/max, enum, applicability theo node type và khả năng responsive.
2. **Style Update Engine** (`frontend/src/features/website/engine/styleUpdateEngine.js`): Thực thi cập nhật immutable vào Document JSON (`node.styles`, `node.layout`, `node.responsive[bp]`), trả `noOp: true` khi giá trị không đổi và tích hợp với `historyEngine.js` để hỗ trợ Undo/Redo.
3. **Backend Validator** (`backend/src/website/documentValidator.js`): Xác thực toàn bộ Document JSON ở server trước khi lưu `DraftJson` / `PublishedJson` (chặn raw CSS, kiểm tra whitelist, range, enum, applicability, và responsive rules).
4. **Shared Renderer & Inspector** (`styleUtils.js`, `ComponentRenderer.jsx`, `SectionRenderer.jsx`, `BuilderInspector.jsx` + 4 panel chuyên biệt): Ánh xạ an toàn sang inline React styles và render đồng nhất trên Builder Canvas, Preview và Public Site.

---

## 2. Danh sách Property Registry (38 Properties)

| Category | Property Keys | Target Group | Value Type / Constraints | Responsive |
| --- | --- | --- | --- | :---: |
| **typography** (7) | `fontFamily` | `styles` | `enum`: `inherit`, `Inter`, `Be Vietnam Pro`, `Playfair Display`, `Roboto`, `Montserrat` | `false` |
| | `fontSize` | `styles` | `number`: `10..96` (`px`) | `true` |
| | `fontWeight` | `styles` | `enum`: `300`, `400`, `500`, `600`, `700`, `800` | `false` |
| | `lineHeight` | `styles` | `number`: `1..3` | `false` |
| | `letterSpacing` | `styles` | `number`: `-2..20` (`px`) | `false` |
| | `textAlign` | `styles` | `enum`: `left`, `center`, `right`, `justify` | `true` |
| | `textDecoration` | `styles` | `enum`: `none`, `underline`, `line-through` | `false` |
| **colors** (1) | `color` | `styles` | `color`: HEX, RGB/RGBA, `transparent` | `false` |
| **background** (2) | `backgroundColor` | `styles` | `color`: HEX, RGB/RGBA, `transparent` | `true` |
| | `backgroundGradient` | `styles` | `enum`: `none`, `lavender-soft`, `purple-vibrant`, `rose-pastel`, `warm-cream` | `false` |
| **spacing** (6) | `paddingTop`, `paddingRight`, `paddingBottom`, `paddingLeft`, `marginTop`, `marginBottom` | `styles` | `number`: `0..240` (`px`) | `true` |
| **dimensions** (6) | `width`, `height` | `styles` | `dimension`: `"auto"`, `"100%"`, `20..2000` (`px`) | `false` |
| | `minWidth`, `minHeight` | `styles` | `number`: `0..2000` (`px`) | `false` |
| | `maxWidth` | `styles` | `dimension`: `"100%"`, `"none"`, `80..2000` (`px`) | `true` |
| | `maxHeight` | `styles` | `dimension`: `"none"`, `20..2000` (`px`) | `false` |
| **border** (4) | `borderWidth` | `styles` | `number`: `0..20` (`px`) | `false` |
| | `borderStyle` | `styles` | `enum`: `none`, `solid`, `dashed`, `dotted` | `false` |
| | `borderColor` | `styles` | `color`: HEX, RGB/RGBA, `transparent` | `false` |
| | `borderRadius` | `styles` | `number`: `0..200` (`px`) | `true` |
| **effects** (2) | `opacity` | `styles` | `number`: `0..1` | `false` |
| | `boxShadow` | `styles` | `enum`: `none`, `sm`, `md`, `lg`, `soft-purple` | `false` |
| **layout** (10) | `display` | `layout` | `enum`: `flex`, `grid`, `block` | `false` |
| | `direction` | `layout` | `enum`: `row`, `column` | `true` |
| | `align` | `layout` | `enum`: `stretch`, `flex-start`, `center`, `flex-end`, `baseline` | `false` |
| | `justify` | `layout` | `enum`: `flex-start`, `center`, `flex-end`, `space-between`, `space-around`, `space-evenly` | `false` |
| | `flexWrap` | `layout` | `enum`: `nowrap`, `wrap` | `false` |
| | `columns` | `layout` | `number`: `1..12` | `true` |
| | `gridRows` | `layout` | `number`: `1..12` | `false` |
| | `gap` | `layout` | `number`: `0..128` (`px`) | `true` |
| | `rowGap`, `columnGap` | `layout` | `number`: `0..128` (`px`) | `false` |

---

## 3. Property Categories

8 categories được khai báo trong `DESIGN_CATEGORIES`:
`typography`, `colors`, `background`, `spacing`, `dimensions`, `border`, `effects`, `layout`.

---

## 4. Component Applicability

- `TEXT_CAPABLE_TYPES` (`Heading`, `Text`, `Button`, `Pricing`, `Services`, `Booking`, `Contact`, `SocialLinks`, `Footer`): áp dụng nhóm `typography` và `color`.
- `BOX_CAPABLE_TYPES` (`section` + 13 components): áp dụng `backgroundColor`, `spacing`, `dimensions`, `border`, `effects`.
- `GRADIENT_CAPABLE_TYPES` (`section`, `Columns`, `Grid`, `Button`, `Booking`): áp dụng `backgroundGradient`.
- `CONTAINER_TYPES` (`section`, `Columns`, `Grid`): áp dụng `display`, `direction`, `align`, `justify`, `flexWrap`, `gridRows`, `rowGap`, `columnGap`.
- `GRID_GAP_CAPABLE_TYPES` (`section`, `Columns`, `Grid`, `Gallery`, `Services`, `Pricing`): áp dụng `columns` và `gap`.

---

## 5. Responsive Rules

- Ba breakpoint hợp lệ: `desktop` (base `node.styles` / `node.layout`), `tablet` (`node.responsive.tablet.*`), `mobile` (`node.responsive.mobile.*`).
- Một property chỉ chỉnh được trên `tablet`/`mobile` khi thỏa đồng thời:
  1. `propDef.responsiveSupported === true`.
  2. Thuộc `SECTION_RESPONSIVE_PROPERTIES` (nếu là `section`: `paddingTop`, `paddingRight`, `paddingBottom`, `paddingLeft`, `gap`, `columns`, `direction`, `backgroundColor`) hoặc thuộc `compDef.responsiveProperties` của component tương ứng.
- Property không hỗ trợ responsive hiển thị badge `Desktop only` và trạng thái `disabled` ở Tablet/Mobile.
- Thứ tự ưu tiên khi render (`resolveGridAndGapStyles` & `mergeResponsiveLayout`):
  `responsive[device].layout` → `baseLayout` (`node.layout`) → `props` (`node.props`) → `default`.
- Quy tắc Mobile mặc định: nếu không có override `responsive.mobile.layout`, Grid mặc định `1` cột và Flex `direction` mặc định `"column"`; khi có override hợp lệ trên Mobile thì override được ưu tiên sử dụng.

---

## 6. Style Update Engine

- `setNodeStyleProperty(document, nodeId, propKey, value, breakpoint)`: kiểm tra breakpoint, node existence, applicability, value validation, responsive permission; trả `{ ok: true, document, noOp: true }` nếu giá trị không đổi; ngược lại clone immutable và ghi vào đúng `styles` hoặc `layout`.
- `removeNodeStyleProperty` / `resetNodeStyleProperty`: xóa thuộc tính khỏi base hoặc breakpoint override, khôi phục kế thừa hoặc mặc định CSS.
- `resolveInspectorPropertyState(node, nodeKind, propKey, breakpoint)`: trả `{ value, hasExplicitValue, isInherited, isResponsiveEditable, defaultValue }`.

---

## 7. Undo/Redo Integration

- Mọi thao tác cập nhật/reset từ Inspector đi qua `WebsiteBuilderPage.handleUpdateStyleProperty` và `handleResetStyleProperty`.
- Chỉ gọi `pushHistoryState` khi `!result.noOp && result.ok`.
- Sau mỗi thao tác hoặc Undo/Redo, `resolveSelectedNode` đồng bộ lại `selectedNode` để Inspector và Canvas luôn khớp với `history.present`.

---

## 8. Backend Validation

- `backend/src/website/documentValidator.js` dùng `STYLE_VALUE_RULES`, `SAFE_STYLE_PROPERTIES`, `SAFE_LAYOUT_PROPERTIES`, `isPropertyApplicableToNode`, `SECTION_RESPONSIVE_PROPERTIES` và `COMPONENT_REGISTRY[type].responsiveProperties` để từ chối `400` mọi payload sai kiểu, ngoài range, ngoài whitelist, sai applicability hoặc sai responsive breakpoint.

---

## 9. Renderer CSS Mapping

- `mergeResponsiveStyles`: chuyển đổi số sang `px` cho `NUMERIC_PIXEL_KEYS` (giữ nguyên số thuần cho `lineHeight` và `opacity`), ánh xạ `boxShadow` qua `SHADOW_PRESETS` và `backgroundGradient` qua `GRADIENT_PRESETS`, tự động đặt `borderStyle: "solid"` khi có `borderWidth` mà chưa đặt `borderStyle`.
- `mergeResponsiveLayout` & `resolveGridAndGapStyles`: áp dụng `display`, `flexDirection`, `flexWrap`, `alignItems`, `justifyContent`, `gridTemplateColumns`, `gridTemplateRows`, `gap`, `rowGap`, `columnGap`.
- `ComponentRenderer.jsx`: forward `textInlineStyles` tới các phần tử văn bản bên trong `Heading`, `Text`, `Button`, `Services`, `Pricing`, `Booking`, `Contact`, `SocialLinks`, `Footer`; forward `backgroundColor`, `border*`, `boxShadow` trực tiếp tới `.wb-cta-btn` (`Button`) và `.wb-booking-preview` (`Booking`); forward `borderRadius` tới `.wb-image-placeholder` (`Image`).

---

## 10. Inspector Tabs và Chức năng

`BuilderInspector.jsx` tổ chức thành 4 tab:
- **Content**: Hiển thị thông tin `props` của component hoặc số lượng con trực tiếp của `section`.
- **Style**: Gồm `TypographyColorInspector` (Typography + Text/Background Color) và `SpacingDimensionsBorderInspector` (Spacing + `gap`, Dimensions, Border).
- **Layout**: `LayoutInspector` điều khiển Flexbox / Grid / Block và `columns` (lọc bỏ `gap` để tránh trùng lặp với tab `Style`).
- **Advanced**: `AdvancedInspector` điều khiển Effects (`opacity`, `boxShadow`) phía trên bảng thông số kỹ thuật & visibility.

---

## 11. Cách thêm một Property mới an toàn

1. Thêm định nghĩa vào `STYLE_PROPERTY_REGISTRY` trong `frontend/src/features/website/design/stylePropertyRegistry.js`.
2. Đồng bộ `SAFE_STYLE_PROPERTIES` / `SAFE_LAYOUT_PROPERTIES`, `PROPERTY_APPLICABILITY_GROUPS` trong `backend/src/website/componentRegistry.js` và `STYLE_VALUE_RULES` / `validateLayoutObject` trong `backend/src/website/documentValidator.js`.
3. Nếu hỗ trợ responsive, cập nhật `SECTION_RESPONSIVE_PROPERTIES` (cả FE `styleUpdateEngine.js` và BE `componentRegistry.js`) hoặc `responsiveProperties` của component liên quan (`componentDefinitions.js` và BE `componentRegistry.js`).
4. Cập nhật `styleUtils.js` (và `ComponentRenderer.jsx` / `SectionRenderer.jsx` nếu CSS nội bộ cần forward).
5. Bổ sung control vào panel Inspector tương ứng và chạy `test-phase14-group6-audit.mjs` để xác nhận parity FE/BE/Renderer.

---

## 12. Các giới hạn hiện tại

1. `backgroundGradient` đã được khai báo đầy đủ ở Registry, Backend Validator và `styleUtils.js`, nhưng chưa mở UI control trong Inspector.
2. Chưa có trình chỉnh sửa `props` trực tiếp trong tab `Content` (thuộc phạm vi giai đoạn sau).
3. Chưa thực hiện Browser Runtime QA trực tiếp trên trình duyệt cho toàn bộ UI Inspector của Phase 14.
