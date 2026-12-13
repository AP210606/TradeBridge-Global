# TradeBridge Global — End-to-End B2B Import & Export Ecosystem

TradeBridge Global is a full-stack B2B international trade platform connecting importers, exporters, manufacturers, suppliers, logistics companies, customs brokers, and inspection agencies.

## Key Modules Implemented
- **Public Website & Discovery**: Home, Global Marketplace, Find Products/Buyers/Suppliers/Manufacturers, Buying Requirements (RFQs), Logistics Services, Customs Brokers, Business Directory (with Claim Business & Removal requests), Country-wise Trade Guide, Pricing, How It Works, About, Contact, Help, Privacy, Terms.
- **Authentication & Multi-Role Company Accounts**: JWT access/refresh tokens, bcrypt password hashing, email verification, password reset, first-run Super Admin setup, multi-role company profiles, private verification document storage, and team RBAC.
- **Global Marketplace & RFQs**: Server-side filtered product catalog, saved shortlists, enquiries, suspicious listing reports, RFQ creation, supplier quotations, revisions, shortlisting, and quotation-to-order conversion.
- **Real-Time Messaging (Socket.IO)**: Live buyer/seller/logistics/customs conversations, online presence, typing indicators, read receipts, attachments, and block controls.
- **Order & PDF Trade Documentation**: Full order lifecycle with audit logs + PDFKit generation for Commercial Invoice, Proforma Invoice, Packing List, Purchase Order, Sales Contract Draft, Quotation, Shipping Instructions, Delivery Note, Expense Report, and Trade Transaction Summary, alongside separate tracking of externally issued Bills of Lading, Air Waybills, and Certificates of Origin.
- **Logistics, Shipment Tracking & Customs Clearance**: Freight service profiles, booking requests, freight quote comparisons, confirmed bookings creating tracked shipments with explicit source & update timestamps, and customs clearance checklists.
- **Payments, Expenses & P&L**: Multi-currency payment records, trade expense tracking, and P&L reporting (with clear manual/sandbox labeling — TradeBridge Global does not hold customer escrow funds).
- **13 Free Import-Export Tools**: Export Profit, Import Landed Cost, Currency Converter, HS Code Finder, Commercial/Proforma/Packing List Generators, Container Volume, CBM, Freight Estimator, Break-Even Calculator, Incoterms 2020 Guide, and Country Documentation Checklist.
- **AI Trade Assistant**: Server-side `@google/genai` (`gemini-4-hydrogen`) assistant grounded in authorized workspace data.
- **Super Admin & Outreach CRM**: Verification approvals, CSV lead import/export, outreach pipeline, voluntary invitation links, directory management, disputes, platform settings, and audit logs.

---

## Local Installation (Windows, macOS, Linux & VS Code)

### Prerequisites
- **Node.js 22+** (`node -v` should be `v22.x` or newer)
- **VS Code** (recommended extensions: ESLint, Tailwind CSS IntelliSense)
- **Optional**: MongoDB 7+ (if omitted, TradeBridge automatically runs on embedded local SQLite storage in `./data/tradebridge.sqlite`).

### Steps in VS Code Terminal (Windows PowerShell / macOS / Linux)
1. Clone or open the project folder in VS Code.
2. Copy `.env.example` to `.env`:
   - Windows PowerShell: `Copy-Item .env.example .env`
   - macOS/Linux: `cp .env.example .env`
3. Install dependencies:
   ```bash
   npm install
   ```
4. Configure `.env` (see External Credentials section below for optional keys).
5. (Optional) Initialize an initial Super Admin via CLI, OR use the first-run **Claim Super Admin** banner on the Sign In screen:
   ```bash
   ADMIN_EMAIL=admin@yourdomain.com ADMIN_PASSWORD=StrongPassword123! npm run setup:admin
   ```
6. Start the development server (Express + Socket.IO + Vite on port 3000):
   ```bash
   npm run dev
   ```
7. Open `http://localhost:3000` in your browser.
8. Interactive API documentation (Swagger/OpenAPI) is available at `http://localhost:3000/api/docs`.

---

## Running Automated Tests & Build Checks
- Run Vitest + Supertest integration suite:
  ```bash
  npm test
  ```
- TypeScript check:
  ```bash
  npm run lint
  ```
- Production build & start:
  ```bash
  npm run build
  npm run start
  ```

---

## Docker Deployment
```bash
docker compose up --build -d
```
This launches MongoDB on `27017` and TradeBridge Global on `3000` with persistent volumes for database, uploads, and local data.

---

## Features Requiring External Credentials or Commercial Partnerships
| Feature | Environment Variables | Notes |
| --- | --- | --- |
| **AI Trade Assistant** | `GEMINI_API_KEY` | Required for live Gemini responses on `/api/ecosystem/ai/assist`. |
| **MongoDB Production DB** | `MONGODB_URI` | Uses embedded SQLite (`./data/tradebridge.sqlite`) when omitted. |
| **SMTP Transactional Email** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Required for live outbound emails. |
| **S3-Compatible Object Storage** | `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_REGION` | Uses access-controlled local `./storage/` directories when omitted. |
| **Live Payment Gateway** | `PAYMENT_PROVIDER_KEY` | Platform operates in manual/sandbox payment recording mode until an authorized payment processor is configured. |
| **Live Carrier Tracking API** | `CARRIER_API_KEY` | Tracking defaults to authorized logistics partner manual updates with explicit source attribution. |
| **Business Discovery API** | `DISCOVERY_API_KEY` | Optional adapter for licensed business discovery sources; CSV/manual review supported out of the box. |
