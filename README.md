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
[![JUnit 5](https://img.shields.io/badge/Maven%20Tests-146%2F146%20Passing-25A162?style=for-the-badge&logo=junit5&logoColor=white)](https://junit.org/junit5/)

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

Smart Cafe separates customer table ordering from barista floor operations while syncing both against one transactional Spring Boot REST backend. One deployment serves many cafes: every row belongs to one cafe and every query is limited to it.

```mermaid
flowchart TB
    subgraph Clients["Frontend Surfaces — React 19 + Vite 8 + Tailwind CSS v4"]
        Guest["📱 Guest Mobile / Tablet<br/>QR Camera Scanner · Category Menu · Shared Cart · Payment"]
        Barista["🖥️ Barista / Cashier Screen<br/>Live Order Queue · Kitchen Status · Active Tables · QR Print Sheet"]
    end

    subgraph API["Backend API — Spring Boot 4.2.0 (Java 17)"]
        Controllers["13 REST Controllers<br/>Auth & Signup · Cafe · Staff · Category · MenuItem · Table · TableSession · CartItem<br/>Order · ServiceRequest · Booking · Report · Platform"]
        Filter["Request filter<br/>Who is signed in · Which cafe"]
        Services["Service Layer<br/>Cafe service rate · Menu options · Row locks · Rate limits · Exception Advice"]
    end

    subgraph Storage["Persistence Layer"]
        PG[("🐘 PostgreSQL<br/>Production")]
        MSSQL[("🗄️ Microsoft SQL Server<br/>Local development")]
        H2[("🧪 H2 & embedded PostgreSQL 18<br/>Integration Tests")]
    end

    Guest -->|Axios REST + 3s Cart & Order Polling| Filter
    Barista -->|Axios REST + 5s Dashboard Polling| Filter
    Filter --> Controllers
    Controllers --> Services
    Services --> PG
    Services --> MSSQL
    Services -.->|Profile / Test Override| H2
```

### Many cafes in one database
- `JwtAuthFilter` finds the cafe of each request in this order: a valid staff token, the table QR token in the path, `X-Session-Token`, then `X-Cafe: <slug>`. A request with none of these sees no data and can not write.
- Every cafe-owned entity extends `CafeOwned` with Hibernate's `@TenantId` on `cafe_id`, so reads, updates, deletes and bulk statements are limited to the cafe without extra code in the queries.
- `StartupMigration` moves data from before the SaaS version into cafe 1 (`demo`). It runs before the web server opens and is safe to repeat.
- Money is calculated with `BigDecimal` to the piaster. Order numbers restart every business day (05:00 to 05:00 in Cairo).

### Roles
| Action | ADMIN (owner) | CASHIER | BARISTA |
| :--- | :---: | :---: | :---: |
| Today's orders, service requests, tables | ✅ | ✅ | ✅ |
| Move an order to PREPARING / READY / DELIVERED, finish a service request | ✅ | ✅ | ✅ |
| Cancel an order, confirm payment, end a session, bookings, orders of a past day | ✅ | ✅ | ❌ |
| Menu, settings, staff, tables, QR codes, reports | ✅ | ❌ | ❌ |

`SUPER_ADMIN` is the platform owner: an ADMIN in cafe 1 who also manages all cafes under `/api/admin`. The role is read from the database on every request, so a change or deactivation works at once.

### Plans
New cafes get a 14-day PRO trial. BASIC (299 EGP a month) has up to 15 tables; PRO (599 EGP) adds reports, CSV export and staff accounts. Three days after `paidUntil`, or when a cafe is suspended, guests can still read the menu but not order (`423`), and staff can finish open orders.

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
    API-->>App: Table + cafeSlug (404 JSON if invalid token)
    App->>API: POST /api/session/start/{qrToken}
    API-->>App: Session + sessionToken + cafe (token sent back as X-Session-Token)

    loop Multiple guests on same table (3s sync)
        Guest->>App: Enter name once & tap "+" on menu items
        App->>API: POST /api/cart/items {menuItemId, quantity, note, addedBy, choiceIds}
        App->>API: GET /api/cart
    end

    Note over App,API: The server calculates subtotal, service (the cafe's own rate) and total

    Guest->>App: Click "Send order to the bar →"
    App->>API: POST /api/orders
    API-->>App: Order with its daily number (PENDING, UNPAID)
    Guest->>App: Choose Cash / Card / Wallet / InstaPay
    App->>API: POST /api/orders/{orderId}/pay?method=CASH|CARD|WALLET|INSTAPAY (REQUESTED)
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
| 🧮 **Service Charge per Cafe** | Each cafe sets its own service rate (0 to 30%). The backend calculates subtotal, service and total with `BigDecimal`, and orders and bills show those numbers. |
| 🏷️ **Multi-Category Menu & Search** | Top category pills (`All`, `Drinks`, `Espresso & Coffee`, `Iced Coffee`, `Frappuccino`, `Matcha & Tea`, `Refreshers`, `Bakery`) paired with instant text filtering. |
| 💳 **Multi-Method Checkout** | Guests request payment by **Cash**, **Card**, **Wallet** or **InstaPay** on `/order/:orderId` (`paymentStatus` becomes `REQUESTED`, storing `paymentMethod`); staff confirm it to mark the order `PAID`. |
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
    CAFE ||--o{ APP_USERS : employs
    CAFE ||--o{ SUBSCRIPTION_PAYMENT : pays
    CAFE ||--o{ CAFE_TABLE : owns
    CAFE ||--o{ CATEGORY : owns
    TABLE_SESSION ||--o{ SERVICE_REQUEST : calls
    CATEGORY ||--o{ MENU_ITEM : contains
    CAFE_TABLE ||--o{ TABLE_SESSION : hosts
    CAFE_TABLE ||--o{ BOOKING : reserves
    TABLE_SESSION ||--o{ CART_ITEM : holds
    TABLE_SESSION ||--o{ ORDERS : places
    MENU_ITEM ||--o{ CART_ITEM : referenced_in
    MENU_ITEM ||--o{ ORDER_ITEM : ordered_in
    ORDERS ||--o{ ORDER_ITEM : includes

    CAFE {
        int id PK
        string slug UK
        string name
        double service_rate
        string plan_name
        boolean trial
        string status
        date paid_until
    }
    APP_USERS {
        int id PK
        int cafe_id
        string email UK
        string access_role
        boolean active
        int token_version
    }
    SUBSCRIPTION_PAYMENT {
        int id PK
        int cafe_id
        int months
        double amount
        string method
        date paid_until
    }
    SERVICE_REQUEST {
        int id PK
        int cafe_id
        string type
        string status
        int session_id FK
    }
    CATEGORY {
        int id PK
        int cafe_id
        string name
    }
    MENU_ITEM {
        int id PK
        int cafe_id
        string name
        double price
        string options_json
        string image
        boolean available
        int category_id FK
    }
    CAFE_TABLE {
        int id PK
        int cafe_id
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
        int cafe_id
        int order_number
        date business_date
        double subtotal
        double service_amount
        double total
        string status
        datetime created_at
        string payment_status
        string payment_method
        int session_id FK
    }
    ORDER_ITEM {
        int id PK
        string item_name
        string added_by
        string options_json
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

Errors are JSON: `{ "error": "message" }` with 400, 401, 403, 404, 409, 423 (the cafe takes no orders) or 429 (too many requests).
Access in the tables: **guest** = needs the table's `X-Session-Token`, **staff** = any role, **desk** = ADMIN and CASHIER, **PRO** = ADMIN on the PRO plan.

### Sign-up, Sign-in & Cafe
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/signup` | public | New cafe with owner, 4 tables and a 14-day trial; returns a token |
| `POST` | `/api/auth/login` | public | `{ "email", "password" }` → token, role and cafe status |
| `GET` | `/api/auth/me` | staff | The signed-in user and the cafe status |
| `POST` | `/api/auth/change-password` | staff | `{ "currentPassword", "newPassword" }` → new token, all older tokens stop |
| `GET` | `/api/cafe` | public | Name, logo, colour, service rate, phone, InstaPay handle, `active` |
| `GET` `PUT` | `/api/cafe/settings` | ADMIN | The same plus plan and subscription |
| `GET` `POST` | `/api/staff`, `PUT /api/staff/{id}` | PRO | Staff accounts |

### Menu & Categories
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/category/getAllCategories` | public | Categories of the cafe |
| `POST` `PUT` `DELETE` | `/api/category/addCategory`, `/updateCategory/{id}`, `/deleteCategory/{id}` | ADMIN | `{ "name", "nameAr" }`; only an empty category can be deleted |
| `GET` | `/api/item/getAllCategories`, `/api/item/category/{categoryid}` | public | Menu items with their category and `options` |
| `POST` `PUT` | `/api/item/addnewItem`, `/api/item/updateItem/{id}` | ADMIN | `{ "name", "nameAr", "price", "image", "available", "category": { "id" }, "options": [...] }` |
| `PUT` | `/api/item/updateAvailability/{id}?available=` | ADMIN | Mark available or sold out |
| `DELETE` | `/api/item/deleteItem/{id}` | ADMIN | Archive an item, kept in past orders |
| `POST` | `/api/item/uploadImage` | ADMIN | JPEG, PNG or WebP up to 500 KB (multipart `file`, returns `url`). At most 300 photos per cafe; uploads that nothing uses are removed after 24 hours |
| `GET` | `/api/item/image/{id}` | public | Serve an uploaded photo |

### Tables & Live Sessions
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tables` | public | Tables of the cafe and their status |
| `GET` | `/api/tables/{qrToken}` | public | The scanned table with `cafeSlug`, also when the cafe takes no orders |
| `GET` | `/api/tables/qr-codes` | ADMIN | Tables with their `qrToken` for printing |
| `POST` `PUT` `DELETE` | `/api/tables/addTable`, `/api/tables/{id}` | ADMIN | `{ "number", "seats" }`; delete archives the table |
| `POST` | `/api/tables/{id}/rotate-qr` | ADMIN | New QR token, the old printed code stops working |
| `POST` | `/api/session/start/{qrToken}` | public | Start or join the table's session, returns `sessionToken` |
| `GET` | `/api/session/bill` | guest | The whole bill, split exactly by person |
| `PUT` | `/api/session/end/{tableId}?force=` | desk | End the session; refuses unpaid orders without `force=true` |

### Shared Cart, Orders, Payments & Service Requests
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/cart` | guest | The table's shared cart |
| `POST` | `/api/cart/items` | guest | `{ "menuItemId", "quantity", "note", "addedBy", "choiceIds" }` |
| `PUT` `DELETE` | `/api/cart/items/{id}` | guest | Change the quantity (`?quantity=`) or remove |
| `POST` | `/api/orders` | guest | The whole cart becomes one order |
| `GET` | `/api/orders/{id}` | guest or staff | One order with its items |
| `POST` | `/api/orders/{id}/pay?method=` | guest | `CASH`, `CARD`, `WALLET` or `INSTAPAY`, sets `REQUESTED` |
| `GET` | `/api/orders` | staff | Today and older open orders; `?date=` for one past day (desk) |
| `PUT` | `/api/orders/{id}/status?status=&reason=` | staff | `CANCELLED` is for the desk only |
| `PUT` | `/api/orders/{id}/confirm-payment?method=` | desk | Marks the order `PAID` |
| `POST` | `/api/service-requests` | guest | `{ "type": "WAITER" }` or `BILL` |
| `GET` | `/api/service-requests`, `PUT /api/service-requests/{id}/done` | staff | Open requests |

### Table Bookings
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/bookings/available-tables` | public | Free tables (`?date=&startTime=&endTime=&partySize=`) |
| `POST` | `/api/bookings` | public | Book a table up to 60 days ahead; returns a `cancelToken` |
| `GET` | `/api/bookings` | desk | All bookings with phone numbers |
| `PUT` | `/api/bookings/{id}/cancel`, `/api/bookings/{id}/status?status=CANCELLED` | desk or `cancelToken` | Cancel a booking |

### Reports & Platform
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/summary?from=&to=` | PRO | Revenue, payment methods, days, hours, top items, cancellations (92 days at most) |
| `GET` | `/api/reports/orders.csv?from=&to=` | PRO | The orders for a spreadsheet |
| `GET` | `/api/admin/overview`, `/api/admin/cafes?query=` | SUPER_ADMIN | Platform numbers and all cafes |
| `PUT` | `/api/admin/cafes/{id}` | SUPER_ADMIN | `{ "status", "plan" }` |
| `GET` `POST` | `/api/admin/cafes/{id}/payments` | SUPER_ADMIN | Subscription payments; a payment extends the cafe |

---

## ⚙️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router DOM v7, Tailwind CSS v4 (`@tailwindcss/vite`), Axios |
| **QR Tooling** | `jsqr` (client-side frame & image decoding), `qrcode` & `qrcode.react` (real QR generation) |
| **Backend** | Java 17 (Eclipse Temurin), Spring Boot 4.2.0 (`webmvc`, `data-jpa`, `security`, `validation`), JJWT, Lombok |
| **Database** | Microsoft SQL Server (`mssql-jdbc`) locally, PostgreSQL (`postgresql`) in `prod` profile, H2 and embedded PostgreSQL 18 for tests |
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
│       │   │   ├── config/                # Security, CORS, JwtAuthFilter, rate limits, error handling, StartupMigration, seeders
│       │   │   ├── controller/            # 13 REST Controllers
│       │   │   ├── dto/                   # Request and response records
│       │   │   ├── model/                 # 13 JPA Entities, menu options
│       │   │   ├── repository/            # Spring Data JPA Repositories, PlatformStatsRepository (SQL over all cafes)
│       │   │   ├── service/               # Interfaces & ServiceImpl business logic
│       │   │   └── tenant/                # TenantContext, CafeOwned, resolver and lookup
│       │   └── resources/
│       │       ├── application.properties.example
│       │       └── application-prod.properties
│       └── test/                          # JUnit 5 unit, H2 and PostgreSQL integration tests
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
The dashboard needs a staff token. Customer pages stay public. The user below is the platform owner (`SUPER_ADMIN`) and the owner of cafe 1; other cafes sign up at `/signup`.
1. Set the admin password (and, in production, the JWT secret) as environment variables before starting the backend:
   ```powershell
   $env:ADMIN_PASSWORD = "<choose-a-strong-password>"
   $env:APP_JWT_SECRET = "<random-string-of-32+-characters>"   # the app does not start without a secret of 32 bytes
   .\mvnw.cmd spring-boot:run
   ```
   On first start `AdminSeeder` creates `admin@smartcafe.com` (override with `ADMIN_EMAIL`). If `ADMIN_PASSWORD` is empty, no admin is created. On Render, `APP_JWT_SECRET` is generated automatically and `ADMIN_PASSWORD` is set in the dashboard.
2. Open `/admin/login`, sign in, and you are sent to `/dashboard`. Tokens last 24 hours (`APP_JWT_EXPIRATION_MS`); use **Log out** on the dashboard to end the session.

### 5. Cloud Deployment (`prod` Profile + Render)
- **Live Production URLs (Render):**
  - Storefront & Dashboard (Render Static Site): https://smartcafe-web.onrender.com
  - REST API (Render Docker Web Service): https://smartcafe-api.onrender.com
- **Backend (`smartcafe/Dockerfile` & `render.yaml`)**:
  - Uses Spring Boot `prod` profile (`application-prod.properties`) with PostgreSQL JDBC (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, or `SPRING_DATASOURCE_URL`), respects `$PORT`, allows only `https://smartcafe-web.onrender.com` unless `APP_CORS_ALLOWED_ORIGINS` says otherwise, requires `APP_JWT_SECRET` (32+ chars) and `ADMIN_PASSWORD`, and auto-seeds all 7 categories, 21 items, and 4 tables (`ProdDataSeeder`) on an empty PostgreSQL database.
  - Environment variables:

    | Variable | Default | Purpose |
    | :--- | :--- | :--- |
    | `APP_JWT_SECRET` | none, required | Signs staff tokens and booking cancel links; at least 32 bytes |
    | `APP_JWT_EXPIRATION_MS` | `86400000` | Life of a staff token |
    | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@smartcafe.com`, empty | The platform owner, created on first start |
    | `APP_CORS_ALLOWED_ORIGINS` | `https://smartcafe-web.onrender.com` | Sites that may call the API |
    | `APP_TRUST_CLOUDFLARE_IP` | `true` | Read the client address from `CF-Connecting-IP`. Only for hosts behind Cloudflare, like Render |
    | `DB_POOL_SIZE` | `6` | Database connections |
    | `APP_IMAGES_MAX_PER_CAFE` | `300` | Uploaded photos one cafe may keep |

  - Deploy 1-click on **Render** using the root `render.yaml` Blueprint (`smartcafe-db` PostgreSQL + `smartcafe-api` Docker web service).
- **Frontend (`smartcafe-frontend/` on Render Static Site / Vercel SPA)**:
  - Set `VITE_API_BASE_URL=https://smartcafe-api.onrender.com` during build/deployment (`QrCodesPage` falls back automatically to `window.location.origin`; `vercel.json` is also kept for optional Vercel SPA rewrites).

---

## 🧪 Testing & Verification

### Backend — `146 / 146` Passing (Maven Surefire, H2 + PostgreSQL 18)
```powershell
cd smartcafe
.\mvnw.cmd test
```
The first run downloads a PostgreSQL 18 test binary through Maven.

| Suite | Scope | Passed |
| :--- | :--- | :---: |
| `PostgresUpgradeTest` | The real upgrade: old PostgreSQL schema and rows → `prod` profile, old data in cafe 1, new sign-up, whole guest flow, parallel requests | 11 / 11 |
| `TenantIsolationTest` | Two full cafes: every id, token and slug of one against the other, pooled threads | 8 / 8 |
| `RoleMatrixTest` | Every endpoint × anonymous, guest, BARISTA, CASHIER, ADMIN, ADMIN on BASIC, SUPER_ADMIN | 4 / 4 |
| `AuthSecurityTest` | Sign-up, token versions, forged and expired tokens, rate limits, CORS | 16 / 16 |
| `SubscriptionTest` | Grace days, suspension, payments, plan limits, platform numbers | 6 / 6 |
| `CafeOperationsTest` | Options, bill, daily numbers, service requests, tables, staff, settings | 15 / 15 |
| `ReportTest` | Hand-computed report numbers, CSV and formula injection | 4 / 4 |
| `ImageStorageTest` | Photo limit per cafe, clean-up of forgotten uploads | 4 / 4 |
| `GuestAccessSecurityIntegrationTest` | Guest tokens, no secrets in answers, cart, payment and cancel rules | 17 / 17 |
| `MenuManagementIntegrationTest` | Menu admin: access, validation, archiving, Arabic names, image upload | 12 / 12 |
| `BookingAndPaymentIntegrationTest` | Bookings, overlaps, cancel tokens, payment | 6 / 6 |
| `ProdDataSeederTest` | Demo menu seeding in cafe 1, Arabic names | 4 / 4 |
| `SmartCafeFlowIntegrationTest`, `OrderEndpointsIntegrationTest`, `SmartcafeApplicationTests` | Full flow, order endpoints, context | 3 / 3 |
| Unit tests in `service/`, `config/`, `StartupRulesTest` | Services, exact bill splitting, rate limiter, error handler, JWT secret rule | 36 / 36 |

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

