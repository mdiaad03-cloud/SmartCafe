<div align="center">

# ☕ Smart Cafe — QR Table Ordering & Cafe Operations Platform

### Collaborative Table Ordering, Real-Time Shared Cart, Live Barista Dashboard & Smart Reservations

[![Java](https://img.shields.io/badge/Java-17-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2.0-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![SQL Server](https://img.shields.io/badge/SQL%20Server-Database-CC2927?style=for-the-badge&logo=microsoftsqlserver&logoColor=white)](https://www.microsoft.com/en-us/sql-server)
[![Vitest](https://img.shields.io/badge/Vitest-39%2F39%20Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![JUnit 5](https://img.shields.io/badge/Maven%20Tests-55%2F55%20Passing-25A162?style=for-the-badge&logo=junit5&logoColor=white)](https://junit.org/junit5/)

**A full-stack cafe ordering & operations platform where guests scan a physical table QR code, order together in a real-time shared table cart, pay digitally, and track kitchen prep — paired with a JWT-protected Barista Dashboard, Table Reservations, and printable QR generator.**

**Live Storefront:** https://smartcafe-web.onrender.com • **Live API:** https://smartcafe-api.onrender.com • **Figma Design:** [UI Design & Screens](https://www.figma.com/design/pEhsDcM5fHys0hvNjjAW2z)

[Architecture](#-system-architecture) •
[Live Showcase](#-project-showcase) •
[Customer Flow](#-qr-to-payment-customer-flow) •
[API Reference](#-rest-api-reference) •
[Quick Start](#-quick-start-guide) •
[Testing](#-testing--verification)

</div>

---

## 🏗️ System Architecture

Smart Cafe separates customer table ordering from barista floor operations while syncing both against one transactional Spring Boot REST backend and Microsoft SQL Server database.

```mermaid
flowchart TB
    subgraph Clients["Frontend Surfaces — React 19 + Vite 8 + Tailwind CSS v4"]
        Guest["📱 Guest Mobile / Tablet<br/>QR Camera Scanner · Category Menu · Shared Cart · Payment"]
        Barista["🖥️ Barista / Cashier Screen<br/>Live Order Queue · Kitchen Status · Active Tables · QR Print Sheet"]
    end

    subgraph API["Backend API — Spring Boot 4.2.0 (Java 17)"]
        Controllers["7 REST Controllers<br/>Category · MenuItem · Table · TableSession · CartItem · Order · Booking"]
        Services["Service Layer + Pricing Parity<br/>12% Service Calculation · Availability Check · Exception Advice (4xx)"]
    end

    subgraph Storage["Persistence Layer"]
        MSSQL[("🗄️ Microsoft SQL Server<br/>Production / Dev")]
        H2[("🧪 H2 In-Memory DB<br/>Integration Tests")]
    end

    Guest -->|Axios REST + 3s Cart & Order Polling| Controllers
    Barista -->|Axios REST + 5s Dashboard Polling| Controllers
    Controllers --> Services
    Services --> MSSQL
    Services -.->|Profile / Test Override| H2
```

---

## 🔄 QR-to-Payment Customer Flow

```mermaid
sequenceDiagram
    actor Guest as 👥 Table Guests (Phones)
    participant Scanner as 📷 In-Page QR Scanner (jsQR)
    participant App as ⚛️ React Storefront
    participant API as 🍃 Spring Boot API
    actor Barista as 👨‍🍳 Barista Dashboard

    Guest->>Scanner: Tap "Scan QR" (getUserMedia rear camera or upload PNG)
    Scanner-->>App: Decode /table/{qrToken}
    App->>API: GET /api/tables/{qrToken}
    API-->>App: CafeTable (404 JSON if invalid token)
    App->>API: POST /api/session/start/{qrToken}
    API-->>App: Active TableSession ID + sessionToken (sent back as X-Session-Token)

    loop Multiple guests on same table (3s sync)
        Guest->>App: Enter name once & tap "+" on menu items
        App->>API: POST /api/cart/add/{sessionId}/{menuItemId}?quantity=1&addedBy=...
        App->>API: GET /api/cart/{sessionId}
    end

    Note over App,API: Shared 12% service charge parity: subtotal + Math.round(subtotal * 0.12)

    Guest->>App: Click "Send order to the bar →"
    App->>API: POST /api/orders/create/{tableId}
    API-->>App: Order #id (PENDING, UNPAID, total with 12%)
    Guest->>App: Choose Cash / Card / Wallet
    App->>API: POST /api/orders/{orderId}/pay?method=CASH|CARD|WALLET (REQUESTED)
    Barista->>API: PUT /api/orders/{orderId}/confirm-payment (PAID)
    Barista->>API: PUT /api/orders/{orderId}/status?status=PREPARING|READY|DELIVERED|CANCELLED
    App->>API: GET /api/orders/{orderId} (3s live status polling)
```

---

## 📸 Project Showcase

### 🛍️ Customer Storefront & Collaborative Table Cart
> Compact editorial hero banner keeping categories, product cards, and the live shared table cart above the fold on desktop and tablet landscape. Multiple guests at the same table see each person's items grouped by name alongside synchronized `Subtotal`, `Service 12%`, and `Total`.

![Customer Storefront Showcase](./docs/menu-storefront.png)

---

### 📊 Full-Width Barista & Operations Dashboard
> Responsive full-screen dashboard built for counter tablets and desktop monitors (`w-full`). Displays newest-first order cards with item breakdowns, payment status badges (`PAID` / `UNPAID`), single-click workflow controls (`PENDING` → `PREPARING` → `READY` → `DELIVERED`), active table occupancy, and reservations.

![Barista Dashboard Showcase](./docs/barista-dashboard.png)

---

### 📱 Dynamic Table QR Code Generator & Printable Cards
> Generates high-contrast, scannable `<canvas>` QR codes pointing directly to `${VITE_PUBLIC_URL}/table/{qrToken}` with one-click PNG downloads and print-ready sheets for cafe tables.

![Table QR Codes Showcase](./docs/qr-codes.png)

---

## ✨ Key Features

| Feature | Implementation Details |
| :--- | :--- |
| 📷 **In-Page Camera QR Scanner** | Opens rear camera (`facingMode: { ideal: "environment" }`) directly inside `QrScannerModal` via `getUserMedia` + `jsQR`, plus photo/camera upload fallback (`capture="environment"`) and quick table links. |
| 👥 **Collaborative Table Sessions** | Every guest scanning the same table QR joins the shared active `TableSession`. Items appear grouped by `addedBy` with live 3-second polling across devices. |
| 🧮 **12% Service Charge Parity** | Frontend (`src/utils/pricing.js`) and backend (`OrderServiceImpl.createOrder`) use the exact same rounded 12% formula (`Math.round(subtotal * 0.12)`) so cart, order, and payment totals always match. |
| 🏷️ **Multi-Category Menu & Search** | Top category pills (`All`, `Drinks`, `Espresso & Coffee`, `Iced Coffee`, `Frappuccino`, `Matcha & Tea`, `Refreshers`, `Bakery`) paired with instant text filtering. |
| 💳 **Multi-Method Checkout** | Guests request payment by **Cash**, **Card**, or **Wallet** on `/order/:orderId` (`paymentStatus` becomes `REQUESTED`, storing `paymentMethod`); staff confirm it to mark the order `PAID`. |
| 📅 **Smart Table Reservations** | Guests query conflict-free tables by date, time window, and party size (`/booking`), confirm reservations (`CONFIRMED`), or cancel existing bookings (`CANCELLED`). |
| 🛡️ **Clean 4xx API Error Handling** | Global `@RestControllerAdvice` (`GlobalExceptionHandler`) returns structured JSON `404` / `400` responses instead of raw `500` server errors on bad QR tokens or invalid inputs. |
| 📱 **Responsive Touch UI** | `44px` minimum tap targets in navigation, constrained card photo heights on portrait tablets, zero horizontal overflow, and sticky mobile bottom cart drawer (`CartBottomBar`). |

---

## 📷 Camera QR Scanner Behavior & HTTPS Note

The `QrScannerModal` component (`src/components/QrScannerModal/QrScannerModal.jsx`) decodes QR tokens encoding `/table/<uuid>` or full URLs and validates them against `GET /api/tables/{qrToken}` before navigating:

- **Secure Contexts (`https://` or `http://localhost`)**: Automatically starts `navigator.mediaDevices.getUserMedia` on the rear camera and scans video frames smoothly via `jsQR`.
- **Non-HTTPS LAN Testing (`http://<local-ip>:5173`)**: Mobile browsers restrict live `getUserMedia` streams on insecure HTTP LAN origins. When detected, the modal explains the browser policy clearly and offers an instant **Upload QR Image** button (`<input type="file" accept="image/*" capture="environment">`), which opens the native phone camera on HTTP and decodes the captured QR photo via `jsQR`.
- **Error Handling**: Distinct user-facing messages for `NotAllowedError` (permission denied), `NotFoundError` (no camera detected), unrecognized QR format, and `404` unknown table tokens.

---

## 🗄️ Database Schema

All entities are mapped via Spring Data JPA / Hibernate (`ddl-auto=update`) to Microsoft SQL Server:

```mermaid
erDiagram
    CATEGORY ||--o{ MENU_ITEM : contains
    CAFE_TABLE ||--o{ TABLE_SESSION : hosts
    CAFE_TABLE ||--o{ BOOKING : reserves
    TABLE_SESSION ||--o{ CART_ITEM : holds
    TABLE_SESSION ||--o{ ORDERS : places
    MENU_ITEM ||--o{ CART_ITEM : referenced_in
    MENU_ITEM ||--o{ ORDER_ITEM : ordered_in
    ORDERS ||--o{ ORDER_ITEM : includes

    CATEGORY {
        int id PK
        string name
    }
    MENU_ITEM {
        int id PK
        string name
        double price
        string image
        boolean available
        int category_id FK
    }
    CAFE_TABLE {
        int id PK
        int number
        int seats
        string qr_token UK
        string status
    }
    TABLE_SESSION {
        int id PK
        string status
        datetime created_at
        int table_id FK
    }
    CART_ITEM {
        int id PK
        int quantity
        string note
        string added_by
        int session_id FK
        int menu_item_id FK
    }
    ORDERS {
        int id PK
        double total
        string status
        datetime created_at
        string payment_status
        string payment_method
        int session_id FK
    }
    ORDER_ITEM {
        int id PK
        int quantity
        double unit_price
        int order_id FK
        int menu_item_id FK
    }
    BOOKING {
        int id PK
        string customer_name
        string phone
        date booking_date
        time start_time
        time end_time
        int party_size
        string status
        int table_id FK
    }
```

---

## 🔌 REST API Reference

Base URL: `http://localhost:8080`

### Admin Authentication (JWT)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Admin sign-in (`{ "email", "password" }`) returning JWT token + role |
| `GET` | `/api/auth/me` | Return authenticated admin email & role (requires `Bearer <token>`) |

### Menu & Categories
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/category/getAllCategories` | Retrieve all non-archived menu categories |
| `POST` | `/api/category/addCategory` | Create a new menu category (`ROLE_ADMIN`, `{ "name", "nameAr" }`) |
| `PUT` | `/api/category/updateCategory/{id}` | Rename a category (`ROLE_ADMIN`) |
| `DELETE` | `/api/category/deleteCategory/{id}` | Archive an empty category (`ROLE_ADMIN`) |
| `GET` | `/api/item/getAllCategories` | Retrieve all non-archived menu items with category metadata |
| `GET` | `/api/item/category/{categoryid}` | Filter menu items by category ID |
| `POST` | `/api/item/addnewItem` | Create a new menu item (`ROLE_ADMIN`, `{ "name", "nameAr", "price", "image", "available", "category": { "id" } }`) |
| `PUT` | `/api/item/updateItem/{id}` | Full update of a menu item, same body (`ROLE_ADMIN`) |
| `PUT` | `/api/item/updateAvailability/{id}` | Mark available or sold out (`ROLE_ADMIN`, `?available=true\|false`) |
| `DELETE` | `/api/item/deleteItem/{id}` | Archive a menu item, kept in past orders (`ROLE_ADMIN`) |
| `POST` | `/api/item/uploadImage` | Upload a JPEG, PNG or WebP photo up to 500 KB (`ROLE_ADMIN`, multipart `file`, returns `url`) |
| `GET` | `/api/item/image/{id}` | Serve an uploaded photo |

### Tables & Live Sessions
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/tables` | List all cafe tables and statuses (without `qrToken`) |
| `GET` | `/api/tables/qr-codes` | List tables with their `qrToken` for printing (`ROLE_ADMIN`) |
| `GET` | `/api/tables/{qrToken}` | Resolve table by UUID QR token (`404` JSON if invalid) |
| `POST` | `/api/tables/addTable` | Add a new table (`ROLE_ADMIN`, auto-generates UUID `qrToken`) |
| `POST` | `/api/session/start/{qrToken}` | Start or reuse an `ACTIVE` session for a table (returns `sessionToken`) |
| `PUT` | `/api/session/end/{tableId}` | End the active session and free the table (`ROLE_ADMIN`) |
| `GET` | `/api/session/active/{tableId}` | Get currently active session for a table (`ROLE_ADMIN`) |

### Shared Cart, Orders & Payments
Guest endpoints require the table's `sessionToken` in the `X-Session-Token` header (`403` otherwise); `ROLE_ADMIN` bypasses it.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/cart/{sessionId}` | List all shared cart items in a session |
| `POST` | `/api/cart/add/{sessionId}/{menuItemId}` | Add item (`?quantity=&addedBy=&note=`) |
| `DELETE` | `/api/cart/remove/{itemId}` | Remove item from shared cart |
| `POST` | `/api/orders/create/{tableId}` | Convert active cart to order (`total = subtotal + 12% service`) |
| `GET` | `/api/orders` | List all orders for the barista dashboard (`ROLE_ADMIN`) |
| `GET` | `/api/orders/{orderId}` | Fetch a specific order |
| `GET` | `/api/orders/{orderId}/items` | Fetch line items for a specific order |
| `PUT` | `/api/orders/{orderId}/status` | Update status (`ROLE_ADMIN`, `?status=PENDING\|PREPARING\|READY\|DELIVERED\|CANCELLED`) |
| `POST` | `/api/orders/{orderId}/pay` | Request payment (`?method=CASH\|CARD\|WALLET`, sets `REQUESTED`) |
| `PUT` | `/api/orders/{orderId}/confirm-payment` | Mark order `PAID` (`ROLE_ADMIN`, optional `?method=`) |

### Table Bookings
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/bookings` | List all bookings with phone numbers (`ROLE_ADMIN` only) |
| `GET` | `/api/bookings/available-tables` | Find free tables (`?date=&startTime=&endTime=&partySize=`) |
| `POST` | `/api/bookings` | Create a confirmed reservation (requires manual `cafeTable.id`; returns per-booking `cancelToken`) |
| `POST` | `/api/bookings/create/{tableId}` | Create a confirmed table reservation for an explicit table (returns `cancelToken`) |
| `PUT` | `/api/bookings/{id}/status` | Cancel booking (`?status=CANCELLED`, requires `ROLE_ADMIN` or `cancelToken`) |
| `PUT` | `/api/bookings/{id}/cancel` | Cancel an existing booking (requires `ROLE_ADMIN` or `cancelToken`) |

---

## ⚙️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM v7, Tailwind CSS v4 (`@tailwindcss/vite`), Axios |
| **QR Tooling** | `jsqr` (client-side frame & image decoding), `qrcode` & `qrcode.react` (real QR generation) |
| **Backend** | Java 17 (Eclipse Temurin), Spring Boot 4.2.0 (`webmvc`, `data-jpa`, `validation`, `thymeleaf`), Lombok |
| **Database** | Microsoft SQL Server (`mssql-jdbc`) locally, PostgreSQL (`postgresql`) in `prod` profile, H2 in-memory for tests |
| **Deployment** | Multi-stage Docker (`Dockerfile`), Render Blueprint (`render.yaml`), Vercel SPA (`vercel.json`) |
| **QA & Linting** | JUnit 5, Spring MockMvc, Vitest 5, React Testing Library, `jsdom`, `oxlint` |

---

## 📁 Project Structure

```text
smartcafe/
├── render.yaml                            # Render Blueprint (PostgreSQL + Docker API)
├── docs/                                  # DEPI documentation, deliverables & showcase assets
│   ├── Project-Documentation.pdf
│   ├── presentation.pptx
│   ├── presentation.pdf
│   ├── infographic.png
│   ├── technical-documentation.pdf
│   ├── user-manual.pdf
│   ├── barista-dashboard.png
│   ├── menu-storefront.png
│   ├── qr-codes.png
│   ├── design/README.md                   # UI/UX notes & Figma link
│   └── diagrams/                          # 12 architecture, UML, DFD & Gantt diagrams
├── smartcafe/                             # Spring Boot 4.2.0 Backend (Java 17)
│   ├── Dockerfile                         # Multi-stage JDK 17 build → non-root JRE 17 image
│   ├── .dockerignore
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/smartcafe/smartcafe/
│       │   │   ├── config/                # CorsConfig, SecurityConfig, JwtAuthFilter, AdminSeeder, GlobalExceptionHandler, ProdDataSeeder
│       │   │   ├── controller/            # 8 REST Controllers (incl. AuthController)
│       │   │   ├── model/                 # 9 JPA Entities & Role enum
│       │   │   ├── repository/            # Spring Data JPA Repositories
│       │   │   └── service/               # Interfaces & ServiceImpl business logic (incl. JwtService)
│       │   └── resources/
│       │       ├── application.properties.example
│       │       └── application-prod.properties
│       └── test/                          # 26 JUnit 5 unit & H2 MockMvc integration tests
└── smartcafe-frontend/                    # React 19 + Vite 8 + Tailwind v4 Frontend
    ├── .env.example
    ├── .vercelignore
    ├── vercel.json                        # SPA rewrite rules for Vercel deep links
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── assets/drinks/                 # Bundled menu photography
        ├── components/                    # Navbar, Hero, CategoryPills, MenuGrid, CartPanel,
        │                                  # CartBottomBar, OrderTracker, PaymentMock,
        │                                  # QrScannerModal, DashboardOrders, BookingForm/List
        ├── data/                          # drinkImages resolver & fallback preview data
        ├── hooks/                         # useTableMenu (QR init + 3s cart polling)
        ├── pages/                         # MenuPage, OrderPage, BookingPage, DashboardPage, QrCodesPage
        ├── services/                      # Axios API clients per domain
        ├── test/                          # Vitest + RTL component & QR roundtrip tests
        └── utils/                         # pricing.js (shared 12% service fee helpers)
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Java 17+** ([Eclipse Temurin JDK 17](https://adoptium.net/))
- **Apache Maven 3.9+** (or included `mvnw.cmd`)
- **Node.js 18+ & npm**
- **Microsoft SQL Server** running locally with a database named `smartcafe`

### 1. Configure & Run Backend (`http://localhost:8080`)
```powershell
cd smartcafe
Copy-Item src/main/resources/application.properties.example src/main/resources/application.properties
# Edit src/main/resources/application.properties with your SQL Server credentials
.\mvnw.cmd spring-boot:run
```

> [!IMPORTANT]
> `src/main/resources/application.properties` and `smartcafe-frontend/.env` are excluded via `.gitignore` so local database passwords and LAN IPs stay private.

### 2. Configure & Run Frontend (`http://localhost:5173`)
```powershell
cd ..\smartcafe-frontend
Copy-Item .env.example .env
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

### 3. Phone QR Testing on Local Wi-Fi
1. Update `smartcafe-frontend/.env` with your computer's Wi-Fi IPv4 address so generated QR codes open on your phone:
   ```env
   VITE_API_BASE_URL=http://<YOUR_LAN_IP>:8080
   VITE_PUBLIC_URL=http://<YOUR_LAN_IP>:5173
   ```
2. Print or scan directly from `http://localhost:5173/dashboard/qr`, or tap **Scan QR** in the top navigation bar (live camera on HTTPS/`localhost`, or **Upload QR Image** camera capture on HTTP LAN URLs).

### 4. Application Routes
| Route | View |
| :--- | :--- |
| `/` | Home storefront & menu preview |
| `/table/:qrToken` | Active table menu + shared session cart |
| `/order/:orderId` | Live order status tracker + checkout |
| `/booking` | Table availability finder & reservations |
| `/dashboard` | Barista order queue, active tables & bookings |
| `/dashboard/qr` | Printable & downloadable table QR codes |
| `/admin/login` | Admin sign-in (required for `/dashboard` and `/dashboard/qr`) |

### Admin Login
The barista dashboard and admin actions (adding categories, menu items and tables, changing order status, ending table sessions) need an admin JWT. Customer pages stay public.
1. Set the admin password (and, in production, the JWT secret) as environment variables before starting the backend:
   ```powershell
   $env:ADMIN_PASSWORD = "<choose-a-strong-password>"
   $env:APP_JWT_SECRET = "<random-string-of-32+-characters>"   # required with the prod profile
   .\mvnw.cmd spring-boot:run
   ```
   On first start `AdminSeeder` creates `admin@smartcafe.com` (override with `ADMIN_EMAIL`). If `ADMIN_PASSWORD` is empty, no admin is created. On Render, `APP_JWT_SECRET` is generated automatically and `ADMIN_PASSWORD` is set in the dashboard.
2. Open `/admin/login`, sign in, and you are sent to `/dashboard`. Tokens last 24 hours (`APP_JWT_EXPIRATION_MS`); use **Log out** on the dashboard to end the session.

### 5. Cloud Deployment (`prod` Profile + Render)
- **Live Production URLs (Render):**
  - Storefront & Dashboard (Render Static Site): https://smartcafe-web.onrender.com
  - REST API (Render Docker Web Service): https://smartcafe-api.onrender.com
- **Backend (`smartcafe/Dockerfile` & `render.yaml`)**:
  - Uses Spring Boot `prod` profile (`application-prod.properties`) with PostgreSQL JDBC (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, or `SPRING_DATASOURCE_URL`), respects `$PORT`, enables wildcard HTTPS CORS for Render/Vercel/Netlify/Railway via `APP_CORS_ALLOWED_ORIGINS`, requires `APP_JWT_SECRET` (32+ chars) and `ADMIN_PASSWORD`, and auto-seeds all 7 categories, 21 items, and 4 tables (`ProdDataSeeder`) on an empty PostgreSQL database.
  - Deploy 1-click on **Render** using the root `render.yaml` Blueprint (`smartcafe-db` PostgreSQL + `smartcafe-api` Docker web service).
- **Frontend (`smartcafe-frontend/` on Render Static Site / Vercel SPA)**:
  - Set `VITE_API_BASE_URL=https://smartcafe-api.onrender.com` during build/deployment (`QrCodesPage` falls back automatically to `window.location.origin`; `vercel.json` is also kept for optional Vercel SPA rewrites).

---

## 🧪 Testing & Verification

### Backend — `55 / 55` Passing (Maven Surefire + H2)
```powershell
cd smartcafe
.\mvnw.cmd test
```
| Suite | Scope | Passed |
| :--- | :--- | :---: |
| `TableSessionServiceImpTest` | Start, reuse active, token for old session, not-found, end session | 5 / 5 |
| `CartItemServiceImplTest` | Active/ended session guard, get cart, remove item | 4 / 4 |
| `OrderServiceImplTest` | Order creation with 12% fee, cart clear, guards | 3 / 3 |
| `OrderServiceCafeMethodsTest` | Order list, items lookup, valid/invalid status updates | 4 / 4 |
| `BookingServiceImplTest` | Booking creation, cancel, slot & party size availability | 5 / 5 |
| `SmartCafeFlowIntegrationTest` | Full E2E flow via H2 (`session → cart → order → clear`) | 1 / 1 |
| `OrderEndpointsIntegrationTest` | Orders & status update endpoints via MockMvc | 1 / 1 |
| `BookingAndPaymentIntegrationTest` | Tables, bookings (incl. phone masking & status cancel), mock payment & bad QR 4xx | 2 / 2 |
| `GuestAccessSecurityIntegrationTest` | Real security filters: guest token access, admin-only endpoints, no token leaks, cart/payment/cancel rules | 14 / 14 |
| `MenuManagementIntegrationTest` | Menu admin endpoints: access, validation, archiving, Arabic names, image upload | 12 / 12 |
| `ProdDataSeederTest` | `prod` profile automatic seeding (7 categories, 21 items, 4 tables), Arabic names & backfill | 3 / 3 |
| `SmartcafeApplicationTests` | Spring context load check (H2) | 1 / 1 |

### Frontend — `39 / 39` Passing (Vitest), Build & Lint Clean
```powershell
cd smartcafe-frontend
npm test       # 39 / 39 tests pass (Vitest + React Testing Library + jsQR + Admin JWT + Booking)
npm run build  # Vite production bundle passes
npm run lint   # oxlint passes with 0 errors
```

---

## 🛠️ Troubleshooting

- **Maven / IntelliJ shows `JVM target 5` or missing Lombok symbols?** Ensure Project SDK & Language Level are set to **Java 17** and annotation processing is enabled for Lombok (`pom.xml` configures `maven-compiler-plugin` automatically).
- **SQL Server SSL connection error?** Keep `;encrypt=true;trustServerCertificate=true` in `spring.datasource.url` inside `application.properties`.
- **Phone camera doesn't stream inside the browser over Wi-Fi?** Browsers disable live `getUserMedia` video on plain `http://192.168.x.x` URLs. Either use an HTTPS tunnel (`localhost` / HTTPS proxy) for live streaming or tap **Upload QR Image** inside the Scan QR modal to capture directly with your phone camera.
- **CORS blocked from a custom LAN subnet?** Update `app.cors.allowed-origins` in `application.properties` (defaults to `http://localhost:*,http://192.168.*:*,http://10.*:*`).

---

## 📸 Image & Third-Party Attributions

- Studio coffee & blended drink renders (`iced-spanish-latte.jpg`, `caramel-macchiato.jpg`, `caramel-frappuccino.jpg`, `mocha-frappuccino.jpg`, `v60-ethiopian-guji.jpg`, `karkadeh-berry-cooler.jpg`): AI-generated editorial studio assets.
- Real cafe & bakery photography sourced from [Wikimedia Commons](https://commons.wikimedia.org/):
  - `double-espresso.jpg` (*Crema espresso Akha Ama*)
  - `cappuccino.jpg` (*Cafè tallat amb latte art*)
  - `cold-brew.jpg` (*Maple Cream Cold Brew*)
  - `iced-matcha-latte.jpg`, `fresh-mango-cooler.jpg`, `iced-americano.jpg`, `default-drink.jpg`
  - `chai-tea-latte.jpg`, `strawberry-refresher.jpg`, `butter-croissant.jpg`, `chocolate-muffin.jpg`

---

## 👥 Team (DEPI CAI5_SWD2_S6)

| Member | Role |
|---|---|
| Mohamed Diaa ElDin Samy | Backend and deployment |
| Youssef Khaled Mohamed | Frontend |
| Ahmed Nasr Mohamed | Frontend |
| Ahmed Abdallah Ali | Frontend, documentation and presentation |

Supervisor: Eng. Ezz Aldin Mohamed

---

