# Foodcode POS Web

Tenant POS and store workspace for the API in `../api`. The separate super-admin
application in `../admin` is outside this workspace.

## Run locally

```powershell
cd web
npm install
npm run dev
```

The web app runs at `http://localhost:5173`. By default, `/api/*` is proxied to
`http://localhost:3000/api/*`; set `API_URL` to the API origin when it is hosted
elsewhere. Keep the API URL server-side. The browser uses the same-origin Next.js
proxy, and the API needs a seeded or invited staff account.

## Workspace

- `/home` is the POS home: search and filter the menu, add products to an order,
  select a customer, and see open tickets below the product grid. The desktop
  cart stays beside the menu; on mobile it opens from the top bar.
- `/tickets` remains available as a drawer and route, but is not a sidebar item.
- `/tables` and `/kitchen` are shown when the business has the matching service
  capability.
- `/products`, `/categories`, `/inventory`, `/purchases`, `/suppliers`, and
  `/recipes` cover the tenant catalog and stock workflows.
- `/sales`, `/customers`, `/credit`, `/reports`, and `/dashboard` cover receipts,
  customer accounts, credit, and sales summaries.
- `/taxes`, `/stores`, `/audit`, `/settings`, `/shift`, and `/help` cover business
  setup, employee/printer settings, till management, and support.

`/` redirects to `/home`, and sign-in also opens `/home`. `/register` redirects
to `/home` for older bookmarks. The sidebar and mobile quick navigation adapt to
the signed-in role; the backend remains the authority for permissions.

## Data and security

The API is authoritative for prices, tax, role access, stock, and shift
reconciliation. The Next.js API proxy keeps the access token in an HttpOnly,
same-site cookie and forwards it to the API. The browser does not read or store
bearer tokens. The in-progress cart stays in memory and is cleared on sign-out
or business switch.

## Production checks

```powershell
npm run lint
npm run typecheck
npm run build
npm run start
```

Set `API_URL` in the deployment environment to the trusted API origin and serve
the app over HTTPS so the session cookie is marked secure. A production build
does not validate live API permissions or data; run an authenticated staging
smoke check against the deployed API before rollout.
