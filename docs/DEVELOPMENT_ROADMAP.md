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

---

### Phase 16 – Templates & Asset Management
- **Status:** COMPLETED (Groups 1–8)
- **Plan & Documentation:**
  - `docs/PHASE_16_TEMPLATES_ASSET_MANAGEMENT_PLAN.md`
  - `docs/PHASE_16_GROUP_4_STORAGE_ADAPTER_DOCUMENTATION.md`
  - `docs/PHASE_16_GROUP_5_ASSET_API_DOCUMENTATION.md`
  - `docs/PHASE_16_GROUP_6_ASSET_LIBRARY_UI_DOCUMENTATION.md`
  - `docs/PHASE_16_GROUP_7_ASSET_VALIDATION_DOCUMENTATION.md`
  - `docs/PHASE_16_FINAL_COMPLETION_REPORT.md`
- **Summary by Group:**
  - **Group 1 – Template System Foundation & Template Schema:** Implemented backend template schema validator (`templateValidator.js`), independent document instantiator (`templateInstantiator.js`), and immutable `systemTemplateRegistry` (`templateRegistry.js`) with 3 system templates (`schemaVersion = 1`).
  - **Group 2 – Template Catalog, Preview & Apply APIs:** Implemented `GET /api/website/templates`, `GET /api/website/templates/:templateId`, `GET /api/website/templates/:templateId/preview`, and `POST /api/website/pages/from-template`.
  - **Group 3 – Template Gallery & Blank Page UI:** Implemented Create Page flow (`CreatePageModal.jsx`, `TemplatePreviewModal.jsx`, `slugUtils.js`) integrated into `WebsitePagesPage.jsx` with category filter, debounced search, Blank Page option, and `WebsiteRenderer` preview (`desktop`/`tablet`/`mobile`).
  - **Group 4 – StorageAdapter & LocalStorageAdapter:** Implemented provider-agnostic `StorageAdapter` contract, `LocalStorageAdapter` (UUID filenames, `wx` non-overwrite, path-traversal & realpath containment guards, no absolute path leaks), and `storageFactory.js` (`STORAGE_PROVIDER`, `STORAGE_LOCAL_ROOT`, `STORAGE_PUBLIC_BASE_URL`).
  - **Group 5 & 5.1 – Asset Upload & Management APIs + Assets Map + Delete Hardening:** Implemented `POST /api/website/assets` (magic-bytes JPEG/PNG/WebP check, `<= 2MB`, SVG blocked, DB-fail storage rollback), `GET /api/website/assets`, `GET /api/website/assets/:assetId`, signed Owner preview delivery (`GET /api/website/assets/:assetId/file`), published-only public delivery (`GET /api/public/assets/:assetId`), `DELETE /api/website/assets/:assetId` (transactional `UPDLOCK/HOLDLOCK`, Draft/Published `409 ASSET_IN_USE` reference scan, atomic Soft Delete without sync physical deletion), and `assetsMap` integration in `websiteService.js`, `ComponentRenderer.jsx`, and `WebsiteBuilderPage.jsx`.
  - **Group 6 – Asset Library UI & Builder Integration:** Implemented `AssetLibraryPanel.jsx`, `AssetLibraryModal.jsx`, `ContentInspector.jsx` (`Image` & `Gallery` up to 24 items, reorder, remove, Undo/Redo via `updateComponentProps`), `Assets` tab in `BuilderLeftSidebar.jsx`, and frontend Asset API wrappers in `websiteService.js`.
  - **Group 7 – Cross-Site Asset Validation & Lifecycle Hardening:** Implemented parameterized `validateDocumentAssetOwnership` (`assetOwnershipValidator.js`) wired into `createPage`, `createPageFromTemplate`, and `savePageDraft` (`400 INVALID_ASSET_REFERENCE` on missing/soft-deleted/cross-site assets without mutating DB).
  - **Group 8 – Full Regression & Documentation:** Verified all 20 Phase 12–16 test suites + Phase 11 Booking unit tests, backend syntax (25 files), frontend lint/build, `git diff --check`, and documented Phase 16 completion.
- **Test Gaps & Limitations (Not Run / Deferred):**
  - Live SQL Server 2022 Express integration tests (Group 2 DB tests and live SQL transaction checks for Groups 5/7) have not been executed in the offline sandbox.
  - Browser Runtime QA for Phase 16 UI has not been executed yet.
  - Publish Page & Restore Version APIs are not implemented yet and remain scheduled for Phase 17.
  - **Next Phase:** Phase 17 – Save, Publish & Versioning.

---

### Phase 17 – Save, Publish & Versioning
- **Status:** COMPLETED (Groups 1–8 implemented and verified via unit/mock-DB/SSR tests, ESLint, Vite build, and syntax checks; live SQL Server concurrency tests and Browser Runtime QA remain deferred/blocked by offline sandbox)
- **Plan & Architecture:** `docs/PHASE_17_SAVE_PUBLISH_VERSIONING_PLAN.md`
- **Final Report:** `docs/PHASE_17_FINAL_COMPLETION_REPORT.md`
- **Groups:**
  - **Group 1 – Architecture & Save/Publish Workflow:** COMPLETED. Audited SQL schema (`WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets`, `CK_WebsitePages_PublishedStateConsistency`), backend services, frontend Builder/Toolbar/Public state, and locked Save/Publish/Unpublish/History/Restore/Public integration design.
  - **Group 2 – Draft Save & Optimistic Locking:** COMPLETED. Hardened `savePageDraft` inside `sql.Transaction` (`UPDLOCK, HOLDLOCK`, `409 DRAFT_VERSION_CONFLICT`, in-transaction `validateDocumentAssetOwnership`), implemented 5-state Save tracking (`saved`, `dirty`, `saving`, `error`, `conflict`) + `beforeunload` guard in `WebsiteBuilderPage.jsx` / `BuilderToolbar.jsx` / `saveStateUtils.js`, and documented in `docs/PHASE_17_GROUP_2_DRAFT_SAVE_DOCUMENTATION.md`.
  - **Group 3 – Publish & Unpublish API + Published Snapshot:** COMPLETED (Publish API). Implemented atomic `POST /api/website/pages/:pageId/publish` (`publishPage` in `websiteService.js` with `sql.Transaction`, `UPDLOCK/HOLDLOCK`, `409 DRAFT_VERSION_CONFLICT`, `validateWebsiteDocument`, `validateDocumentAssetOwnership`, `WebsitePageVersions` snapshot insert, `PublishedJson`/`PublishedVersion`/`IsPublished`/`PublishedAt` & `WebsiteSites.Status = 'published'`), verified via `backend/test-phase17-group3-publish.mjs` (5/5 groups PASS) and documented in `docs/PHASE_17_GROUP_3_PUBLISH_DOCUMENTATION.md` (Unpublish API deferred per Group 3 scope).
  - **Group 4 – Version History & Version Detail:** COMPLETED. Implemented read-only `GET /api/website/pages/:pageId/versions` (strict `page`/`limit <= 50` pagination, `VersionNumber DESC`, lightweight summary without `DocumentJson`, `Accounts.FullName` join) and `GET /api/website/pages/:pageId/versions/:versionId` (single JOIN enforcing `VersionId` + `PageId` + `SiteId`, parsed `documentJson`), verified via `backend/test-phase17-group4-version-history.mjs` (4/4 groups PASS) and documented in `docs/PHASE_17_GROUP_4_VERSION_HISTORY_DOCUMENTATION.md`.
  - **Group 5 – Restore Version:** COMPLETED. Implemented atomic `POST /api/website/pages/:pageId/versions/:versionId/restore` (`restorePageVersion` in `websiteService.js` with `sql.Transaction`, `UPDLOCK/HOLDLOCK`, `409 DRAFT_VERSION_CONFLICT`, `validateWebsiteDocument`, strict `validateDocumentAssetOwnership` rejecting soft-deleted/cross-site assets with `400 INVALID_ASSET_REFERENCE`, and full `Published*` isolation), verified via `backend/test-phase17-group5-restore-version.mjs` (5/5 groups PASS) and documented in `docs/PHASE_17_GROUP_5_RESTORE_VERSION_DOCUMENTATION.md`.
  - **Group 6 – Builder Save/Publish/History UI Integration:** COMPLETED. Implemented `publishPage`, `listPageVersions`, `getPageVersionById`, `restorePageVersion` in `websiteService.js`, pure workflow actions in `versioningActions.js`, `PublishConfirmModal.jsx`, `VersionHistoryModal.jsx`, `VersionDetailModal.jsx`, `RestoreConfirmModal.jsx`, and `BuilderToolbar.jsx` (`Draft Preview`, `Lịch sử`, `Publish`, pending-draft badge), verified via `phase17-group6-builder-versioning.test.mjs` (5/5 groups PASS) and documented in `docs/PHASE_17_GROUP_6_BUILDER_VERSIONING_UI_DOCUMENTATION.md`.
  - **Group 7 – Public Website & Asset Integration:** COMPLETED. Implemented `POST /api/website/pages/:pageId/unpublish` (`unpublishPage`), `GET /api/public/:slug/website`, `GET /api/public/:slug/pages/:pageSlug`, `UnpublishConfirmModal.jsx`, `PublicWebsitePage.jsx`, `PublicBookingWidget.jsx` (connected to Phase 11 Booking Engine on `mode="public"`), and `PublicBioPage.jsx` published-page integration with legacy fallback; verified via `test-phase17-group7-public-website.mjs` (3/3 groups PASS) and `phase17-group7-public-website.test.mjs` (3/3 groups PASS), documented in `docs/PHASE_17_GROUP_7_PUBLIC_WEBSITE_DOCUMENTATION.md`.
  - **Group 8 – Regression & Documentation:** COMPLETED. Hardened consistent lock ordering (`WebsiteSites` -> `WebsitePages` with `UPDLOCK, HOLDLOCK`) across `publishPage` and `unpublishPage`, added concurrent Publish/Unpublish site-status & lock-order verification in `test-phase17-group7-public-website.mjs`, executed Phase 11–17 regression (28/29 unit/mock-DB suites PASS; `test-phase16-group2-apis.mjs` BLOCKED BY ENVIRONMENT due to `localhost:1433` unreachable in sandbox), verified syntax/lint/build/`git diff --check`, and documented in `docs/PHASE_17_FINAL_COMPLETION_REPORT.md`.

### Phase 18 – Multi-Business Platform Expansion (COMPLETED — Pending Live SQL Migration & Browser QA)
- **Groups 1, 1.1, 2, 3, 4, 5.1, 5.2, 5.3, 5.4:** COMPLETED. Implemented `BusinessType` (`spa_salon`, `restaurant`, `cafe`), `ProfileModules`, Menu Management, Restaurant Settings & Table Management, Table Reservation Engine (`SERIALIZABLE` + fixed lock order), Schedule/Pagination/Notification integration, Owner Reservation UX (List, Detail Modal with `OwnerNote`, Calendar, Table Timeline), Notification UI + deep-link, Public Reservation Widget UX, and `docs/PHASE_18_FINAL_COMPLETION_REPORT.md` (37/37 automated test suites PASS; SQL migrations created and audited, pending execution on `BioBookingDB`).

### Phase 19 – AI Website Assistant (IN PROGRESS)
- **Group 19.1 – Architecture & Technical Analysis:** COMPLETED (`docs/PHASE_19_AI_WEBSITE_ASSISTANT_ARCHITECTURE.md`).
- **Group 19.2 – AI Provider Abstraction & Gemini Integration:** COMPLETED (`docs/PHASE_19_GROUP_2_COMPLETION_REPORT.md`, `@google/genai`, `GeminiProvider`, `aiRateLimitMiddleware`, 12/12 mock unit tests PASS).
- **Group 19.3 – AI Website Generation:** COMPLETED (`docs/PHASE_19_GROUP_3_COMPLETION_REPORT.md`, `aiPromptBuilder`, `aiOutputValidator`, `POST /api/website/ai/generate`, 18/18 mock scenarios PASS).
- **Group 19.4 – AI Chat Editing Engine:** COMPLETED (`docs/PHASE_19_GROUP_4_COMPLETION_REPORT.md`, `aiPatchApplier`, `aiConversationStore`, `POST /api/website/ai/chat`, 24/24 mock scenarios PASS).
- **Group 19.5 – AI Assistant UI Integration:** COMPLETED (`docs/PHASE_19_GROUP_5_COMPLETION_REPORT.md`, `AiAssistantPanel`, `AiProposalPreview`, 5/5 SSR tests PASS, 0 lint warnings).
- **Group 19.6 – Apply AI Proposal to Draft Safely:** COMPLETED (`docs/PHASE_19_GROUP_6_COMPLETION_REPORT.md`, `aiProposalApplyEngine`, `savePageDraft` + `expectedDraftVersion` + Undo/Redo + `createPage` flow, 5/5 SSR tests PASS).
- **Group 19.7 – AI Assistant Integration Hardening & Regression:** COMPLETED (`docs/PHASE_19_GROUP_7_COMPLETION_REPORT.md`, cross-page race-condition & `targetPageId` hardening, 12/12 Phase 17+19 regression suites PASS, 0 lint warnings).
- **Group 19.8 – Live Gemini & Browser Runtime QA:** BLOCKED / PARTIAL FAIL (`docs/PHASE_19_GROUP_8_COMPLETION_REPORT.md` — `GEMINI_API_KEY` detected & `gemini-3.5-flash-lite` loaded PASS; `BioBookingDB` connected PASS; Live Gemini API FAIL `400 API key not valid` -> mapped `503 AI_INVALID_API_KEY`; Chrome `127.0.0.1:9222` BLOCKED `ECONNREFUSED`).

---

### Phase 20 – Multi-Store Platform (1 Owner → Many Business Profiles) (COMPLETED)
- **Group 20.1 – Database Multi-Store Foundation & Central Profile Resolver:** COMPLETED (`docs/PHASE_20_GROUP_1_COMPLETION_REPORT.md`).
  - Executed and verified idempotent SQL migration `database/scripts/phase-20-group1-multi-store-foundation.sql` (plus safe `phase-20-group1-multi-store-foundation.rollback.sql`) on `BioBookingDB`: dropped `UQ__Profiles__349DA5A73053DF77` on `dbo.Profiles(AccountId)`, created non-unique `IX_Profiles_AccountId`, and preserved `UNIQUE(Slug)`, `FK_Profiles_Accounts`, `UQ_WebsiteSites_ProfileId`, and all existing rows.
  - Implemented `resolveOwnerProfileContext` (`backend/src/utils/profileContextResolver.js`) and `createOwnerProfileContextMiddleware` / `attachOwnerProfileContext` (`backend/src/middlewares/profileContextMiddleware.js`) with `X-Profile-Id` validation (`400 INVALID_PROFILE_ID`), strict ownership check (`WHERE Id = @ProfileId AND AccountId = @AccountId`), deterministic fallback (`ORDER BY CreatedAt ASC, Id ASC`), and strict Owner-only authorization (Admin not expanded).
  - Verified 11/11 unit tests + live SQL Server `BioBookingDB` integration (`backend/test-phase20-group1-multi-store.mjs`) and focused regression (`test-phase18-group1-multi-business.mjs`, `test-phase17-group7-public-website.mjs`, `git diff --check`) all PASS.
- **Group 20.2 – Profile Management Multi-Store APIs:** COMPLETED (`docs/PHASE_20_GROUP_2_COMPLETION_REPORT.md`).
  - Removed single-profile blocker in `createProfile` and implemented `GET /api/profiles`, `GET /api/profiles/:profileId`, `PUT /api/profiles/:profileId`, `PATCH /api/profiles/:profileId/modules` in `profileService.js`, `profileController.js`, and `profileRoutes.js` using `resolveOwnerProfileContext`.
  - Verified 15/15 HTTP API scenarios + live SQL Server `BioBookingDB` integration (`backend/test-phase20-group2-profile-apis.mjs`), Group 20.1 & Phase 18.1 regression, syntax checks, and `git diff --check` all PASS.
- **Group 20.3 – Multi-Store Service Layer Propagation:** COMPLETED (`docs/PHASE_20_GROUP_3_COMPLETION_REPORT.md`).
  - Refactored all 10 Owner service/validator groups (`dashboardService`, `serviceService`, `availabilityService`, `bookingService`, `notificationService`, `menuValidator`/`menuCategoryService`/`menuItemService`, `restaurantValidator`/`restaurantSettingsService`/`restaurantTableService`/`tableReservationService`, `websiteService`, `websiteAssetService`, `websiteAiService`) and wired all 11 Owner controllers to accept verified `ProfileId` context via `resolveOwnerProfileContext`.
  - Mounted `attachOwnerProfileContext` on all 9 Owner route modules (`dashboard`, `services`, `availabilities`, `bookings`, `notifications`, `menu`, `restaurant`, `restaurant/reservations`, `website`) while keeping `auth`, `public`, `admin`, and `profiles` routes isolated.
  - Verified 17/17 Multi-Store propagation scenarios + live SQL Server `BioBookingDB` isolation (`backend/test-phase20-group3-propagation.mjs`), Phase 17–20 backend suites, full `backend/src/**/*.js` syntax checks, and `git diff --check` PASS.
- **Group 20.4 – Frontend Multi-Store Management & Store Switcher:** COMPLETED (`docs/PHASE_20_GROUP_4_COMPLETION_REPORT.md`).
  - Upgraded `AuthContext.jsx` / `authContextObject.js` (`profiles`, `activeProfileId`, `activeProfile`, `profilesLoading`, `switchProfile`, `refreshProfiles`, `reconcileActiveProfile`) and `api.js` (`X-Profile-Id` interceptor scoped strictly to Owner endpoints, never sent to `/auth`, `/public`, `/admin`, `/profiles`, `/website/templates`, or signed asset `?token=` URLs).
  - Built `StoreSwitcher.jsx` in `Header.jsx`, Multi-Store list & `CreateStoreModal.jsx` in `ProfileManagementPage.jsx`, `<Outlet key={activeProfileId} />` remount in `DashboardLayout.jsx`, per-profile Notification isolation (`notif_seen_${userId}_${profileId}`), and `KeyedWebsiteBuilder` isolation in `AppRoutes.jsx`.
  - Verified `phase20-group4-multi-store.test.mjs` (6/6 PASS), `phase18-group5-3-notif-widget.test.mjs` (2/2 PASS), `oxlint` (0 warnings, 0 errors), `vite build` PASS, and `git diff --check` PASS.
- **Group 20.5 – Multi-Store Integration & Regression:** COMPLETED (`docs/PHASE_20_GROUP_5_COMPLETION_REPORT.md`).
  - Hardened `availabilityService.js` transaction helper compatibility and added `backend/test-phase20-group5-integration.mjs` (full live SQL Server `BioBookingDB` CRUD isolation across Services, Availabilities, Bookings, Dashboard, WebsiteSites, WebsitePages, Save Draft, and Publish) plus expanded `phase20-group4-multi-store.test.mjs` to 8/8 PASS.
  - Executed full Phase 17–20 regression: 19/19 test suites PASS, all `backend/src/**/*.js` syntax checks PASS, `oxlint` 0 warnings/0 errors, `vite build` PASS, and `git diff --check` PASS (live Browser E2E and live Gemini API key remain outside offline/key-less scope).

---

### Phase 21 – Public Bio Experience & Multi-Business Parity (COMPLETED)
- **Group 21.1 – Public Bio Experience Audit & Gap Analysis:** COMPLETED (`docs/PHASE_21_GROUP_1_PUBLIC_BIO_AUDIT.md`).
  - Audited `publicRoutes.js`, `publicController.js`, `publicService.js`, `PublicBioPage.jsx`, `PublicWebsitePage.jsx`, `PublicMenuCatalogBlock.jsx`, `PublicTableReservationWidget.jsx`, and `WebsiteRenderer` integration.
  - Identified key gaps: `GET /api/public/:slug` lacks `businessType`/`enabledModules`, Legacy `PublicBioPage` fallback is hardcoded for `spa_salon` (missing Menu & Table Reservation for `restaurant`/`cafe` without a published Builder page), `PublicMenuCatalogBlock` ignores `categories`/`description`/`isFeatured`, and `address` lacks Google Maps direction link.
- **Group 21.2 – Public Bio API & Business Context:** COMPLETED (`docs/PHASE_21_GROUP_2_PUBLIC_API_COMPLETION_REPORT.md`).
  - Updated `GET /api/public/:slug` and `GET /api/public/:slug/menu` in `backend/src/services/publicService.js` to return `businessType`, `enabledModules`, module-aware `services`, `menu` (`categories` + `items`), and `reservationOptions` (`settings` + `areas`) with SQL-208 un-migrated DB safety and 100% backward compatibility.
  - Enforced `service_booking` module guard (`403 MODULE_DISABLED`) on `GET /api/public/:slug/slots` and `POST /api/public/:slug/bookings`.
  - Verified `backend/test-phase21-group2-public-api.mjs` (12 scenarios + Live SQL `BioBookingDB`), Public/Menu/Reservation regression, syntax check, and `git diff --check` PASS.
- **Group 21.3 – Public Bio UX, Contact Actions & Performance (Public Bio Frontend Experience):** COMPLETED (`docs/PHASE_21_GROUP_3_PUBLIC_BIO_FRONTEND_REPORT.md`).
  - Upgraded `PublicMenuCatalogBlock.jsx` with category filter tabs, category grouping, descriptions, `Nổi bật` (`isFeatured`) & `Tạm hết` (`sold_out`) badges, and broken-image fallback.
  - Upgraded `PublicBioPage.jsx` & `PublicBioPage.css` to render BusinessType-aware & Module-aware views (`spa_salon`, `restaurant`, `cafe`), parallel `Promise.allSettled` loading, loading skeleton, Google Maps directions link, weekly hours with today highlight, and full preservation of Website Builder `PublishedJson`.
  - Verified `phase21-group3-public-bio.test.mjs` (7/7 PASS), `phase17-group7`, `phase18-group2`, `phase18-group4` Frontend suites, `oxlint` (0 warnings/0 errors), `vite build`, and `git diff --check` PASS.
- **Group 21.4 – Public Bio Visual Polish & Real Browser Verification:** COMPLETED (`docs/PHASE_21_GROUP_4_PUBLIC_BIO_BROWSER_VERIFICATION_REPORT.md`).
  - Applied responsive 2-column tablet/desktop menu grid (`>= 640px`), `overflow-x: hidden` / `overflow-wrap: anywhere`, mobile touch targets, `:focus-visible` keyboard outlines, skeleton shimmer, and `prefers-reduced-motion` support in `PublicBioPage.css` and `PublicBioPage.jsx`.
  - Executed Real Browser Verification on dedicated Chrome QA (`127.0.0.1:9222`) against `http://localhost:5173/public/ho-vu` (`spa_salon` live DB record): Brand Hero, Avatar, Service selection, Booking form, Weekly Hours, Keyboard `Tab`, `1440x900` & `375x812` screenshots, and 0 JS console errors PASS (`restaurant`/`cafe` live DB records not present locally, covered by `phase21-group3-public-bio.test.mjs` 7/7 PASS).

## Phase 22 – Bio Content & Presentation
- **Group 22.1 – Bio Content & Presentation Audit (COMPLETED):** Audited Profile fields, Avatar/Service/Gallery asset flows, Legacy Bio fallback, and `personal_brand` support.
- **Group 22.2 – Database & Backend Bio Content Foundation (COMPLETED):**
  - Reconciled `BioBookingDB` vs migration scripts (`docs/PHASE_22_GROUP_2_DATABASE_RECONCILIATION.md`) and authored idempotent migration + rollback scripts (`database/scripts/phase-22-group2-bio-content-foundation.sql` & `.rollback.sql`; intentionally not auto-run on live DB).
  - Added `personal_brand` business type to backend & frontend `businessModules.js`.
  - Extended `Profiles` APIs with `coverImageUrl`, `publicEmail`, `instagramUrl`, `tiktokUrl`, `websiteUrl`, and per-store asset ownership verification (`assetReferenceHelper.js`).
  - Integrated `WebsiteAssets` + `StorageAdapter` across Profile Avatar/Cover, Services `imageUrl`, and Gallery (auto-creating `WebsiteSites` on upload, public serving, and `409 ASSET_IN_USE` delete protection).
  - Implemented `/api/gallery` CRUD & reorder endpoints with Multi-Store `ProfileId` isolation and extended `GET /api/public/:slug` with `coverImageUrl`, `publicEmail`, social/website links, and `gallery[]`.
  - Verified with `test-phase22-group2-bio-foundation.mjs` and Phase 18/20/21 regression suites (all PASS).
- **Group 22.3 – Owner Bio Content Management (COMPLETED):**
  - Extended `ProfileManagementPage.jsx` with `publicEmail`, `instagramUrl`, `tiktokUrl`, `websiteUrl`, `(Chưa thiết lập)` indicators, and `AssetLibraryModal` integration for Avatar & Cover Image.
  - Built `GalleryManagementPage.jsx` (`/dashboard/gallery`) + `galleryService.js` using Phase 22.2 `/api/gallery` contract (CRUD, active toggle, Up/Down + drag-and-drop reorder with rollback, delete confirmation, Multi-Store `activeProfileId` isolation).
  - Upgraded `ProfilePreview.jsx` to preview Cover, Avatar, Business Type, Contact, Socials, active Gallery thumbnails, and public Bio link.
  - Verified with `oxlint` (0 warnings, 0 errors), `vite build`, `test-phase22-group3-owner-bio.mjs`, and `test-phase22-group2-bio-foundation.mjs` (all PASS).
- **Group 22.4 – Public Bio Presentation & Content Integration (COMPLETED):**
  - Audited Legacy Bio Fallback vs Published Website Builder (`docs/PHASE_22_GROUP_4_PUBLIC_BIO_PRESENTATION_AUDIT.md`).
  - Upgraded `PublicBioPage.jsx`, `PublicBioPage.css`, and `PublicMenuCatalogBlock.jsx` with Cover Image banner + fallback, `resolveMediaUrl` for `/api/public/assets/...`, Gallery grid + Lightbox modal (active items sorted by `displayOrder`), `publicEmail` (`mailto:`), `instagramUrl`/`tiktokUrl`/`websiteUrl` (`isSafeHttpUrl`), and slug-change state reset.
  - Verified with `test-phase22-group4-public-bio.mjs`, `test-phase21-group2-public-api.mjs` (live `BioBookingDB`), `oxlint`, and `vite build` (all PASS).

### Phase 23: First Bio Creation Experience (COMPLETED)
- **Group 23.1 – First Bio Architecture Audit (COMPLETED):** Audited Auth/Onboarding routing guards, Profile APIs, Asset Library modal, `ProfilePreview`, and Dashboard overview (`docs/PHASE_23_GROUP_1_FIRST_BIO_AUDIT.md`).
- **Group 23.2 – 6-Step First Bio Onboarding UI (COMPLETED):** Implemented 6-step wizard (`Chào mừng` -> `Loại Bio` [5 options] -> `Thương hiệu` -> `Hình ảnh` via `AssetLibraryModal` -> `Xem trước` Mobile/Desktop via `ProfilePreview` -> `Xuất bản`) in `OnboardingPage.jsx`, `firstBioConfig.js`, and `onboarding.css` (`docs/PHASE_23_GROUP_2_ONBOARDING_IMPLEMENTATION_REPORT.md`).
- **Group 23.3 – Profile & Asset Integration (COMPLETED):** Connected Step 3–6 directly to `GET /api/profiles/check-slug/:slug`, `POST /api/profiles`, `PUT /api/profiles/:profileId`, `GET /api/profiles/:profileId`, `AssetLibraryModal`, and `GET /api/public/:slug` verification (`docs/PHASE_23_GROUP_3_PROFILE_INTEGRATION_REPORT.md`).
- **Group 23.4 – Backend-Backed Draft Save & Resume (COMPLETED):** Added `firstBioOnboardingState` & `isCompletingFirstBio` in `AuthContext.jsx` / `authContextObject.js` and updated `ProtectedRoute.jsx` & `PublicRoute.jsx` so refreshing during Steps 4–6 resumes from SQL Server without creating duplicate Profiles (`docs/PHASE_23_GROUP_4_DRAFT_RESUME_REPORT.md`).
- **Group 23.5 – Post-Onboarding Dashboard Guidance & Verification (COMPLETED):** Updated `PublicBioCard.jsx` (`resolveMediaUrl` + live URL copy/hint), made `QuickActionsCard.jsx` business-type-aware, added optional/dismissible `BioCompletionChecklistCard.jsx` (`bioCompletionUtils.js`), and verified with `test-phase23-first-bio.mjs` (frontend 5/5 + backend SQL 5/5), Phase 22 regressions, `oxlint` (0 warnings, 0 errors), and `vite build` (`docs/PHASE_23_GROUP_5_FIRST_BIO_COMPLETION_REPORT.md`).
