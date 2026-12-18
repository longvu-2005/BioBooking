# LongBio / BioBooking — Phase 12: Hybrid Website Builder Architecture & Business Rules

**Status:** Group 1 Design Deliverable (Pending Review — Read-Only Analysis & Design)  
**Target Stack:** React 19 + Vite + React Router v7 + Axios + CSS Variables | Node.js + Express 5 | SQL Server 2022 Express (`BioBookingDB`)

---

## 1. Existing Architecture Audit

### 1.1. Frontend Audit (`frontend/src`)
- **Routing ([AppRoutes.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/routes/AppRoutes.jsx)):**
  - Auth & Onboarding: `/login`, `/register`, `/forgot-password`, `/onboarding`.
  - Owner Dashboard (`/dashboard` wrapped in `ProtectedRoute mode="dashboard" ownerOnly` + `DashboardLayout`): index (`DashboardPage`), `profile`, `services`, `bookings`, `availability`, `settings`.
  - Admin Portal: `/admin` (`ProtectedRoute mode="admin"`).
  - Public Bio & Booking: `/public/:slug` -> `PublicBioPage.jsx`.
- **Dashboard Navigation ([Sidebar.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/layouts/components/Sidebar.jsx)):** 6 navigation items; new Builder route (`/dashboard/website`) integrates cleanly as a nested Owner route.
- **Public & Preview UI:**
  - [PublicBioPage.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/public/PublicBioPage.jsx): Renders Profile hero/banner/avatar, Services selector, Date/Slot picker, Customer Booking form, and Weekly Hours using 5 fixed palettes (`pink`, `purple`, `blue`, `green`, `orange`).
  - [ProfilePreview.jsx](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/features/onboarding/components/ProfilePreview.jsx): Compact preview card reused in Onboarding, Profile Management, and `PublicBioCard`.
- **Design Tokens & State:** [variables.css](file:///d:/VIỆC%20LÀM/BioBooking/frontend/src/styles/variables.css) + React `useState`/`useRef`/`useEffect` + `AuthContext`.
- **Dependencies ([frontend/package.json](file:///d:/VIỆC%20LÀM/BioBooking/frontend/package.json)):** `react`, `react-dom`, `react-router-dom`, `axios`, `react-icons`. No `@dnd-kit/*` or builder packages installed.

### 1.2. Backend Audit (`backend/src`)
- **Architecture ([app.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/app.js)):** `Routes -> Controllers -> Services -> mssql ConnectionPool`, centralized `notFoundHandler` and `errorHandler` ([errorHandler.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/middlewares/errorHandler.js)).
- **Existing Route Mounts:** `/api/health`, `/api/auth`, `/api/profiles`, `/api/dashboard`, `/api/services`, `/api/availabilities`, `/api/bookings`, `/api/public`, `/api/notifications`, `/api/admin`.
- **Auth & Ownership:** `authenticate` verifies JWT + DB `IsActive` + `SessionVersion` ([authMiddleware.js](file:///d:/VIỆC%20LÀM/BioBooking/backend/src/middlewares/authMiddleware.js)). Owner services derive `ProfileId` from `req.user.id`.
- **Booking & Public APIs:** `publicService` + `bookingService` enforce Phase 11 validation, `Asia/Ho_Chi_Minh`, `SlotInterval`, `SERIALIZABLE` + `Profiles WITH (UPDLOCK, HOLDLOCK)`, and lifecycle guards.
- **Upload / Body Limit:** No upload middleware (`multer`) installed yet; `express.json()` defaults to `100kb` (Builder Draft save routes will require an explicit `512kb` JSON limit).

### 1.3. Database Audit (`BioBookingDB`)
Verified from `INFORMATION_SCHEMA.COLUMNS`:
- `Accounts`, `Profiles` (1:1 per Owner `AccountId`, unique `Slug`), `Services`, `Availabilities`, `Bookings`, `PasswordResetTokens`.

---

## 2. Final Product Decisions

1. **Asset Storage:**
   - **Production:** Cloud Object Storage.
   - **Development:** Local Storage Adapter.
   - **Abstraction:** Backend uses a `StorageAdapter` interface (`putObject`, `getPublicUrl`, `deleteObject`) so business services never hardcode a specific cloud/local provider. Provider selection is deferred to Phase 16.
   - **Database:** SQL Server stores **only metadata and `StorageKey`** — never binary blobs.
2. **Public URLs:**
   - **Bio / Home Page:** `/public/:slug`
   - **Landing Page:** `/public/:slug/:pageSlug`
   - Legacy `GET /api/public/:slug` and `PublicBioPage.jsx` remain 100% backward compatible.
   - Only **Published** pages are publicly accessible; unpublished or non-existent Landing Pages return `404`.
3. **Free / Pro & Entitlements:**
   - In Phase 12–18, no limits are enforced on Landing Page count, Version History, or Builder features.
   - Design an `Entitlement` / `Plan` layer (e.g., `entitlementService.getCapabilities(profile)`) for future extension; **never** scatter `if (profile.IsPro)` checks across individual components or services.
   - Subscription and Payment are out of scope (backlog).
4. **Owner Booking Operations:** Remains a separate backlog item and is not treated as implemented in Phase 12.

---

## 3. Reusable Components and Services

- **Frontend:** `api.js`, `AuthContext`, `publicService.js`, and the Phase 11 booking logic in `PublicBioPage.jsx` (to be extracted into `<BookingWidget />` in Phase 18). `ProfilePreview.jsx` stays intact for Onboarding/Dashboard mini-cards.
- **Backend:** `authMiddleware.js`, `errorHandler.js`, `database.js`, `profileService.js`, `serviceService.js`, `availabilityService.js`, `bookingService.js`, `publicService.js`.
- **Future Packages (NOT installed in Group 1):** `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` (Phase 13); `multer` (Phase 16).

---

## 4. Proposed System Architecture & Component Registry

### 4.1. Hierarchy
`WebsiteSite (1 per Profile) -> WebsitePages (bio | landing) -> Sections -> Component Tree`

- Layout strictly uses **CSS Grid & CSS Flexbox** (no Canva-style `position: absolute` freeform canvas).
- Two Page Types share the same Design System, Component Registry, and `<WebsiteRenderer />`:
  - `bio`: Primary shop Bio & Booking page (at most 1 per Site).
  - `landing`: Standalone marketing/promo page (hero, features, testimonials, pricing, promotions, CTA, footer).

### 4.2. Component & Property Registry
Shared single source of truth across **Canvas**, **Right Inspector**, **Backend/Frontend Validator**, and **Renderer**:
- **Content / Static:** `Heading`, `Text`, `Image` (binds `assetId`), `Button` (safe actions: `scroll_to_booking`, `navigate_page`, `external_url`, `tel`, `zalo`), `Gallery` (binds `assetId[]`), `Pricing`, `Promotions`, `Testimonials`, `Contact`, `Footer`.
- **Layout Containers (`allowChildren: true`):** `Columns`, `Grid`.
- **Dynamic Business (`binding.mode = "dynamic"`):** `Services` (live `dbo.Services`), `Booking` (live Phase 11 Booking Engine), `SocialLinks` (live `Profiles` contact/social fields).

---

## 5. JSON Document Schema & Responsive Rules

```json
{
  "schemaVersion": 1,
  "pageMeta": {
    "pageType": "bio",
    "title": "Mộc Studio - Đặt lịch trực tuyến",
    "description": "Chăm sóc da & Nail chuyên nghiệp"
  },
  "theme": {
    "palette": "purple",
    "primaryColor": "#7c3aed",
    "backgroundColor": "#ffffff",
    "surfaceColor": "#f5f3ff",
    "textColor": "#111827",
    "fontFamily": "Inter",
    "borderRadius": "12px"
  },
  "globalStyles": {
    "containerMaxWidth": "960px",
    "sectionGap": "24px"
  },
  "sections": [
    {
      "id": "sec_hero_01",
      "label": "Hero",
      "layout": { "display": "flex", "direction": "column", "gap": "12px", "align": "center" },
      "styles": { "backgroundColor": "#f5f3ff", "paddingTop": 32, "paddingRight": 20, "paddingBottom": 32, "paddingLeft": 20 },
      "visibility": { "desktop": true, "tablet": true, "mobile": true },
      "responsive": {
        "tablet": { "styles": { "paddingTop": 24, "paddingBottom": 24 } },
        "mobile": { "styles": { "paddingTop": 20, "paddingRight": 16, "paddingBottom": 20, "paddingLeft": 16 } }
      },
      "children": [
        {
          "id": "cmp_img_01",
          "type": "Image",
          "props": { "assetId": "550e8400-e29b-41d4-a716-446655440000", "alt": "Mộc Studio", "objectFit": "cover" },
          "layout": {},
          "styles": { "borderRadius": "16px" },
          "visibility": { "desktop": true, "tablet": true, "mobile": true },
          "responsive": {}
        },
        {
          "id": "cmp_bk_01",
          "type": "Booking",
          "binding": { "mode": "dynamic", "source": "bookingEngine" },
          "props": { "title": "Đặt lịch ngay", "showPrices": true, "showDuration": true },
          "layout": {},
          "styles": {},
          "visibility": { "desktop": true, "tablet": true, "mobile": true },
          "responsive": {}
        }
      ]
    }
  ]
}
```

### 5.1. Responsive Precedence Rules
1. **Desktop / Base** (`layout`, `styles`, `visibility.desktop`) is the authoritative root configuration.
2. **Tablet** (`responsive.tablet`) overrides **only** the explicitly declared properties; undeclared properties inherit from Desktop/Base.
3. **Mobile** (`responsive.mobile`) overrides **only** the explicitly declared properties; undeclared properties inherit from Tablet if declared there, otherwise from Desktop/Base (`Mobile -> Tablet -> Desktop`).
4. Editing a property in Tablet or Mobile mode writes **only** to `responsive.tablet` or `responsive.mobile` — it **never** overwrites or deletes Desktop/Base properties.

### 5.2. Component Tree & Asset Reference Rules
- **Unique IDs:** Every section and component `id` must be unique within the Page (`400` if duplicate).
- **Hierarchy:** Only components with `allowChildren: true` (`Columns`, `Grid`) may contain `children`. Every child must pass `allowedParents` validation.
- **Limits:** Max nesting depth `6`, max sections `30`, max total components `200`, max JSON payload `512 KB`. Backend validates independently — never trusts frontend payloads.
- **Asset References:** Image/Gallery components store stable `assetId` (UUID from `WebsiteAssets.Id`), **never** raw URLs as asset identifiers. Renderer resolves `assetId -> PublicUrl` via an `assetsMap` returned with the page; if an asset is missing or marked deleted, Renderer falls back cleanly to a neutral placeholder (or hides the broken image) without crashing.
- **Security:** No raw HTML, no arbitrary JavaScript, no arbitrary CSS strings, no `dangerouslySetInnerHTML`. Every prop and style key/value must pass whitelist validation.

---

## 6. Database Design Proposal (Design Only — No SQL Executed)

### 6.1. `dbo.WebsiteSites`
- **Purpose:** 1 site per `Profile`.
- **PK:** `Id` (`UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID()`).
- **FK:** `ProfileId` (`UNIQUEIDENTIFIER NOT NULL`, FK `FK_WebsiteSites_Profiles` -> `dbo.Profiles(Id)` `ON DELETE NO ACTION`).
- **Unique:** `UQ_WebsiteSites_ProfileId` (`ProfileId`).
- **Columns:** `Id`, `ProfileId`, `SiteName` (`NVARCHAR(200) NOT NULL`), `ThemeJson` (`NVARCHAR(MAX) NOT NULL`), `Status` (`VARCHAR(20) NOT NULL DEFAULT 'draft'`), `CreatedAt` (`DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`), `UpdatedAt` (`DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`).
- *(Design Note: `PrimaryPageId` is intentionally omitted to avoid cross-site/circular FK hazards; home page identity is enforced via `WebsitePages.IsHome` + filtered unique index).*

### 6.2. `dbo.WebsitePages`
- **Purpose:** Stores `bio` and `landing` pages with isolated Draft and Published JSON.
- **PK:** `Id` (`UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID()`).
- **FK:** `SiteId` (`UNIQUEIDENTIFIER NOT NULL`, FK `FK_WebsitePages_Sites` -> `dbo.WebsiteSites(Id)` `ON DELETE NO ACTION`).
- **Constraints & Filtered Unique Indexes:**
  - `CK_WebsitePages_PageType`: `CHECK (PageType IN ('bio', 'landing'))`.
  - `CK_WebsitePages_Home_Bio`: `CHECK (IsHome = 0 OR PageType = 'bio')` (enforces that only a `bio` page can be Home; a `landing` page can never hijack `/public/:slug`).
  - `UQ_WebsitePages_Site_Slug`: `UNIQUE (SiteId, Slug)`.
  - `UX_WebsitePages_Site_Bio`: `CREATE UNIQUE NONCLUSTERED INDEX UX_WebsitePages_Site_Bio ON dbo.WebsitePages(SiteId) WHERE PageType = 'bio'` (guarantees at most 1 Bio Page per Site).
  - `UX_WebsitePages_Site_Home`: `CREATE UNIQUE NONCLUSTERED INDEX UX_WebsitePages_Site_Home ON dbo.WebsitePages(SiteId) WHERE IsHome = 1` (guarantees at most 1 Home Page per Site).
- **Columns:** `Id`, `SiteId`, `PageType` (`VARCHAR(20) NOT NULL`), `Slug` (`VARCHAR(100) NOT NULL`), `Title` (`NVARCHAR(200) NOT NULL`), `SeoDescription` (`NVARCHAR(500) NULL`), `IsHome` (`BIT NOT NULL DEFAULT 0`), `DraftJson` (`NVARCHAR(MAX) NOT NULL`), `PublishedJson` (`NVARCHAR(MAX) NULL`), `DraftVersion` (`INT NOT NULL DEFAULT 1`), `PublishedVersion` (`INT NULL`), `PublishedAt` (`DATETIME2 NULL`), `CreatedAt` (`DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`), `UpdatedAt` (`DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`).

### 6.3. `dbo.WebsitePageVersions`
- **Purpose:** Immutable version snapshots created on Publish.
- **PK:** `Id` (`UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID()`).
- **FKs:** `PageId` (`UNIQUEIDENTIFIER NOT NULL`, FK -> `dbo.WebsitePages(Id)` `ON DELETE NO ACTION`), `CreatedByAccountId` (`UNIQUEIDENTIFIER NOT NULL`, FK -> `dbo.Accounts(Id)` `ON DELETE NO ACTION`).
- **Unique:** `UQ_WebsitePageVersions_Page_Ver` (`PageId`, `VersionNumber`).
- **Columns:** `Id`, `PageId`, `VersionNumber` (`INT NOT NULL`), `SnapshotJson` (`NVARCHAR(MAX) NOT NULL`), `Note` (`NVARCHAR(300) NULL`), `CreatedByAccountId`, `CreatedAt` (`DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`).

### 6.4. `dbo.WebsiteAssets`
- **Purpose:** Metadata & storage key for uploaded site assets (no binary data in SQL Server).
- **PK:** `Id` (`UNIQUEIDENTIFIER NOT NULL DEFAULT NEWID()`).
- **FK:** `SiteId` (`UNIQUEIDENTIFIER NOT NULL`, FK -> `dbo.WebsiteSites(Id)` `ON DELETE NO ACTION`).
- **Unique:** `UQ_WebsiteAssets_StorageKey` (`StorageKey`).
- **Columns:** `Id`, `SiteId`, `FileName` (`NVARCHAR(255) NOT NULL`), `MimeType` (`VARCHAR(100) NOT NULL`), `SizeBytes` (`INT NOT NULL`), `StorageKey` (`NVARCHAR(255) NOT NULL`), `PublicUrl` (`NVARCHAR(500) NOT NULL`), `IsDeleted` (`BIT NOT NULL DEFAULT 0`), `DeletedAt` (`DATETIME2 NULL`), `CreatedAt` (`DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()`).
- **Index:** `IX_WebsiteAssets_SiteId_Active` (`SiteId`, `IsDeleted`).

---

## 7. Asset Lifecycle

1. **Upload:** Owner uploads image -> validate JWT & Site ownership -> validate MIME type (`image/jpeg`, `image/png`, `image/webp`), **magic bytes** (file header signature), and max size (`2 MB`) -> generate UUID `StorageKey` -> store via `StorageAdapter` -> insert metadata row into `WebsiteAssets` (`IsDeleted = 0`).
2. **Deletion & Reference Scan:** Owner requests `DELETE /api/website/assets/:assetId` (verified against `SiteId`):
   - Scan `DraftJson` and `PublishedJson` of all `WebsitePages` in the Site for `assetId`. If found -> reject `409 ASSET_IN_USE` (never physically delete).
   - Scan `WebsitePageVersions.SnapshotJson` of all versions in the Site:
     - If referenced in retained Version History -> **soft-delete** (`IsDeleted = 1, DeletedAt = SYSUTCDATETIME()`), hide from Asset Library picker, and **retain the physical object** in storage so restoring a historical version never breaks images.
     - Physical deletion via `StorageAdapter.deleteObject(storageKey)` is permitted **only** when **zero** references exist across Draft, Published, and Version History **and** the retention policy is satisfied.

---

## 8. Versioning & Concurrency

- **`DraftVersion` vs `PublishedVersion`:**
  - `DraftVersion` starts at `1` on page creation and increments by `+1` on every **Save Draft** or **Restore Version**.
  - `PublishedVersion` is `NULL` until first Publish, then equals the latest `WebsitePageVersions.VersionNumber` (`1, 2, 3...`). Editing/saving Draft or Restoring never changes `PublishedVersion` or `PublishedJson`.
- **Save Draft Flow:**
  1. Receive `{ expectedDraftVersion, draftJson }`.
  2. Validate `draftJson` against `schemaVersion`, component whitelist, tree depth/count, and asset/URL rules.
  3. Execute `UPDATE dbo.WebsitePages SET DraftJson = @DraftJson, DraftVersion = DraftVersion + 1, UpdatedAt = SYSUTCDATETIME() OUTPUT INSERTED.DraftVersion, INSERTED.UpdatedAt WHERE Id = @PageId AND SiteId = @SiteId AND DraftVersion = @ExpectedDraftVersion`.
  4. If `0` rows affected -> return `409 DRAFT_CONFLICT` (or `404` if page missing).
- **Publish Flow (Single Serialized SQL Transaction):**
  1. Verify Owner & Page ownership (`SiteId` derived from `req.user.id`).
  2. Begin SQL transaction (`SERIALIZABLE`) and **serialize on the parent `WebsitePages` row first**:
     `SELECT Id, DraftJson, DraftVersion, PublishedVersion FROM dbo.WebsitePages WITH (UPDLOCK, HOLDLOCK) WHERE Id = @PageId AND SiteId = @SiteId`.
     *(Never compute `MAX(VersionNumber) + 1` without holding this row lock; locking `WebsitePages` first strictly serializes concurrent Publish requests for the same page and prevents out-of-order `PublishedJson` overwrites).*
  3. Check `expectedDraftVersion` if provided (`409 DRAFT_CONFLICT` on mismatch).
  4. Re-validate `DraftJson`.
  5. Compute `nextPublishedVersion` safely under the active lock (`SELECT ISNULL(MAX(VersionNumber), 0) + 1 FROM dbo.WebsitePageVersions WITH (UPDLOCK, HOLDLOCK) WHERE PageId = @PageId`).
  6. `INSERT INTO dbo.WebsitePageVersions (PageId, VersionNumber, SnapshotJson, Note, CreatedByAccountId)` — `UQ_WebsitePageVersions_Page_Ver` (`PageId, VersionNumber`) acts as the final DB-level unique guard (`2601`/`2627` -> rollback & `409`).
  7. `UPDATE dbo.WebsitePages SET PublishedJson = DraftJson, PublishedVersion = @NextVer, PublishedAt = SYSUTCDATETIME() WHERE Id = @PageId`.
  8. Commit transaction; on any failure, rollback completely.
- **Restore Flow:**
  1. Read target `SnapshotJson` from `WebsitePageVersions` (verified ownership).
  2. Validate `SnapshotJson` against current schema rules.
  3. `UPDATE dbo.WebsitePages SET DraftJson = @SnapshotJson, DraftVersion = DraftVersion + 1, UpdatedAt = SYSUTCDATETIME() WHERE Id = @PageId AND SiteId = @SiteId AND DraftVersion = @ExpectedDraftVersion`.
  4. **Never** modifies `PublishedJson` and **never** auto-publishes.

---

## 9. API Contract & Backward Compatibility

### 9.1. Owner Builder APIs (`/api/website/*`, `authenticate` + `role === 'owner'`, `ProfileId` derived from `req.user.id`)
- `GET /api/website/site`, `GET /api/website/pages`, `POST /api/website/pages`, `PATCH /api/website/pages/:pageId`
- `GET /api/website/pages/:pageId/draft`, `PUT /api/website/pages/:pageId/draft`
- `GET /api/website/pages/:pageId/preview` (Owner-only preview returning Draft + live `profile`/`services`/`availabilities`/`assetsMap`)
- `POST /api/website/pages/:pageId/publish`, `POST /api/website/pages/:pageId/unpublish`
- `GET /api/website/pages/:pageId/versions`, `POST /api/website/pages/:pageId/versions/:versionId/restore`
- `GET /api/website/templates?pageType=bio|landing`
- `POST /api/website/assets`, `DELETE /api/website/assets/:assetId`

### 9.2. Public APIs & Backward Compatibility (No JWT)
- **`GET /api/public/:slug` (UNCHANGED):** Preserves exact existing response `{ profile, services, availabilities }` and behavior for `PublicBioPage.jsx` and all existing consumers.
- **`GET /api/public/:slug/website` (New, Public):** Returns `{ profile, services, availabilities, publishedPage: { id, pageType, slug, title, seoDescription, publishedVersion, publishedJson }, assetsMap }` for the published Home/Bio page (`IsHome = 1` or `PageType = 'bio'`, with `publishedJson IS NOT NULL`). If no published page exists yet, returns `publishedPage: null` so frontend falls back to legacy `PublicBioPage`.
- **`GET /api/public/:slug/pages/:pageSlug` (New, Public):** Returns published Landing Page by `pageSlug` (`404` if not found or `PublishedJson IS NULL`).
- **Strict Public Isolation:** Public endpoints **never** query `DraftJson`, never expose `AccountId`, `Email`, `PasswordHash`, or inactive accounts (`IsActive = 0` -> `404`).

---

## 10. Booking Preview Safety

- **`mode = "preview"` (Builder Preview / Device Switcher):**
  - `BookingWidget` disables submission & booking handlers **at the logic level** (not merely hiding the submit button): `handleBookingSubmit` and slot-booking mutations return early when `mode !== "public"`.
  - **Never** calls `POST /api/public/:slug/bookings`, **never** writes to `dbo.Bookings`, and **never** triggers real notifications. UI displays a clear `"Chế độ xem trước (không tạo lịch thật)"` demo state.
- **`mode = "public"` (Published Bio / Landing Page):**
  - Calls existing Phase 11 Booking Engine (`GET /api/public/:slug/slots`, `POST /api/public/:slug/bookings`), preserving `Asia/Ho_Chi_Minh`, `SlotInterval`, `SERIALIZABLE` + `Profiles WITH (UPDLOCK, HOLDLOCK)` concurrency, and lifecycle rules.

---

## 11. Phase 12–18 Roadmap

| Phase | Objective | Groups | Key Scope & Notes |
| :--- | :--- | :--- | :--- |
| **Phase 12: Builder Foundation** | Architecture, DB tables, Registry/Validator, Basic Shell | G1 Analysis & Design (current — stops for review), G2 DB & Backend Site/Page CRUD, G3 Registry & Validator, G4 Builder Shell UI, G5 Tests & Docs | Do not start G2 until G1 is approved. |
| **Phase 13: Drag & Drop Engine** | Reorder sections, nest into Columns/Grid, Undo/Redo | G1 `@dnd-kit` setup, G2 DnD Tree ops, G3 Undo/Redo stack, G4 Tests | CSS Grid/Flexbox only. |
| **Phase 14: Design System & Inspector** | Theme tokens & live property inspector | G1 Theme tokens, G2 Property Inspector, G3 Live CSS var binding, G4 Tests | Zero raw CSS strings. |
| **Phase 15: Responsive Builder** | Desktop/Tablet/Mobile preview & breakpoint overrides | G1 Breakpoint viewport, G2 Override model (`Mobile -> Tablet -> Desktop`), G3 Tests | Never mutates Desktop when editing Mobile. |
| **Phase 16: Templates & Assets** | Starter templates + Storage-abstracted Asset Manager | G1 `StorageAdapter` (provider selected here) + Asset API, G2 Asset Picker, G3 Templates, G4 Reference/Delete protection tests | Soft-delete when referenced in Version History. |
| **Phase 17: Save, Publish & Versioning** | Optimistic concurrency, Publish/Unpublish, Version History & Restore | G1 Concurrency & Publish TX, G2 History UI & Restore, G3 Isolation tests | Publish + Snapshot atomic TX. |
| **Phase 18: Booking Integration & Public Website** | Shared `<WebsiteRenderer />` on `/public/:slug` & `/public/:slug/:pageSlug` | G1 Extract `<BookingWidget />` (`preview` vs `public`), G2 Shared Renderer, G3 Multi-page routing & legacy fallback, G4 Full E2E & Phase 11 regression | Entitlement layer kept in backlog. |

---

## 12. Risks and Open Questions
1. **Asset Retention Window (Phase 16):** Define retention period (e.g., keep last `N` versions or `90` days) for soft-deleted assets only referenced in old `WebsitePageVersions`.
2. **Express JSON Limit:** Increase JSON body limit (`512kb`) specifically on Builder Save Draft routes rather than globally if not needed elsewhere.
3. **Entitlement Backlog:** Plan limits (`IsPro`) are modeled via an `Entitlement` abstraction and deferred to a future billing phase.
4. **Owner Booking Operations:** Remains a separate backlog track outside Phase 12–18.

---

## 13. Group 1 Acceptance Checklist
- [x] Audited actual `frontend/src`, `backend/src`, `package.json`, and `BioBookingDB` schema.
- [x] Locked Product Decisions (Asset Storage abstraction, `/public/:slug` & `/public/:slug/:pageSlug`, Free/Pro Entitlement layer).
- [x] Corrected DB design (`WebsiteSites`, `WebsitePages`, `WebsitePageVersions`, `WebsiteAssets` with filtered unique indexes, `ON DELETE NO ACTION`, `DraftVersion`/`PublishedVersion`).
- [x] Defined JSON Schema, `Mobile -> Tablet -> Desktop` responsive precedence, `assetId` references, and strict XSS/injection controls.
- [x] Defined Asset Lifecycle, Save/Publish/Restore concurrency, API backward compatibility, and `BookingWidget` `mode="preview"` logic-level safety.
- [x] Verified `git status --short` and `git diff --stat`: zero source code or database changes.
