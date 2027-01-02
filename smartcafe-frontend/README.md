# SmartCafe Frontend

React 19 + Vite + Tailwind CSS 4 app for the SmartCafe table-ordering system.

## Run it

```bash
cd smartcafe-frontend
cp .env.example .env     # then edit if your backend is not on localhost:8080
npm install
npm run dev              # http://localhost:5173
```

The Spring Boot backend (`../smartcafe`) must be running on port 8080 for live data.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server (proxies `/api` to the backend) |
| `npm test` | Run the Vitest suite (31 tests) |
| `npm run build` | Production build into `dist/` |
| `npm run lint` | Run oxlint |

## Pages

| Route | Page | Purpose |
| --- | --- | --- |
| `/` , `/table/:qrToken` | `MenuPage` | Browse the menu, shared table cart |
| `/order/:orderId` | `OrderPage` | Live order tracker, items, payment request (staff confirm) |
| `/booking` | `BookingPage` | Reserve a table, view / cancel bookings |
| `/dashboard` | `DashboardPage` | Barista view: orders by status, table sessions |
| `/dashboard/qr` | `QrCodesPage` | Print / download a QR code per table, add tables |
| `/dashboard/menu` | `MenuAdminPage` | Menu & prices (admin): categories, items, photos, availability |
| `*` | `NotFoundPage` | 404 |

The **Scan QR** button in the navbar opens `QrScannerModal` (camera via `jsqr`, or paste the link).

The app opens in Arabic (right to left); the language button in the navbar switches to English and the choice is remembered.

## Backend endpoints used

| Endpoint | Exists in backend today? |
| --- | --- |
| `GET /api/orders` (admin), `GET /api/orders/{id}`, `GET /api/orders/{id}/items`, `PUT /api/orders/{id}/status` | Yes |
| `POST /api/tables/addTable`, `GET /api/tables/{qrToken}`, `POST /api/session/start/{qrToken}`, session end | Yes |
| `GET /api/tables` (no QR tokens), `GET /api/tables/qr-codes` (admin) | Yes |
| `GET/POST /api/bookings`, `PUT /api/bookings/{id}/status` | **No** (model and repository exist, no controller) |
| `POST /api/orders/{id}/pay?method=` (requests payment), `PUT /api/orders/{id}/confirm-payment` (admin) | Yes |

Until those exist, bookings fall back to **demo mode** (saved in the browser's `localStorage`).

Guest cart and order calls send the table's session token in the `X-Session-Token` header.

## Environment variables

| Variable | Used for |
| --- | --- |
| `VITE_API_BASE_URL` | Backend base URL (empty = same origin / dev proxy) |
| `VITE_PUBLIC_URL` | Site URL printed inside table QR codes (e.g. your Vercel URL) |
| `BACKEND_URL` | Dev/preview proxy target (default `http://localhost:8080`) |
