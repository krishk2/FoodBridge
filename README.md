# FoodBridge

FoodBridge connects local restaurants, bakeries, grocers and caterers with shelters, NGOs and community kitchens. It gives edible surplus a clear path to pickup before it spoils.

## Features

- Browse public food listings by search term, category, city, dietary tag, expiring-soon window, and sort order, with server-side pagination.
- Donors create, edit, and cancel available listings with dietary tags, allergens, and pickup notes. Recipients claim food and receive a private 6-character pickup code (and can release claims); donors enter the code to confirm handoff and complete a rescue.
- Public community impact totals plus a role-scoped dashboard (`?mine=true`) with personal rescue stats and status tabs.
- Responsive editorial interface with mobile navigation, confirmation modals, loading skeletons, empty states, and toast feedback.

## Stack

MongoDB 7, Mongoose, Express 4, Node.js ESM, Zod, JWT and bcryptjs; React 18, Vite, React Router, Tailwind CSS 4 and Lucide.

## Architecture

```mermaid
flowchart LR
  Browser[React client] -->|JSON /api| Express[Express routes and middleware]
  Express --> Controllers[Controllers and validation]
  Controllers --> Models[Mongoose models]
  Models --> Mongo[(MongoDB)]
```

```mermaid
stateDiagram-v2
  [*] --> available
  available --> claimed: recipient claims
  available --> cancelled: donor cancels
  claimed --> available: recipient releases claim
  claimed --> completed: donor confirms pickup code
  claimed --> cancelled: donor cancels
```

## API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create account |
| POST | `/api/auth/login` | Public | Sign in |
| GET | `/api/auth/me` | Signed in | Current account |
| GET | `/api/listings` | Public | Filter and paginate listings |
| GET | `/api/listings/:id` | Public | Listing details; pickup code is private |
| POST | `/api/listings` | Donor | Create listing |
| PATCH / DELETE | `/api/listings/:id` | Owner donor | Edit or cancel available listing |
| POST | `/api/listings/:id/claim` | Recipient | Atomically claim available unexpired food |
| POST | `/api/listings/:id/cancel-claim` | Claiming recipient | Release claim |
| POST | `/api/listings/:id/complete` | Owner donor | Confirm pickup code and handoff |
| POST | `/api/listings/:id/cancel` | Owner donor | Cancel listing |
| GET | `/api/stats` | Public | Community impact aggregation |
| GET | `/api/stats/me` | Signed in | Personal impact totals |

Listing filters include `search`, `category`, `dietary`, `city`, `status` (including `all` with `mine=true`), `mine=true`, `expiringSoon=true`, `includeExpired=true`, `sort`, `page` and `limit`.

## Setup and run

Dependencies are already part of this workspace. Use Node.js 20 or later.

1. Copy `server/.env.example` to `server/.env`, then set a strong `JWT_SECRET` and `MONGODB_URI`.
2. Start MongoDB using MongoDB Atlas, a local MongoDB service, or `docker compose up -d` (the provided compose file exposes MongoDB on port 27017).
3. Run `npm run dev` from the repository root. The Vite client is at `http://localhost:5173`; the API is at port 5000.
4. To seed a connected database, run `npm run seed`.

For a zero-setup demo, run `USE_IN_MEMORY_DB=true npm run dev:server` in PowerShell (then run `npm run dev:client` separately). The server starts `mongodb-memory-server` and seeds it when empty. Demo accounts: `donor@foodbridge.demo` and `recipient@foodbridge.demo`; both use `FoodBridge123!`.

Run `npm test` and `npm run build` for the API and client checks/build.

## Screenshots

Add project screenshots under [`docs/screenshots/`](docs/screenshots/). No screenshots are included yet.

## Known limitations

- JWTs are stored in browser localStorage; production deployment should consider httpOnly secure cookies and a CSRF strategy.
- City matching is text-based; there is no geospatial distance search.
- CO2e prevention uses an estimated `1.25 kg per meal` multiplier, not measured emissions.
- There are no real-time notifications, payment flows, or pickup scheduling integrations.
- Seed data and demo credentials are for local development only.

## Code0 development activity log (fill in with real work)

Document 3–5 actual development activities here. Record what you did and learned; do not claim tools or AI usage that did not happen.

1. **Activity:** Fixed Vite `ECONNREFUSED` proxy errors by catching and fixing the native Node.js 22 ESM startup crash in `server/src/utils/push.js` (`import webpush from 'web-push'` → `import * as webpush from 'web-push'`, commit `211ff16`) — **What I learned:** Vitest/Vite can shim default imports for CommonJS packages and pass tests even when native Node.js ESM fails at runtime, so a direct Node boot check catches CJS/ESM interop bugs before running dev servers.
2. **Activity:** [Describe a real change] — **What I learned:** [Add reflection]
3. **Activity:** [Describe a real change] — **What I learned:** [Add reflection]
4. **Activity (optional):** [Describe a real change] — **What I learned:** [Add reflection]
5. **Activity (optional):** [Describe a real change] — **What I learned:** [Add reflection]

