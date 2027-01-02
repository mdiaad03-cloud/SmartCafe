# Smart Cafe payment pilot

This branch is for an isolated test database and a dedicated HTTPS staging host only. No production merchant is configured. Do not route real orders here.

* Activate the Spring profile paymob-sandbox without prod. Build the staging UI with VITE_PAYMOB_SANDBOX=true. Set PAYMOB_SANDBOX_ORIGIN to the bare staging HTTPS origin.
* Store only sandbox credentials in the host secret manager. PAYMOB_PLATFORM_ prefixes SECRET, PUBLIC, INTEGRATION, HMAC, API_KEY, BASIC_PLAN and PRO_PLAN for SaaS billing. Each cafe needs distinct PAYMOB_CAFE_<numeric ID>_ values for SECRET, PUBLIC, INTEGRATION and HMAC for order collection. Never fall back to the platform for orders.
* Match the provider plans to the application amounts and renewal interval. Set the subscription callback to /api/paymob/renew. The checkout supplies its own notification URL. Obtain explicit recurring consent.
* From smartcafe run mvn test "-Dtest=SaleJourneyTest,PaymobPilotTest". The tests use H2 and a simulated provider. They cannot certify Paymob onboarding or settlement.

Before release verify merchant identity, separate settlement accounts, actual provider test checkout, callbacks, cancellation and renewal dates. Reconcile pending attempts manually during the pilot. Add recovery for abandoned checkout, paginated provider history, refunds and reconciliation before enabling real money.
