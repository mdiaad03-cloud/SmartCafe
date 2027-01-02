# Smart Cafe on Cloudflare

Public entry point https://smartcafe-web.smartcafe-frontend.workers.dev/
and demo menu https://smartcafe-web.smartcafe-frontend.workers.dev/c/demo

The Worker serves the bundled SPA and forwards /api/* to the existing HTTPS Render API.
There is one database. The Worker needs one secret, EDGE_SECRET (random, 32+ bytes): `npx.cmd wrangler@4 secret put EDGE_SECRET`.
The API holds only its SHA-256, in app.edge.secret-sha256 (application-prod.properties, or env APP_EDGE_SECRET_SHA256).
Change both together, otherwise all guests share one rate limit. Never write the key itself anywhere.
Open the dashboard on this hostname when generating new QR codes. Existing printed
onrender.com links still point at Render. Browser storage and sessions are per origin.

## Publish from smartcafe-frontend

Use Node 24, npm and Wrangler 4 authenticated to the owning account.
Keep VITE_API_BASE_URL empty and check that no .env file overrides it.
In PowerShell run

```powershell
npm.cmd ci
npm.cmd test
if ($LASTEXITCODE) { throw 'Tests failed' }
$env:VITE_API_BASE_URL = ''
npm.cmd run build
if ($LASTEXITCODE) { throw 'Build failed' }
if (Get-ChildItem dist -Recurse -File | Select-String 'onrender\.com' -List) { throw 'Unexpected direct Render URL' }
npx.cmd wrangler@4 deploy --dry-run
if ($LASTEXITCODE) { throw 'Invalid deployment' }
npx.cmd wrangler@4 deploy
```

This deployment is independent of Render's automatic branch deploys. Deploy both
frontends after a compatible API change. In the live demo verify categories,
items, a deep-link reload and rejection of unauthenticated staff requests.
Do not retry non-idempotent writes automatically after a timeout. If Render is down,
the static site remains available but orders cannot be processed.
For rollback select the prior working version in Cloudflare Workers deployments.

