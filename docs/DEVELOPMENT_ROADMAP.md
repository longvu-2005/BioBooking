# LongBio / BioBooking – Development Roadmap & Technical Log

## Current Stack
- **Frontend:** React 19 + Vite, React Router DOM v7, Axios, React Icons, CSS Variables + Plain CSS
- **Backend:** Node.js + Express 5 (`Routes -> Controllers -> Services -> mssql ConnectionPool`)
- **Database:** Microsoft SQL Server 2022 Express (`BioBookingDB`) – **0 schema migrations required; all 6 existing tables used as-is**
- **Auth:** JWT (`jsonwebtoken`), `bcryptjs`, Google Identity Services (`google-auth-library`), OTP Email (`nodemailer`)

---

## Completed Phases (Phase 2.1 – Phase 8)

### Phase 2.1 – Dashboard Completion
- **Status:** COMPLETED
- **Key Changes:** Sync `AuthContext` on Profile `404`, Axios `401` response interceptor -> `auth:unauthorized`, error/empty state separation on `DashboardPage`, `address`/`phone`/`longbio.vn/{slug}` consistency on `ProfilePreview` & `PublicBioCard`.

### Phase 3 – Services Management
- **Status:** COMPLETED
- **Backend APIs (`/api/services`):** `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/toggle`, `DELETE /:id` (`409` if service has bookings).
- **Frontend:** `ServicesPage.jsx` (`/dashboard/services`) with search, status filter, add/edit modal, toggle, delete.

### Phase 4 – Availability Management
- **Status:** COMPLETED
- **Backend APIs (`/api/availabilities`):** `GET /`, `PUT /` (atomic SQL transaction for 7 days, validates `StartTime < EndTime` when open and `SlotInterval > 0`).
- **Frontend:** `AvailabilityPage.jsx` (`/dashboard/availability`).

### Phase 5 – Booking Engine & Management
- **Status:** COMPLETED
- **Backend APIs (`/api/bookings`):** `GET /`, `PATCH /:id/status` (`pending -> confirmed|cancelled`, `confirmed -> completed|cancelled`).
- **Concurrency:** `SERIALIZABLE` SQL transaction + `UPDLOCK, HOLDLOCK` overlap check on `(ProfileId, BookingDate)` in `bookingService.createBookingForProfile`.
- **Frontend:** `BookingsPage.jsx` (`/dashboard/bookings`) with status tabs, date filter, search, and status actions.

### Phase 6 – Public Bio & Customer Booking
- **Status:** COMPLETED
- **Backend APIs (`/api/public`):** `GET /:slug`, `GET /:slug/slots`, `POST /:slug/bookings` (no JWT required; hides inactive accounts/services and never exposes `AccountId` or `Email`).
- **Frontend:** `PublicBioPage.jsx` (`/public/:slug`).

### Phase 7 – Notifications & Settings
- **Status:** COMPLETED
- **Backend APIs:** `GET /api/notifications` (Owner-scoped booking notifications), `PUT /api/auth/account`, `PUT /api/auth/change-password`.
- **Frontend:** Live Notification Bell dropdown in `Header.jsx` + `SettingsPage.jsx` (`/dashboard/settings`).

### Phase 8 – Admin Management & Reports
- **Status:** COMPLETED
- **Backend APIs (`/api/admin`):** `GET /overview`, `GET /owners`, `PATCH /owners/:id/toggle-active`, `GET /shops` (`403` for non-admin).
- **Frontend:** `AdminDashboardPage.jsx` (`/admin`).

---

### Phase 11 – Booking Engine Reliability & Business Rules
- **Status:** COMPLETED
- **Summary by Group:**
  - **Group 1 – Backend Booking Validation & Lifecycle:** Standardized `Asia/Ho_Chi_Minh` date/time and calendar date validation (`isValidCalendarDate`, `getNowInHoChiMinh`, `isBookingEndedInHoChiMinh`), unified `validateBookingSlot` between `GET /api/public/:slug/slots` and `POST /api/public/:slug/bookings` (enforcing `SlotInterval` from `openMins`, closing boundary, and past-slot rejection), added shop-level `dbo.Profiles WITH (UPDLOCK, HOLDLOCK)` lock inside `SERIALIZABLE` transaction, enforced `completed` only at/after expected service end time, and added optimistic concurrency (`AND Status = @ExpectedStatus`) returning `409` on concurrent `updateBookingStatus`.
  - **Group 2 – Frontend Booking Experience:** Updated `PublicBioPage.jsx` & `PublicBioPage.css` to clear `selectedSlot` immediately on service/date change, prevent stale slot overwrites via `slotsRequestIdRef` + `AbortController`, distinguish loading / API error (with Retry) / unconfigured availability / day off / no slots, block invalid submissions, and recover from `409` by clearing `selectedSlot`, reloading slots, and preserving customer inputs.
  - **Group 3 – Integration & API Contract:** Verified end-to-end contract parity across `publicService`, `bookingService`, `PublicBioPage.jsx`, and `BookingsPage.jsx`; updated `BookingsPage.jsx` to reload bookings on HTTP `409` using request-ID-bound `pendingPreserveErrorRef` so stale booking state is replaced while keeping the conflict alert visible.
  - **Group 4 – Business Testing & Concurrency:** Executed controlled boundary unit tests (`test-phase11-group4-unit.js`) and isolated SQL Server (`BioBookingDB`) integration & concurrency tests (`test-phase11-group4-sqlserver.js`) with strict ID-only transactional cleanup.
  - **Group 5 – Regression & Documentation:** Re-verified all business rules, syntax/lint/build/diff checks, call sites, and updated roadmap documentation.
- **Verified Group 4 Test Results:**
  - Calendar date validation (valid end-of-month/year dates accepted; invalid dates like `2026-02-29`, `2026-02-30`, `2026-04-31` rejected `400`) and `Asia/Ho_Chi_Minh` past/exact-now/future time boundaries.
  - `SlotInterval` calculated from `openMins` (e.g., `09:15` open + `30m` interval), business hours (`< openMins` / `> closeMins` rejected `400`, ending exactly at `closeMins` allowed), and `IsDayOff = 1` handling.
  - `pending` and `confirmed` hold slots (blocking overlapping bookings with `409`); `cancelled` releases slots; adjacent bookings succeed.
  - Repeated same-slot concurrency (3 rounds × 5 concurrent requests): `1` success + `4` HTTP `409` per round, `0` SQL Deadlock `1205`, verified by independent `SELECT COUNT(*)`.
  - Concurrent adjacent slots (`13:15` & `14:15` with 60m duration): both succeeded (`2/2`).
  - Concurrent `updateBookingStatus` (`confirmed -> completed` vs `cancelled`): `1` success + `1` HTTP `409`, verified by independent `SELECT Status`; `completed` immutability enforced.
  - Database baseline counts verified identical before and after strict ID-only cleanup.
- **Test Gaps (Not Run):**
  - Browser E2E tests for `PublicBioPage` and `BookingsPage` have not been executed.
  - HTTP E2E tests through live Express routes for Phase 11 have not been executed.
  - Email/notification flows and features outside Phase 11 scope were not part of this phase.

---

### Phase 14 – Design System & Inspector
- **Status:** COMPLETED
- **Documentation:** `docs/PHASE_14_DESIGN_SYSTEM_DOCUMENTATION.md`
- **Summary by Group:**
  - **Group 1 – Design System Foundation & Style Property Engine:** Established 38-property metadata-driven `STYLE_PROPERTY_REGISTRY` across 8 categories, immutable `styleUpdateEngine.js`, `styleUtils.js` responsive/CSS mapping (`resolveGridAndGapStyles`, `mergeResponsiveStyles`, `mergeResponsiveLayout`), and full Frontend/Backend applicability & responsive parity (`section` `columns` responsive).
  - **Group 2 – Typography & Color Inspector:** Implemented `TypographyColorInspector.jsx` (7 Typography props + Text Color & Background Color with `theme.primaryColor` swatches, validation, reset, inheritance/override states) and forwarded text/background inline styles in `ComponentRenderer.jsx`.
  - **Group 3 – Spacing, Dimensions & Border Inspector:** Extracted `StyleControlPrimitives.jsx` and implemented `SpacingDimensionsBorderInspector.jsx` (`padding*`, `marginTop/Bottom`, `gap`, 6 Dimensions with `auto`/`100%`/`none`/px, 4 Border props) with `border*` forwarding on `Button`, `Booking`, and `Image`.
  - **Group 4 – Layout Inspector:** Implemented `LayoutInspector.jsx` (`display`, `direction`, `align`, `justify`, `flexWrap`, `columns`, `gridRows`, `rowGap`, `columnGap`) without duplicating `gap`, fixed `Columns` flex/block display preservation and explicit mobile `direction` override.
  - **Group 5 – Advanced Inspector Integration:** Implemented `AdvancedInspector.jsx` (`opacity`, `boxShadow` presets) above technical metadata in the `Advanced` tab, with `boxShadow` forwarding on `Button` and `Booking` and `Desktop only` enforcement.
  - **Group 6 – Design System Regression & Documentation:** Verified 38-property Frontend/Backend parity across all 14 node types, zero `dangerouslySetInnerHTML`, full SSR Inspector/Renderer smoke tests, and documented the Design System.
- **Test Gaps (Not Run):**
  - Browser Runtime QA for Phase 14 Inspector UI has not been executed yet.

---

### Phase 15 – Responsive Builder
- **Status:** COMPLETED
- **Documentation:** `docs/PHASE_15_RESPONSIVE_BUILDER_DOCUMENTATION.md`
- **Summary by Group:**
  - **Group 1 – Responsive Visibility Engine & Inspector Controls:** Implemented `setNodeVisibility` in `styleUpdateEngine.js` with History Undo/Redo, wired `Responsive Visibility` (`Desktop`, `Tablet`, `Mobile`) toggles and hidden-device alert into `AdvancedInspector.jsx`, compatible with `isNodeVisibleOnDevice` across Builder and Preview.
  - **Group 2 – Breakpoint Bulk Reset & Copy Desktop Utilities:** Implemented `copyDesktopStylesToBreakpoint` (copying only `canUseResponsiveOverride`-allowed styles/layout) and `countBreakpointOverrides`, wired `Responsive Utilities` bar with inline confirmation (`Xác nhận` / `Hủy`) and `Reset toàn bộ {Tablet|Mobile}` in `BuilderInspector.jsx` via `resetNodeStyles`.
  - **Group 3 – Responsive Editing UX & Public Viewport Hook:** Added device-aware visibility badges in `BuilderLeftSidebar.jsx`, UI-only `showHiddenElements` toggle in `BuilderCanvas.jsx` (forwarding through `WebsiteRenderer`, `SectionRenderer`, `BlockRenderer`, `ComponentRenderer` for `mode === "builder"` only), and SSR-safe `useViewportDevice.js` (`<=767px` mobile, `768–1080px` tablet, `>=1081px` desktop).
  - **Group 4 – Regression & Documentation:** Verified all 14 Phase 12–15 test suites (`153/153 PASS`), lint (`0` warnings/errors), build, `git diff --check`, and documented Phase 15.
- **Test Gaps (Not Run):**
  - Browser Runtime QA for Phase 15 UI and live browser `resize` / `orientationchange` testing of `useViewportDevice` have not been executed yet.
