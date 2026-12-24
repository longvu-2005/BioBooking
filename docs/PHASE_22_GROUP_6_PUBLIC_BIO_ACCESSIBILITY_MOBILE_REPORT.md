# PHASE 22.6 – PUBLIC BIO ACCESSIBILITY & MOBILE POLISH REPORT

- **Project:** LongBio / BioBooking
- **Date:** 2026-12-24
- **Target URL:** `http://localhost:5173/public/ho-vu`
- **Chrome QA Endpoint:** `127.0.0.1:9222` (`Chrome/159.0.8154.112`)
- **Overall Status:** **COMPLETED — ALL ACCESSIBILITY, DEVICE EMULATION (375px–1440px), LINT, BUILD & BROWSER REGRESSION CHECKS PASSED**

---

## 1. Files Modified
- `frontend/src/features/public/PublicBioPage.jsx`
- `frontend/src/features/public/PublicBioPage.css`
- `docs/PHASE_22_GROUP_6_PUBLIC_BIO_ACCESSIBILITY_MOBILE_REPORT.md` (created)

---

## 2. Input Accessibility: Before vs After

### Before
- `#pub-date` had `id="pub-date"` and `<label htmlFor="pub-date">`, but lacked `name`.
- The 3 customer booking inputs (`customerName`, `customerPhone`, `customerNote`) had no `id`, no `name`, no `autoComplete`, and no `<label htmlFor=...>`, causing Chrome DevTools autofill issue: `[issue] A form field element should have an id or name attribute (count: 3)`.
- No explicit `:focus-visible` outline rule on `.pub-page` interactive elements.

### After
- `pub-date` (`name="bookingDate"`, `<label htmlFor="pub-date">`)
- `pub-customer-name` (`name="customerName"`, `autoComplete="name"`, `<label htmlFor="pub-customer-name" className="pub-sr-only">Họ và tên *</label>`)
- `pub-customer-phone` (`name="customerPhone"`, `autoComplete="tel"`, `<label htmlFor="pub-customer-phone" className="pub-sr-only">Số điện thoại *</label>`)
- `pub-customer-note` (`name="customerNote"`, `<label htmlFor="pub-customer-note" className="pub-sr-only">Ghi chú cho tiệm</label>`)
- Added `.pub-sr-only` and `.pub-page :is(a, button, input, textarea, select):focus-visible { outline: 2px solid var(--pub-accent, #7c3aed); outline-offset: 2px; }` in `PublicBioPage.css`.
- Lightbox close button retains `aria-label="Đóng"`, and Gallery items retain descriptive `aria-label`.
- Booking payload and API contract unchanged.

---

## 3. Device Emulation Results (`chrome-devtools-qa` `emulate`)

| Viewport | Emulation Mode | `innerWidth` | `scrollWidth` | Horizontal Overflow | Layout Details | Status |
|---|---|---:|---:|---|---|---|
| `375 × 812` | `mobile, touch, dpr=1` | `375` | `375` | `false` | Hero `351px`, Avatar `80×80`, CTA `101×46` visible, all 4 booking inputs `hasLabel: true`; full-page screenshot at `steps/5630/media_0.png` | **PASS** |
| `430 × 932` | `mobile, touch, dpr=1` | `430` | `430` | `false` | No clipping or horizontal scroll | **PASS** |
| `768 × 1024` | `dpr=1` | `768` | `768` | `false` | Centered card layout | **PASS** |
| `1440 × 900` | `dpr=1` | `1440` | `1425` | `false` | Centered `680px` container | **PASS** |

---

## 4. Browser Regression, Lint & Build

- **Console (`list_console_messages`):** **PASS** — `0` errors, `0` warnings, `0` autofill issues (previous 3-input issue resolved).
- **Network (`list_network_requests`):** **PASS** — `0` HTTP errors `>= 400` (`GET /api/public/ho-vu [304]`, `GET /api/public/ho-vu/website [304]`, `GET /api/public/ho-vu/slots [200]`, Avatar `[200]`).
- **Booking Form Interaction:** **PASS** — Service selection opens booking form cleanly without submitting real booking.
- **`npm --prefix frontend run lint` (`oxlint`):** **PASS** — `0` warnings, `0` errors (138 files).
- **`npm --prefix frontend run build` (`vite build`):** **PASS** — 226 modules built cleanly.
- **`node frontend/test-phase22-group4-public-bio.mjs`:** **PASS**.
- **Database:** No database modifications or migrations executed.
