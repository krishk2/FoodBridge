# FoodBridge — College Mess Surplus Rescue

FoodBridge connects **Indian college hostel messes** (boys mess, girls mess, canteens, and dining halls) with nearby **NGOs, shelters, and volunteer chapters** to rescue untouched surplus food before it goes to waste — *Annadanam made simple on campus*.

## Problem & Solution

- **Problem:** Hostel messes routinely have untouched cooked food (*pappu, rasam, sambar, rice, chapatis, idlis, biryani*) left after meal hours, while nearby shelters lack a fast, coordinated way to discover, claim, and pick it up safely.
- **Solution:** A full-stack MERN platform combining role-based surplus listings, atomic claiming with private 6-character pickup-code verification, real-time Socket.io pickup chat, interactive Leaflet maps with driving directions, and an online fine-tuned ML model that forecasts leftovers per mess.

## Features

- **Surplus Mess Board:** Filter by search term, city, Veg / Non-Veg mark, meal slot (`breakfast`, `lunch`, `snacks`, `dinner`), category, urgent expiry, and sort order with server-side pagination.
- **Verified Handoff Workflow:** Donors create, edit, and cancel listings with meal photos (multipart upload to Cloudinary or local storage, preset dish photos, or URL), allergens, dietary tags, and map pins. Recipients claim food atomically and receive a private 6-character pickup code; donors confirm handoff with that code to complete the rescue.
- **Real-Time Pickup Chat:** JWT/cookie-authenticated **Socket.io** room per claimed listing for instant mess ↔ NGO coordination, with message persistence in MongoDB, live connection indicator, global toast alerts, and REST fallback.
- **Interactive Maps & Driving Directions:** **Leaflet + OpenStreetMap** pickup map on every listing with **OSRM** driving route polyline, distance, ETA, turn-by-turn steps, and Google Maps deep link. Includes a campus-wide **Map View (`/map`)** and click-to-pin gate selector when posting a listing.
- **Real ML Surplus Predictor & Per-Mess Online Fine-Tuning (`/predict`):** Closed-form L2 **Ridge Regression** trained on 1,000 hostel mess logs (`3,000` dish records, 15 Indian dishes, held-out `R² = 0.608`, `MAE = 2.42 kg`). Signed-in messes can download a CSV template, upload their own logs, and perform anchored MAP fine-tuning persisted per mess in MongoDB (`base` vs `finetuned` comparison, incremental append, adaptation strength, and reset).
- **Security & Production Auth:** `httpOnly; SameSite=Lax` short-lived access + rotating SHA-256-hashed refresh cookies, **Google OAuth 2.0**, email verification (`requireVerified` gate on post/claim), enumeration-safe forgot/reset password flow, Helmet CSP/COOP tuned for Google OAuth & OSM, CORS allowlist, and brute-force rate limiting.
- **Notifications & Polish:** **Nodemailer** SMTP emails (verification, reset password, claimed, released, completed; logs to console when SMTP is unset), optional **Web Push** browser alerts for urgent surplus, warm Indian campus design (`#fdf8f0` ivory, `#c4531a` saffron, `#e5a93c` turmeric, `#1d5e3b` tulsi), responsive `Navbar` with user dropdown, 4-column `Footer`, `ErrorBoundary`, `ScrollToTop`, favicon, and PWA manifest.

## Tech Stack

- **Database:** MongoDB Atlas / MongoDB 7 (`mongoose`), optional `mongodb-memory-server` demo mode & tests
- **Backend:** Node.js (ESM, `>=20`), Express 4, Socket.io, Zod, JWT + `bcryptjs`, `google-auth-library`, `cookie-parser`, `multer`, Cloudinary, Nodemailer, `web-push`, Helmet, CORS, `express-rate-limit`
- **Frontend:** React 18, Vite 6, React Router 7, Tailwind CSS 4, Lucide icons, Leaflet + OpenStreetMap + OSRM, Socket.io Client
- **Testing:** Vitest, Supertest, React Testing Library

## Application Architecture

```mermaid
flowchart LR
  Browser["React Client (Vite)"] -->|"HTTP /api (httpOnly cookies)"| Express["Express API + Middleware"]
  Browser -->|"WebSocket /socket.io"| Socket["Socket.io Server"]
  Express --> Controllers["Controllers + Zod Validation"]
  Express --> ML["Ridge Regression + Online Fine-Tuning"]
  Express --> Media["Multer -> Cloudinary / Local"]
  Express --> Notify["Nodemailer SMTP + Web Push"]
  Controllers --> Models["Mongoose Models"]
  Socket --> Models
  Models --> Mongo[("MongoDB")]
```

```mermaid
stateDiagram-v2
  [*] --> available
  available --> claimed: verified recipient claims
  available --> cancelled: donor cancels
  claimed --> available: recipient releases claim
  claimed --> completed: donor confirms 6-char pickup code
  claimed --> cancelled: donor cancels
```

## Project Structure

```text
FoodBridge/
├── client/                  # React + Vite frontend (serves BOTH messes and NGOs)
│   ├── public/images/       # Generated Indian hostel mess & hero photos
│   ├── public/              # favicon.svg, site.webmanifest, robots.txt, sw.js
│   └── src/                 # api/, components/, context/, tests/, utils/, App.jsx
├── server/                  # Node + Express + Socket.io backend
│   └── src/
│       ├── config/          # env.js (pins server/.env), db.js (dbName: foodbridge)
│       ├── controllers/     # auth, listing, stats
│       ├── middleware/      # auth (cookie/Bearer + requireVerified), validate, errors
│       ├── ml/              # mess_data.csv (1,000 logs) + model.js (Ridge + MAP FT)
│       ├── models/          # User, Listing, Message, MessModel, RefreshToken, AuthToken, PushSubscription
│       ├── routes/          # auth, listing, stats, ml, upload, push
│       ├── seeds/           # seed.js (Hyderabad hostel messes & NGOs)
│       ├── tests/           # api.test.js (13 integration tests)
│       ├── utils/           # jwt, mailer, push, pickupCode, AppError
│       └── validators/      # Zod request schemas
├── docker-compose.yml       # Optional local mongo:7 container
└── start.bat                # Windows launcher (demo / docker / local DB modes)
```

## API Overview

| Group | Endpoints |
|---|---|
| **Health** | `GET /api/health` (DB readiness, uptime, timestamp) |
| **Auth** | `GET /api/auth/config`, `POST /register`, `/login`, `/refresh`, `/logout`, `/google`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `GET /me` |
| **Listings** | `GET /api/listings` (filters: `search`, `city`, `foodType`, `mealSlot`, `category`, `dietary`, `expiringSoon`, `mine`, `status`, `sort`, `page`, `limit`), `GET /:id`, `POST /`, `PATCH /:id`, `DELETE /:id`, `POST /:id/claim`, `/cancel-claim`, `/complete`, `/cancel` |
| **Chat** | `GET /api/listings/:id/messages`, `POST /api/listings/:id/messages` (plus live Socket.io `chat:join` / `chat:send` / `chat:message` / `chat:notification`) |
| **Stats & ML** | `GET /api/stats`, `GET /api/stats/me`, `GET /api/ml/info`, `GET /api/ml/template`, `GET/POST /api/ml/predict`, `POST /api/ml/finetune`, `DELETE /api/ml/finetune` |
| **Media & Push** | `POST /api/uploads` (JPEG/PNG/WebP ≤ 5 MB), `GET /api/push/config`, `POST /api/push/subscribe`, `DELETE /api/push/unsubscribe` |

## Setup & Run

Requires **Node.js 20+**.

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Configure environment variables:
   - Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, `MONGODB_DB_NAME=foodbridge`, and a strong random `JWT_SECRET`.
   - Optional: set `GOOGLE_CLIENT_ID` (OAuth), `CLOUDINARY_*` (cloud uploads; defaults to local `server/uploads/`), `SMTP_*` (emails; logs to console if empty), and `VAPID_*` (Web Push).
3. Start the app:
   - **Windows one-click:** run `start.bat` and choose `[1] Demo` (in-memory DB, auto-seeded), `[2] Docker` (`mongo:7` + seed), or `[3] Local` (uses `server/.env`).
   - **Manual:** run `npm run seed` (once for a fresh DB), then `npm run dev` (client at `http://localhost:5173`, API at `http://localhost:5000`).

### Demo Accounts (Seeded / Demo Mode)
- **College Mess (Donor):** `donor@foodbridge.demo` / `FoodBridge123!`
- **NGO (Recipient):** `recipient@foodbridge.demo` / `FoodBridge123!`

### Tests & Production Build
```bash
npm test          # 13 server API tests + 5 client component/helper tests
npm run build     # Vite production bundle
```

## Screenshots

### Landing Page
![FoodBridge Landing Page](docs/screenshots/01-landing.png)

### Mess Board (Veg / Non-Veg, Meal Slots & Filters)
![FoodBridge Mess Board](docs/screenshots/02-mess-board.png)

### Campus Surplus Map (OpenStreetMap + Leaflet)
![FoodBridge Campus Map](docs/screenshots/03-campus-map.png)

### Listing Detail (Meal Photo, Pickup Window & Directions)
![FoodBridge Listing Detail](docs/screenshots/04-listing-detail.png)

### Real ML Surplus Predictor (Ridge Regression + Per-Mess Fine-Tuning)
![FoodBridge ML Predictor](docs/screenshots/05-ml-predictor.png)

### Sign In (Email/Password, Demo Autofill & Google OAuth)
![FoodBridge Login](docs/screenshots/06-login.png)

## Known Limitations

- In local development without `SMTP_*` configured, verification and password-reset links are logged to the API terminal instead of emailed.
- `GOOGLE_CLIENT_ID`, Cloudinary, and Web Push VAPID keys are optional and require external credentials to activate in production.
- Public OSRM routing (`router.project-osrm.org`) is rate-limited and intended for demos; production deployments should host or subscribe to a dedicated routing API.
- CO₂e prevention uses an estimated `1.25 kg per meal` multiplier rather than measured emissions.
- No admin verification/moderation dashboard yet (planned as next phase).
- Seed data and demo credentials are for local development only.

## Code0 development activity log (fill in with real work)

Document 3–5 actual development activities here. Record what you did and learned; do not claim tools or AI usage that did not happen.

1. **Activity:** Fixed Vite `ECONNREFUSED` proxy errors by catching and fixing the native Node.js 22 ESM startup crash in `server/src/utils/push.js` (`import webpush from 'web-push'` → `import * as webpush from 'web-push'`, commit `211ff16`) — **What I learned:** Vitest/Vite can shim default imports for CommonJS packages and pass tests even when native Node.js ESM fails at runtime, so a direct Node boot check catches CJS/ESM interop bugs before running dev servers.
2. **Activity:** [Describe a real change] — **What I learned:** [Add reflection]
3. **Activity:** [Describe a real change] — **What I learned:** [Add reflection]
4. **Activity (optional):** [Describe a real change] — **What I learned:** [Add reflection]
5. **Activity (optional):** [Describe a real change] — **What I learned:** [Add reflection]
