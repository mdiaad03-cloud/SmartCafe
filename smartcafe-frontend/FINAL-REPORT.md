# Member 3 — Frontend Orders, QR, Booking, Barista Dashboard, UI/UX & QA

Branch: `feature/frontend-dashboard-qa`

## 1. What was built

- **Order tracking** (`OrderPage`, `OrderTracker`): 3-step live tracker (Received → Preparing → Ready), refreshes every 4 s until the order is ready, itemised bill with the 12% service charge.
- **Mock payment** (`PaymentMock`): cash / card / wallet. Demo only, no real money. Works even if the backend has no pay endpoint.
- **Table booking** (`BookingPage`, `BookingForm`, `BookingList`, `bookingService`): validated form, duration picker, optional table, cancel button.
- **QR codes & scanner** (`QrCodesPage`, `QrScannerModal`): generate, print and download a QR per table; camera scanner with a paste-the-link fallback.
- **Barista dashboard** (`DashboardPage`, `DashboardOrders`, `DashboardTables`): orders sorted oldest-active-first, one-tap status change, filters, lazy item list, table occupancy and "End session".
- **App shell**: new routes in `App.jsx`, navbar links + Scan QR button, `Layout` hosts the scanner, 404 page.
- **Tests**: 31 Vitest + Testing Library tests in `src/test/SmartCafe.test.jsx`.

## 2. How to verify

```bash
cd smartcafe-frontend
npm install && npm test && npm run build
```

Result on the build machine: 31/31 tests passed, build succeeded, lint 0 errors / 4 warnings.

## 3. Not tested (be honest in the presentation)

- The Spring Boot backend was **not run** together with the frontend, so the flows below were checked only against mocked services: live order polling, status updates, end session.
- The **camera scanner** was not tried on a real phone. Only the paste-link fallback is covered by tests.
- Printing QR sheets was not checked in a real browser.

## 4. Known limitations

- The dashboard has **no login**: anyone who knows `/dashboard` can open it.
- Demo-mode bookings and payments live only in one browser's `localStorage`.

## 5. Dependencies on other members

See bug reports BUG-01 to BUG-03 below. Member 1 / Member 2 need to add the three missing endpoints.

## 6. Test cases and bug reports (send this section to Member 4)

### 6.1 Test cases

All run automatically by `npm test` in `src/test/SmartCafe.test.jsx`. Status: all Pass.

| ID | Area | Test case | Expected result | Status |
| --- | --- | --- | --- | --- |
| TC-01 | Pricing | 2 × 100 EGP cart | subtotal 200, service 24, total 224 | Pass |
| TC-02 | QR | Full table URL | token extracted | Pass |
| TC-03 | QR | Bare token / junk text / other URL / empty | token, then null for the rest | Pass |
| TC-04 | QR | Base URL with trailing slash | no double slash | Pass |
| TC-05 | Backend helper | 404, network error, 400 | 404 and network = unavailable, 400 = real error | Pass |
| TC-06 | Booking validation | Valid booking | no errors | Pass |
| TC-07 | Booking validation | 1-letter name, short phone, party of 0 | 3 errors | Pass |
| TC-08 | Booking validation | Past date; earlier time today | errors on date / time | Pass |
| TC-09 | Booking | 18:30 + 90 min; 23:00 + 120 min | 20:00; null (passes midnight) | Pass |
| TC-10 | Booking service | No `/api/bookings` | saved locally, listed, cancelled | Pass |
| TC-11 | Booking service | Server returns 400 | error is shown, not hidden | Pass |
| TC-12 | Booking service | Server works | server data used, table id sent | Pass |
| TC-13 | OrderTracker | Status PREPARING | step 1 done, step 2 current, step 3 upcoming | Pass |
| TC-14 | OrderTracker | Status READY | "pick it up" message | Pass |
| TC-15 | OrderTracker | Unknown status | first step shown | Pass |
| TC-16 | PaymentMock | Choose Card and pay | `payOrder(5,"CARD")` called, "Paid ✓" shown | Pass |
| TC-17 | PaymentMock | Pay endpoint missing (404) | demo payment still succeeds | Pass |
| TC-18 | PaymentMock | Server error (400) | "Payment failed" alert | Pass |
| TC-19 | PaymentMock | Reload after paying | still shows Paid | Pass |
| TC-20 | BookingForm | Empty submit | errors shown, nothing sent | Pass |
| TC-21 | BookingForm | Valid form | submitted with end time 19:30 | Pass |
| TC-22 | BookingList | Two bookings | sorted by date, cancel only on active one | Pass |
| TC-23 | BookingList | No bookings | "No bookings yet" | Pass |
| TC-24 | QrScannerModal | Closed | nothing rendered | Pass |
| TC-25 | QrScannerModal | No camera | warning + manual entry works | Pass |
| TC-26 | QrScannerModal | Invalid code; Esc key | rejected; modal closes | Pass |
| TC-27 | DashboardOrders | READY, PENDING, PREPARING mix | active oldest first, ready last | Pass |
| TC-28 | DashboardOrders | Click action buttons | PENDING→PREPARING, PREPARING→READY | Pass |
| TC-29 | DashboardOrders | Pending filter | only pending orders | Pass |
| TC-30 | DashboardTables | Occupied + free tables | sorted, open-order count, End session works | Pass |
| TC-31 | NotFoundPage | Open unknown page | heading + link to menu | Pass |

### 6.2 Bug reports

| ID | Severity | Found by | Description | Status |
| --- | --- | --- | --- | --- |
| BUG-01 | High | Code review | `GET /api/tables` does not exist. `TableController` only has `GET /{qrToken}` and `POST /addTable`. The QR codes page, the dashboard Tables tab and the booking table picker cannot list tables. | Open (backend) |
| BUG-02 | Medium | Code review | `Booking` model and `BookingRepository` exist but there is no `BookingController`, so bookings cannot be saved on the server. | Open (backend). Frontend uses demo mode meanwhile |
| BUG-03 | Medium | Code review | `POST /api/orders/{id}/pay` does not exist although `orderService.payOrder` calls it. | Open (backend). Frontend uses demo mode meanwhile |
| BUG-04 | Medium | Code review (not run) | Services throw `RuntimeException` for "table not found", "session not found", "cart is empty", which Spring turns into HTTP 500. `MenuPage` only shows "Table QR code not found" for a 404, so a wrong QR shows the generic load error. | Open (backend should return 404 / 400) |
| BUG-05 | Low | Code review | The cart panel links to `/dashboard/qr`, but that route did not exist, so the link led nowhere. | Fixed |
| BUG-06 | Low | Lint | 2 `exhaustive-deps` warnings in `useTableMenu.js` (not changed by this branch). | Open |
