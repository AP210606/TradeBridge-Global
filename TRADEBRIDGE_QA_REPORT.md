# TradeBridge Global — Complete Production QA Report

**Target Deployed URL:** `https://trade-bridge-global-o66i.vercel.app`  
**QA Execution Date:** December 13, 2026  
**Test Environment:** Headless Chromium (Playwright) across 5 viewports (`360×800`, `390×844`, `768×1024`, `1440×900`, `1920×1080`) + live HTTP endpoint probing + non-destructive source/architecture audit for confirmed root causes.  
**Screenshots Directory:** `qa-screenshots/` (38 screenshots captured directly from the deployed site).

---

## 1. Executive Summary

The deployed application at `https://trade-bridge-global-o66i.vercel.app` currently serves **only the static Vite React frontend bundle** (`dist/`). The Express.js backend (`server.ts`), Swagger/OpenAPI docs (`/api/docs`), Socket.IO real-time engine, PDFKit generator, SQLite/MongoDB persistence layer, and Gemini AI Trade Assistant routes are **not deployed or routed on Vercel**. Every `/api/*` request and `/socket.io/*` handshake returns Vercel's `404 NOT_FOUND` plain-text response (`"The page could not be found"`).

As a result:
- **Client-side marketing pages, dark/light themes, i18n language switching, and all 13 interactive Free Trade Tools calculations/references work cleanly** in the browser with zero horizontal overflow across mobile, tablet, and desktop viewports.
- **All authenticated workflows, database-backed marketplace listings, user registration, sign-in, RFQ-to-Order negotiations, PDF downloads, logistics/customs operations, payments/P&L, CRM, AI Trade Assistant, and Super Admin workflows are completely non-functional / blocked in production.**
- Even if `/api/*` were wired to Vercel Serverless Functions, **three critical architectural blockers** prevent production readiness on Vercel without refactoring:
  1. `server/db/store.ts` falls back to local disk SQLite (`data/tradebridge.sqlite`), which is ephemeral/unsupported across serverless invocations when `MONGODB_URI` is absent.
  2. `server/services/storageService.ts` stores public/private documents on local `./storage` disk instead of S3/compatible object storage.
  3. `server.ts` relies on a stateful in-memory Socket.IO server (`onlineUsers` Map + persistent WebSockets), which is incompatible with Vercel Serverless Functions.
- Furthermore, live browser testing and non-destructive code review uncovered **functional UI defects** (broken switching between `Sign In` and `Register Business` once mounted; missing mobile navigation menu below `1024px`; unhandled `SyntaxError` crashes in Marketplace fetch; blank Pricing page with no error state; Contact Us form faking submission without any API call) and **server-side security vulnerabilities** (missing authorization/IDOR check on `PATCH /api/operations/customs/requests/:id`, exposure of `emailVerificationToken` in registration JSON responses, ephemeral random `JWT_SECRET` fallback per cold start, and missing security headers such as `CSP` / `X-Frame-Options` / `X-Content-Type-Options`).

**Production Readiness Verdict:** **NOT READY FOR PRODUCTION (NO-GO).**

---

## 2. Test Execution Summary

| Metric | Count |
| --- | ---: |
| **Total Test Cases** | **48** |
| **Passed** | **23** |
| **Failed** | **12** |
| **Blocked (by missing deployed backend/auth)** | **13** |
| **Untested (due to blockers or non-destructive constraints)** | **13 workflows + 3 non-destructive exclusions** |

---

## 3. Passed Test Cases (23)

| ID | Module | Test Case | Verified Result on Live Site |
| --- | --- | --- | --- |
| TC-01 | Availability & TLS | Root URL `https://trade-bridge-global-o66i.vercel.app/` | `HTTP 200`, valid HTTPS & `Strict-Transport-Security` header (`max-age=63072000; includeSubDomains; preload`) |
| TC-02 | Header Nav (Desktop) | Click all desktop header items (`TradeBridge Global`, `Marketplace`, `Buying RFQs`, `Logistics`, `Trade Tools`, `Pricing`, `Sign In`) | All switch public views cleanly at `1440×900` and `1920×1080` |
| TC-03 | Static Public Pages | Visit `How It Works`, `About Us`, `Help Center`, `Privacy Policy`, `Terms & Conditions`, `Country-wise Trade Guide` | All render complete content cleanly without layout breakage |
| TC-04 | Hero Search | Enter `"Brass Valves"` in Hero search bar and click `Search Marketplace` | Navigates to Global B2B Marketplace and preserves `"Brass Valves"` in keyword filter |
| TC-05 | Theme Toggle | Toggle `Dark Mode` / `Light Mode` in footer | Adds/removes `.dark` class on `<html>`; legible dark theme styles applied (`17_home_dark_mode.png`) |
| TC-06 | i18n Switcher | Switch language selector across `en`, `hi`, `gu`, `es`, `de` | Updates header/hero labels immediately (e.g., `hi`: `"बाज़ार (Marketplace)"`, `es`: `"Mercado"`) |
| TC-07 | Invite URL Param | Open `/?invite=QA_SAMPLE_TOKEN` | Routes directly to Registration view and pre-fills `Invitation Code` with `QA_SAMPLE_TOKEN` (`25_invite_registration.png`) |
| TC-08 | Trade Tool #1 | Export Profit Calculator (`qty=500`, `cost=10`, `sell=18`, `pkg=200`, `freight=800`, `ins=100`, `duty=50`) | Displayed `$9,000` revenue, `$6,150` cost outlay, `$2,850` net profit, `31.7%` margin (exact match) |
| TC-09 | Trade Tool #2 | Import Landed Cost (`fob=20000`, `freight=2000`, `ins=1%`, `duty=10%`, `vat=15%`, `broker=300`, `units=500`) | Displayed CIF `$22220.00`, Duty+VAT `$5888.30`, Total `$28408.30`, Per Unit `$56.82` (exact match) |
| TC-10 | Trade Tool #3 | Currency Converter (`10000 USD -> EUR` + override `0.95`) | Indicative disclaimer shown; override displays `9,500 EUR` and `1 USD = 0.9500 EUR` |
| TC-11 | Trade Tool #4 | HS Code Finder (`8541`) | Filters live table to 1 matching row: `8541.43 Photovoltaic cells...` |
| TC-12 | Trade Tool #5 | Commercial Invoice Draft Generator (`100 × EUR 45`, `CIF`) | Live preview updates dynamically to `EUR 4,500` with seller/buyer/HS details (`20_5__Commercial_Invoice_Gen.png`) |
| TC-13 | Trade Tool #6 | Proforma Invoice Draft Generator (`100 × EUR 45`, `CIF`) | Live preview renders accurate totals and party metadata (`20_6__Proforma_Invoice_Gen.png`) |
| TC-14 | Trade Tool #7 | Packing List Draft Generator (`100 × EUR 45`, `CIF`) | Live preview renders accurate line summary and route (`20_7__Packing_List_Generator.png`) |
| TC-15 | Trade Tool #8 | Container Volume Calculator (`60×40×40cm`, `250` cartons, `18kg`, `20ft Standard`) | Displayed `0.0960 m³`, `24.00 m³`, `4,500 kg`, `1 × 20ft` (exact match) |
| TC-16 | Trade Tool #9 | CBM Calculator (`40ft High Cube (40HC)` benchmark) | Updates payload/CBM limits cleanly to `76.3 m³` |
| TC-17 | Trade Tool #10 | Freight Cost Estimator (`rate=120`, `units=10`, `origin=250`, `dest=300`, `fuel=15%`) | Displayed Base `$1,200`, Fuel `$180.00`, Total `$1930.00` (exact match) |
| TC-18 | Trade Tool #11 | Break-Even Calculator (`fixed=10000`, `var=15`, `sell=35`) | Displayed `$20.00` contribution, `500 units`, `$17,500` revenue, and Recharts SVG bar chart (`21_break_even_chart.png`) |
| TC-19 | Trade Tool #12 | Trade Terms Guide (Incoterms 2020) | Renders 6 ICC rules (`EXW`, `FCA`, `FOB`, `CIF`, `DAP`, `DDP`) with risk/obligation columns |
| TC-20 | Trade Tool #13 | Country Docs Checklist | Renders 5 major trade corridors (US, Germany/EU, India, UAE, UK) with official portal references (`22_country_docs_checklist.png`) |
| TC-21 | Responsive Overflow | Test `360×800`, `390×844`, `768×1024`, `1440×900`, `1920×1080` on Home, Tools, Incoterms | `0px` horizontal overflow (`scrollWidth === innerWidth`) across all 5 tested viewports |
| TC-22 | Assets & Load Speed | Hero & operational photography + initial DOM load | Initial page load `1021ms`, DOMContentLoaded `271ms`, `4/4` images loaded (`0` broken images) |
| TC-23 | Source File Exposure | Request `/.env`, `/package.json`, `/server.ts` | All returned `404` (no raw source/config file leaks on static edge) |

---

## 4. Failed Test Cases (12)

| ID | Module | Bug ID | Summary |
| --- | --- | --- | --- |
| TC-24 | Backend APIs & Health | BUG-01 | All `/api/*` endpoints (`/api/health`, `/api/auth/*`, `/api/marketplace/*`, `/api/ecosystem/*`, `/api/operations/*`) return `404 NOT_FOUND` |
| TC-25 | API Docs | BUG-02 | Footer `API Documentation` link (`/api/docs`) and `/api/openapi.json` return `404 NOT_FOUND` |
| TC-26 | Production Routing | BUG-03 | Direct visits or browser refreshes on `/marketplace`, `/pricing`, `/tools`, `/login`, `/register` return Vercel `404` |
| TC-27 | Auth Submission | BUG-04 | `Sign In`, `Register Business`, and `Forgot Password` fail with `404` and display raw JSON syntax error toast |
| TC-28 | Home Page Data | BUG-05 | Global Trade Categories section renders empty and KPI counters show `0` silently on backend `404` |
| TC-29 | Pricing Page | BUG-06 | Pricing page renders completely blank below header with no loading/error/fallback state |
| TC-30 | Marketplace Filters | BUG-07 | Unhandled Promise rejection (`SyntaxError`) on `loadProducts()`; missing Reset/Clear Filters button; 8 unlabeled controls |
| TC-31 | Auth Mode Toggle | BUG-08 | `AuthViews` ignores `initialMode` prop changes after mount — clicking `Sign In` from `Register` (or vice versa) does nothing |
| TC-32 | Mobile/Tablet Nav | BUG-09 | Top navigation links are hidden below `1024px` (`360px`, `390px`, `768px`) with no mobile hamburger menu |
| TC-33 | Contact Us Form | BUG-10 | Submitting Contact Us shows fake `"Inquiry received."` confirmation while sending **zero network requests** |
| TC-34 | AI Trade Assistant | BUG-01 | `/api/ecosystem/ai/assist` returns `404 NOT_FOUND` on Vercel |
| TC-35 | Real-time Socket.IO | BUG-11 | `/socket.io/?EIO=4&transport=polling` returns `404 NOT_FOUND`; stateful Socket.IO is incompatible with Vercel Serverless |

---

## 5. Blocked Test Cases (13) & Untested Features

Because user registration (`POST /api/auth/register`) and sign-in (`POST /api/auth/login`) both return HTTP `404` on `https://trade-bridge-global-o66i.vercel.app`, it is impossible to obtain an authenticated session on the deployed site. Consequently, all **13 post-authentication test groups** are **BLOCKED** and **NOT MARKED PASSED**:

1. **TC-36 (Blocked):** Role-specific dashboards for Importer, Exporter, Manufacturer, Supplier, Logistics Company, Customs Broker, Inspection Agency, and Super Admin (`WorkspaceShell.tsx`).
2. **TC-37 (Blocked):** Company registration edits, private document upload (`Tax ID`, `GSTIN`, `IEC`), and Admin verification approval/rejection workflow.
3. **TC-38 (Blocked):** Product creation, editing, deletion, publishing, saving/shortlisting, and suspicious listing reports.
4. **TC-39 (Blocked):** End-to-end Buyer–Seller workflow (`RFQ → Quotation → Negotiation → Acceptance → Order → Commercial Invoice`).
5. **TC-40 (Blocked):** Real-time Socket.IO messaging, presence indicators, and typing events across two separate authenticated browser sessions.
6. **TC-41 (Blocked):** Authenticated server-side PDFKit generation & download (`/api/operations/documents/:id/pdf` for Commercial Invoice, Proforma Invoice, Packing List, PO).
7. **TC-42 (Blocked):** Logistics service publishing, freight quotation submission, booking confirmation, and shipment milestone tracking updates.
8. **TC-43 (Blocked):** Customs clearance requests, checklists, and broker status/document updates.
9. **TC-44 (Blocked):** Payment records, outstanding balances, trade expenses, and multi-currency P&L reporting.
10. **TC-45 (Blocked):** Authenticated AI Trade Assistant prompts, context injection, invalid input validation, and Gemini API error handling (`POST /api/ecosystem/ai/assist`).
11. **TC-46 (Blocked):** Business Directory ownership claims (`POST /api/ecosystem/directory/:id/claim`), Outreach CRM lead management, and server-side invitation token consumption.
12. **TC-47 (Blocked):** Live Super Admin RBAC enforcement and restricted `/api/ecosystem/admin/*` route rejection for standard roles.
13. **TC-48 (Blocked):** Live multi-tenant company data isolation verification across two concurrent accounts.

**Additional Non-Destructive Testing Exclusions:**
- Real SMTP email delivery, live payment gateway settlement, and 2-hour/7-day real-time JWT expiration wait tests were not executed per testing restrictions.

---

## 6. Detailed Bug Reports

### BUG-01 — Complete Backend API Outage on Vercel Deployment (`404 NOT_FOUND`)
- **Module:** Backend / Deployment Infrastructure
- **Bug title:** All `/api/*` endpoints return `404 NOT_FOUND` on Vercel
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/api/health` (and all `/api/*` routes)
- **Severity:** **Critical**
- **Steps to reproduce:**
  1. Send `GET` to `https://trade-bridge-global-o66i.vercel.app/api/health` or `POST` to `/api/auth/login`.
  2. Load `https://trade-bridge-global-o66i.vercel.app` in Chromium and monitor Network tab.
- **Expected result:** `/api/health` returns `200 OK` JSON `{ status: 'ok', ... }`; `/api/auth/*`, `/api/ecosystem/*`, `/api/marketplace/*`, and `/api/operations/*` respond with valid JSON payloads.
- **Actual result:** Every API call returns `HTTP 404` (`text/plain; charset=utf-8`) with body `"The page could not be found\n\nNOT_FOUND\n..."`.
- **Screenshot:** `qa-screenshots/19_register_404_error.png`, `qa-screenshots/27_vercel_404_api_docs.png`
- **Console or network error:** `Failed to load resource: the server responded with a status of 404 ()` across 17+ captured API requests.
- **Root cause (confirmed):** Repository has no `vercel.json` and no `api/` serverless entry point. `package.json` `"build": "vite build"` builds only the static SPA (`dist/`), leaving `server.ts` undeployed on Vercel.
- **Recommended fix:** Either deploy the full-stack Node/Express + Socket.IO server to a container/Node host (e.g., Cloud Run, Render, Railway, Fly.io using the included `Dockerfile`) OR add a Vercel Serverless entry (`api/index.ts` exporting the Express app) with external MongoDB (`MONGODB_URI`) and S3 object storage.
- **Testing status:** Failed (Verified Live).

---

### BUG-02 — Broken API Documentation Link (`/api/docs`)
- **Module:** Public Footer / OpenAPI Documentation
- **Bug title:** Clicking "API Documentation" opens a Vercel 404 error page
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/api/docs`
- **Severity:** **High**
- **Steps to reproduce:**
  1. Scroll to the footer on `https://trade-bridge-global-o66i.vercel.app`.
  2. Click `API Documentation` (`<a href="/api/docs" target="_blank">`).
- **Expected result:** Interactive Swagger UI documentation loads from `openApiSpec`.
- **Actual result:** Opens Vercel `404 NOT_FOUND` page ("This page doesn't exist").
- **Screenshot:** `qa-screenshots/27_vercel_404_api_docs.png`
- **Console or network error:** `404 https://trade-bridge-global-o66i.vercel.app/api/docs`
- **Root cause (confirmed):** Express backend hosting Swagger UI (`server.ts:158`) is not deployed on Vercel.
- **Recommended fix:** Deploy the backend API/Swagger service or host static OpenAPI docs if running frontend-only on Vercel.
- **Testing status:** Failed (Verified Live).

---

### BUG-03 — Deep URL Routing & Page Refresh Return 404
- **Module:** Production Routing / SPA Navigation
- **Bug title:** Navigating directly to `/marketplace`, `/pricing`, `/tools`, `/login`, or `/register` returns Vercel 404
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/marketplace`
- **Severity:** **High**
- **Steps to reproduce:**
  1. Navigate directly to `https://trade-bridge-global-o66i.vercel.app/marketplace` (or `/pricing`, `/tools`, `/login`, `/register`).
- **Expected result:** Application loads the SPA and routes to the requested view; clicking header/footer links also updates the browser URL cleanly.
- **Actual result:** Vercel returns `404 NOT_FOUND` (`"This page doesn't exist"`). Furthermore, internal navigation only uses React state (`publicPage` in `src/App.tsx:13`), so browser Back/Forward buttons and shareable URLs do not work.
- **Screenshot:** `qa-screenshots/26_vercel_404_deep_route.png`
- **Console or network error:** `404 text/plain` on `/marketplace`, `/pricing`, `/tools`, `/login`, `/register`.
- **Root cause (confirmed):** Missing `vercel.json` SPA rewrite (`"rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]`) and absence of URL history synchronization in `src/App.tsx`.
- **Recommended fix:** Add `vercel.json` fallback rewrite for non-API routes and synchronize `publicPage` with `window.location.pathname` / React Router.
- **Testing status:** Failed (Verified Live).

---

### BUG-04 — Auth Forms Surface Raw `SyntaxError` Toast Instead of Error Message
- **Module:** Authentication (`AuthViews.tsx`)
- **Bug title:** Login, Register, and Forgot Password display raw JSON parser failure toast (`Unexpected token 'T', "The page c"... is not valid JSON`)
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/` (Sign In / Register view)
- **Severity:** **Critical**
- **Steps to reproduce:**
  1. Click `Sign In` or `Register Business`.
  2. Fill valid form values and submit.
- **Expected result:** Account logs in / registers, or displays a clear human-readable service error when an HTTP error occurs.
- **Actual result:** `fetch('/api/auth/login')` receives `404 text/plain`, `await res.json()` throws `SyntaxError: Unexpected token 'T', "The page c"... is not valid JSON`, and that raw technical string is displayed to the user in the toast notification.
- **Screenshot:** `qa-screenshots/19_register_404_error.png`, `qa-screenshots/28_fresh_login_error_toast.png`
- **Console or network error:** `POST /api/auth/login` -> `404`; `POST /api/auth/register` -> `404`.
- **Root cause (confirmed):** `src/components/AuthViews.tsx` (`lines 65, 104, 133, 155, 175, 195`) calls `await res.json()` unconditionally before checking `res.ok` or `content-type`.
- **Recommended fix:** Parse JSON safely only when `content-type` includes `application/json`, or reuse the safer `apiFetch` helper in `AuthContext.tsx` with friendly fallback messages for HTTP 404/5xx responses.
- **Testing status:** Failed (Verified Live).

---

### BUG-05 — Home Page Categories Blank & Zero Counters Without Error State
- **Module:** Public Homepage (`PublicPages.tsx`)
- **Bug title:** Global Trade Categories grid renders completely blank and KPI metrics default to `0` silently when API fails
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/`
- **Severity:** **Medium**
- **Steps to reproduce:**
  1. Load `https://trade-bridge-global-o66i.vercel.app/`.
  2. Scroll to `Global Trade Categories` and KPI counters.
- **Expected result:** Categories load from `/api/ecosystem/public/home-summary`; if API is unreachable, show an explicit loading/unavailable fallback state rather than misleading `0` counters and empty whitespace.
- **Actual result:** `Global Trade Categories` displays only its heading and subtitle with empty space below, and all 4 counters show `0`.
- **Screenshot:** `qa-screenshots/01_home_desktop_1440.png`
- **Console or network error:** `404 /api/ecosystem/public/home-summary` swallowed by `.catch(() => {})` (`PublicPages.tsx:86`).
- **Root cause (confirmed):** Silent `.catch(() => {})` leaves `homeData` as `null`.
- **Recommended fix:** Track `homeError` / `homeLoading` state and render an explicit "Live marketplace directory unavailable" banner instead of silent zeros/blank grid.
- **Testing status:** Failed (Verified Live).

---

### BUG-06 — Pricing Page Renders Empty Below Header on API Failure
- **Module:** Public Pricing Page (`PublicPages.tsx`)
- **Bug title:** Pricing page shows no subscription tiers and no fallback/error UI
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/` (Pricing tab)
- **Severity:** **High**
- **Steps to reproduce:**
  1. Click `Pricing` in the header or footer.
- **Expected result:** Subscription tiers (Free, Starter, Growth, Enterprise, etc.) render, or an error/loading notice is shown.
- **Actual result:** Large empty whitespace appears below `"Transparent Trade Subscriptions"`.
- **Screenshot:** `qa-screenshots/13_pricing.png`
- **Console or network error:** `404 /api/ecosystem/plans` silently ignored (`PublicPages.tsx:157`).
- **Root cause (confirmed):** `plans` initializes as `[]`, `fetch('/api/ecosystem/plans')` swallows errors, and no empty/error JSX branch exists (`PublicPages.tsx:1091-1120`).
- **Recommended fix:** Add loading skeleton and explicit error/empty state card when `plans.length === 0`.
- **Testing status:** Failed (Verified Live).

---

### BUG-07 — Marketplace Throws Unhandled Promise Rejection & Lacks Filter Reset / Labels
- **Module:** Global Marketplace (`PublicPages.tsx`)
- **Bug title:** `loadProducts()` throws unhandled `SyntaxError` on non-JSON response; missing Clear Filters button and accessible labels
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/` (Marketplace / Find Products)
- **Severity:** **Medium**
- **Steps to reproduce:**
  1. Click `Marketplace` or `Apply` filter button.
  2. Observe browser `pageerror` events and DOM filter bar.
- **Expected result:** Errors are caught gracefully with user feedback; users can clear filters in one click; all 8 inputs/selects have accessible labels.
- **Actual result:** `loadProducts` (`PublicPages.tsx:106-113`) has no `try/catch` around `fetch` / `res.json()`, throwing an unhandled Promise rejection (`SyntaxError: Unexpected token 'T'...`). Filter bar has no Clear/Reset button and `8` unlabeled inputs/selects.
- **Screenshot:** `qa-screenshots/02_marketplace_search.png`, `qa-screenshots/03_global_marketplace.png`
- **Console or network error:** `pageerror: Unexpected token 'T', "The page c"... is not valid JSON` (triggered 4 times during session); `404 /api/marketplace/products?...`.
- **Root cause (confirmed):** Missing `try/catch` and `res.ok` check in `loadProducts()` (`PublicPages.tsx:89-114`).
- **Recommended fix:** Add `res.ok` + `try/catch` + error banner, add a `Clear Filters` button, and add `aria-label` or `<label>` to all filter fields.
- **Testing status:** Failed (Verified Live).

---

### BUG-08 — Cannot Switch Between Sign In and Register via Header/Footer Links
- **Module:** Authentication Navigation (`AuthViews.tsx` & `App.tsx`)
- **Bug title:** Clicking `Sign In` while on `Register Business` (or `Register Business` while on `Sign In`) fails to switch forms
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/` (Auth screen)
- **Severity:** **High**
- **Steps to reproduce:**
  1. Click `Register Business` in the footer (`Register Your Global Trade Company` renders).
  2. Click `Sign In` in the top header or footer.
  3. Repeat in reverse: click `Sign In` in the header, then click `Register Business` in the footer.
- **Expected result:** Form switches immediately to Sign In (or Registration).
- **Actual result:** Screen remains frozen on whichever auth form mounted first (`Register` stays on `Register`; `Sign In` stays on `Sign In`). Only the internal card toggle buttons work.
- **Screenshot:** Verified in Playwright (`regH1 === afterHeaderSignInH1 === 'Register Your Global Trade Company'`).
- **Root cause (confirmed):** `AuthViews.tsx:23` initializes `useState(initialMode...)` once and never updates when `initialMode` prop changes; `App.tsx:60` omits `key={publicPage}`.
- **Recommended fix:** Add `useEffect(() => { setMode(initialMode); }, [initialMode])` in `AuthViews.tsx` or pass `key={publicPage}` in `App.tsx`.
- **Testing status:** Failed (Verified Live).

---

### BUG-09 — Mobile & Tablet Header Lacks Navigation Menu (`< 1024px`)
- **Module:** Responsive Header (`PublicHeaderFooter.tsx`)
- **Bug title:** Marketplace, Buying RFQs, Logistics, Trade Tools, and Pricing links disappear completely on mobile & tablet with no hamburger menu
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/`
- **Severity:** **High**
- **Steps to reproduce:**
  1. Resize viewport to `360×800`, `390×844`, or `768×1024`.
  2. Inspect the top navigation header.
- **Expected result:** A mobile menu button/drawer exposes all top-level navigation links below `lg` (`1024px`).
- **Actual result:** `<nav className="hidden lg:flex ...">` hides all 5 links, leaving only the brand logo and `Sign In`. Mobile users must scroll all the way to the footer to reach Trade Tools, Logistics, Pricing, or Buying RFQs.
- **Screenshot:** `qa-screenshots/23_responsive_home_390x844.png`, `qa-screenshots/23_responsive_home_768x1024.png`
- **Root cause (confirmed):** `PublicHeaderFooter.tsx:59` hides `<nav>` on `< lg` without providing a responsive menu drawer.
- **Recommended fix:** Add a `lg:hidden` accessible hamburger menu button (`aria-expanded`, `aria-label="Open menu"`) rendering the 5 nav links in a collapsible drawer.
- **Testing status:** Failed (Verified Live).

---

### BUG-10 — Contact Us Form Performs Fake Local Submission Without Backend API
- **Module:** Public Contact Page (`PublicPages.tsx`)
- **Bug title:** Submitting Contact Us displays `"Inquiry received."` without sending any HTTP request
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/` (Contact Us)
- **Severity:** **Medium**
- **Steps to reproduce:**
  1. Open `Contact Us` from footer.
  2. Fill Name, Business Email, and Message, then click `Send Message`.
  3. Inspect Network requests.
- **Expected result:** Inquiry is sent to a backend endpoint (persisted in DB / emailed via SMTP) and fails gracefully if unavailable.
- **Actual result:** Zero HTTP requests are sent (`networkRequestSent: false`); React immediately sets `setContactSubmitted(true)` (`PublicPages.tsx:1191-1194`), falsely reassuring users their message was recorded.
- **Screenshot:** `qa-screenshots/14_contact_us.png`
- **Root cause (confirmed):** Hardcoded client-only `onSubmit` handler in `PublicPages.tsx:1191-1195` with no backend endpoint.
- **Recommended fix:** Implement `POST /api/ecosystem/contact` backed by persistent storage/notifications and wire the form to `fetch`.
- **Testing status:** Failed (Verified Live).

---

### BUG-11 — Socket.IO Real-Time Architecture Incompatible with Vercel Serverless
- **Module:** Real-Time Messaging & Notifications (`server.ts`, `AuthContext.tsx`)
- **Bug title:** Socket.IO polling/WebSocket fails (`404`) and cannot operate persistently on Vercel Serverless Functions
- **Page URL:** `https://trade-bridge-global-o66i.vercel.app/socket.io/?EIO=4&transport=polling`
- **Severity:** **Critical**
- **Steps to reproduce:**
  1. Request `/socket.io/?EIO=4&transport=polling` on deployed domain.
  2. Inspect `server.ts:33-104` and `src/context/AuthContext.tsx:217-220`.
- **Expected result:** Authenticated clients connect via WebSocket/Socket.IO for real-time presence, typing indicators, and message delivery.
- **Actual result:** `/socket.io/` returns `404 NOT_FOUND`. Even with Vercel Serverless Functions enabled, Vercel functions are short-lived/stateless and cannot maintain persistent WebSocket connections or an in-memory `onlineUsers = new Map()`.
- **Root cause (confirmed):** Stateful Socket.IO server embedded inside `server.ts` deployed to a serverless edge/static platform.
- **Recommended fix:** Host `server.ts` on a persistent Node/Docker runtime (Cloud Run, Railway, Render, Fly.io) OR replace Socket.IO with a managed serverless pub/sub provider (Ably/Pusher) + Redis presence.
- **Testing status:** Failed (Verified Live).

---

## 7. Security Findings (Non-Destructive Audit)

1. **Missing Authorization / IDOR Vulnerability on Customs Requests (`PATCH /api/operations/customs/requests/:id` — High):**  
   In `server/routes/operationsRoutes.ts:595-609`, the route uses `requireAuth` only and **does not verify** whether `req.user` owns the request (`clientCompanyId`), is the assigned `brokerCompanyId`, or has `customs_broker` / `super_admin` role. Any authenticated user from an unrelated company could tamper with `status`, `quotedFee`, or `checklist` on another company's customs request if they obtain its ID.
2. **Email Verification Token Returned in Registration JSON (`POST /api/auth/register` — High):**  
   In `server/routes/authRoutes.ts:242`, `emailVerificationToken: verificationToken` is unconditionally returned in the JSON payload (unlike `forgot-password`, which gates `devResetToken` behind `NODE_ENV !== 'production'`). Any attacker registering with someone else's email can immediately verify email ownership via `POST /api/auth/verify-email` without mailbox access.
3. **Ephemeral Random JWT Secrets Per Process (`server/middleware/auth.ts:7-16` — High):**  
   If `JWT_SECRET` / `JWT_REFRESH_SECRET` env vars are omitted, the server generates `crypto.randomBytes(32)` per process startup. On multi-instance or serverless deployments, every cold start invalidates all issued tokens. Fail-fast startup validation should be enforced in production.
4. **Unprotected First-Run Super Admin Claim if Passcode Unset (`server/routes/authRoutes.ts:43-64` — Medium):**  
   If `ADMIN_BOOTSTRAP_PASSCODE` is not set in environment variables on a fresh database, any anonymous internet user can call `POST /api/auth/bootstrap-admin` and seize `super_admin`.
5. **Missing Browser Security Headers on Live Vercel Deployment (Medium):**  
   Live response headers from `https://trade-bridge-global-o66i.vercel.app` showed:
   - `Strict-Transport-Security`: Present (`max-age=63072000; includeSubDomains; preload`)
   - `Content-Security-Policy`: `null` (missing)
   - `X-Frame-Options`: `null` (missing)
   - `X-Content-Type-Options`: `null` (missing)
   - `Access-Control-Allow-Origin`: `*` (wildcard on root static response)
6. **Non-Exposure Check Passed:** `/.env`, `/package.json`, and `/server.ts` all returned `404` on the deployed site.

---

## 8. UI/UX & Accessibility Findings

1. **Missing Mobile/Tablet Header Navigation (`BUG-09`):** Hidden `<nav>` below `1024px` (`360px`, `390px`, `768px`) with no mobile menu toggle.
2. **Unlabeled Form Controls:**
   - Homepage Hero search input lacks `<label>` or `aria-label` (`1` unlabeled input).
   - Marketplace filter bar has `8` inputs/selects without `<label>` or `aria-label` (`Keyword`, `Category`, `Origin Country`, `Supplier Type`, `Max Price`, `Max MOQ`, `Delivers to Country`, `Sort By`).
3. **Missing Clear/Reset Filters Action on Marketplace:** Users applying multiple filters must manually clear 7 inputs/checkboxes one by one.
4. **Inconsistent Currency Number Formatting in Trade Tools:**
   - Export Profit Calculator (`$9,000`) and Freight `Base Carriage` (`$1,200`) format with thousands commas, while Import Landed Cost (`$28408.30`) and Freight `Estimated Total Freight` (`$1930.00`) omit thousands separators.
5. **Buttons Missing Explicit `type="button"`:** `26` `<button>` elements on the Homepage omit an explicit `type` attribute.
6. **Responsive & Contrast Positives:**
   - `0px` horizontal overflow across all 5 tested viewports (`360×800`, `390×844`, `768×1024`, `1440×900`, `1920×1080`) on Home, Trade Tools, and Incoterms table.
   - Crisp `Outfit` display font, legible light/dark theme contrast, and visible keyboard `Tab` focus outline (`outline: auto`).

---

## 9. Performance Findings

- **Initial Navigation (`1440×900`):** `initialGotoMs = 1021ms`, `domContentLoadedMs = 271ms`, `loadEventMs = 271ms`, HTML transfer size `1064 bytes`.
- **Media Assets:** `4/4` hero/feature images loaded cleanly (`naturalWidth` 1200px–1376px, `0` broken images).
- **Bundle Size Observation (from `vite build`):** Main client JS chunk is `1,234.09 kB` (`327.30 kB` gzipped), triggering Vite's >500 kB chunk warning due to bundling `recharts`, `lucide-react`, and workspace modules in a single entry chunk. Route/tab code-splitting (`React.lazy` for `WorkspaceShell` and `TradeToolsSuite`) would substantially reduce initial JS parse time on mobile devices.

---

## 10. Deployment Configuration Issues

| Area | Current Configuration | Impact on Vercel Production | Required Fix |
| --- | --- | --- | --- |
| **API Routing** | No `vercel.json`, no `api/` entry point | All `/api/*` and `/api/docs` return `404` | Deploy `server.ts` on a full-stack Node host (Cloud Run/Railway/Render/Docker) or expose Express via Vercel `api/` + `vercel.json` |
| **SPA Routing** | Client state only, no URL rewrite | Direct hits to `/marketplace`, `/pricing`, etc. return `404` | Add `vercel.json` SPA rewrites + History API routing |
| **Database** | `server/db/store.ts` falls back to local `data/tradebridge.sqlite` | Data is lost/read-only on serverless invocations if `MONGODB_URI` is unset | Provision MongoDB Atlas (`MONGODB_URI`) and fail startup in production if unset |
| **File Storage** | `server/services/storageService.ts` writes to `./storage/{public,private}` | Uploaded company verification docs & product images vanish across serverless restarts/deployments | Replace local `multer.diskStorage` with AWS S3 / R2 / GCS signed object storage |
| **Real-time WebSockets** | Stateful Socket.IO in `server.ts` (`onlineUsers` Map) | Incompatible with Vercel Serverless Functions | Use persistent Docker/Node hosting for `server.ts` or migrate to Pusher/Ably + Redis |

---

## 11. Browser Screenshots Index

All 38 screenshots captured from `https://trade-bridge-global-o66i.vercel.app` are saved in `qa-screenshots/`:
- **Core Public & Empty/Error States:** `01_home_desktop_1440.png`, `02_marketplace_search.png`, `03_global_marketplace.png`, `04_find_products.png`, `05_find_buyers.png`, `06_buying_rfqs.png`, `07_logistics.png`, `08_customs_brokers.png`, `09_business_directory.png`, `11_country_guide.png`, `12_how_it_works.png`, `13_pricing.png`, `14_contact_us.png`, `17_home_dark_mode.png`
- **Auth & Routing Failures:** `15_register_business.png`, `16_sign_in.png`, `18_login_404_error.png`, `19_register_404_error.png`, `25_invite_registration.png`, `26_vercel_404_deep_route.png`, `27_vercel_404_api_docs.png`, `28_fresh_login_error_toast.png`
- **13 Trade Tools:** `10_trade_tools.png`, `20_5__Commercial_Invoice_Gen.png`, `20_6__Proforma_Invoice_Gen.png`, `20_7__Packing_List_Generator.png`, `21_break_even_chart.png`, `22_country_docs_checklist.png`
- **Responsive Matrix (`360×800`, `390×844`, `768×1024`, `1440×900`, `1920×1080`):** `23_responsive_home_*.png` (5 files) and `24_responsive_tools_*.png` (5 files)

---

## 12. Recommended Fixes (Prioritized)

1. **P0 — Fix Full-Stack Hosting & Persistence Architecture:** Deploy the Express + Socket.IO backend (`Dockerfile` / `server.ts`) with managed **MongoDB (`MONGODB_URI`)**, **S3/object storage** (replacing local `./storage`), and mandatory `JWT_SECRET` / `JWT_REFRESH_SECRET` / `ADMIN_BOOTSTRAP_PASSCODE` env vars — OR add Vercel `api/` + `vercel.json` + S3 + managed pub/sub real-time messaging.
2. **P0 — Security Hardening:**
   - Enforce company/role authorization inside `PATCH /api/operations/customs/requests/:id`.
   - Remove `emailVerificationToken` from `POST /api/auth/register` HTTP responses in production (deliver via SMTP only).
   - Add `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and appropriate `CSP` headers in `vercel.json` / `helmet`.
3. **P1 — Frontend Resilience & Auth Navigation Fixes:**
   - Sync `AuthViews` `mode` with `initialMode` prop (`useEffect` or `key={publicPage}`).
   - Safely check `res.ok` and `content-type` before calling `res.json()` in `AuthViews.tsx` and `PublicPages.tsx` (`loadProducts`, `home-summary`, `plans`), and render explicit error/empty states on Home and Pricing.
   - Wire `Contact Us` form to a real backend endpoint.
4. **P1 — Mobile Navigation & Accessibility:**
   - Add a responsive mobile/tablet navigation drawer in `PublicHeaderFooter.tsx` for `< 1024px`.
   - Add `aria-label` / `<label>` to all Marketplace filter controls, add a `Clear Filters` button, and add `type="button"` to non-submit buttons.
5. **P2 — UI Polish & Code Splitting:**
   - Standardize `.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })` formatting across all Trade Tools currency metrics.
   - Lazy-load `WorkspaceShell` and `TradeToolsSuite` to split the `1.23 MB` client bundle.

---

## 13. Production Readiness Assessment

| Category | Status | Notes |
| --- | --- | --- |
| Client-Side Trade Tools & Public Marketing UI | **Partial Pass** | Calculations and desktop layout work well; missing mobile header menu, Contact backend, and Pricing error state |
| Backend API & Database Persistence | **Fail** | 100% of `/api/*` endpoints return `404` on Vercel; local SQLite/disk storage unsuitable for serverless |
| Auth, RBAC, Multi-Tenant Workflows & PDFs | **Blocked / Fail** | Unusable in production due to `404` on `/api/auth/*`; critical `AuthViews` mode-switch bug and customs IDOR found |
| Real-Time Messaging (Socket.IO) | **Fail** | `/socket.io/` returns `404` and architecture is incompatible with Vercel Serverless |
| Security Posture | **Needs Remediation** | Customs IDOR, verification token disclosure in JSON, ephemeral JWT secret fallback, missing security headers |

**Overall Verdict:** **DO NOT LAUNCH TO PRODUCTION** until the backend, persistent database/object storage, real-time transport, security fixes, and frontend routing/error handling issues listed in P0–P1 are resolved and re-verified end-to-end against staging/production.
