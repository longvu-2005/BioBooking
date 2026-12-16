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
