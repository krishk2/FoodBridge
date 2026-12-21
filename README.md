# FoodBridge — College Mess Surplus Rescue

**Live Demo:** https://foodbridge-1-sigma.vercel.app  
**GitHub Repository:** https://github.com/krishk2/FoodBridge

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

## Code0 Development Activity Log

**Setup / Pre-context:** Configured Code0 with models plugged in from **OpenRouter** and **GitHub Copilot**, switching between free-tier/available models to manage quotas effectively across scaffolding, debugging, and documentation tasks without interrupting development.

1. **Scaffolding & Boilerplate Generation**
   - **How Code0 helped:** Used Code0 to scaffold the modular MERN project structure (`client/` + `server/` folders, Express route/controller/validator layout, Mongoose schemas, and React boilerplate) so I could focus time on domain logic and campus mess workflows.
   - **What I independently verified:** Reviewed folder boundaries, kept standard `client/` and `server/` naming (since both serve messes and NGOs), verified environment isolation (`server/.env` pinned to `MONGODB_DB_NAME=foodbridge`), and validated all endpoints with `npm test` (13/13 server + 5/5 client tests) and `npm run build`.
   - **Outcome:** Clean, maintainable full-stack architecture committed in clear incremental phases.

2. **Functions & Graph View for Feature Naming and Debugging**
   - **How Code0 helped:** Used Code0's Functions & Graph visualization to name, inspect, and trace feature call flows across routes, controllers, middleware, and models—making it much easier to pinpoint where a specific feature broke or where middleware/auth checks were missing.
   - **What I independently verified:** Traced request lifecycles directly (e.g., `listing` claim → pickup code privacy → `complete`, and `auth` cookie/refresh rotation) and confirmed fixes via Supertest integration tests and live browser requests.
   - **Outcome:** Faster root-cause debugging and clearer coupling between API endpoints, validators, and React views.

3. **Custom Health-Check Agent for Service Status**
   - **How Code0 helped:** Built a custom Code0 agent to ping local services (`/api/health` on port `5000`, Vite frontend on `5173`, and MongoDB connectivity) and report live up/down status instead of guessing which process was down.
   - **What I independently verified:** Cross-checked the agent's status against actual HTTP responses (`GET /api/health` returning `database: "connected"`, `uptimeSec`) and caught cold-start timing and startup crashes (such as the `web-push` native Node.js 22 ESM crash fixed in `211ff16`, where Vitest passed by shimming the CJS default export while Node exited).
   - **Outcome:** Immediate visibility into API/DB/client health and faster recovery from `ECONNREFUSED` proxy errors.

4. **Git Helper for Commit & Repository Issues**
   - **How Code0 helped:** Used Code0's Git Helper to troubleshoot commit/staging issues and organize FoodBridge's history into clean, readable, phase-based commits.
   - **What I independently verified:** Checked `git status`, `git check-ignore server/.env` (confirming credentials were never committed), and verified `origin/main` sync with no stray secrets or broken commits.
   - **Outcome:** Clean, reviewable GitHub commit history synced to `origin/main`.

5. **Interview Mode & Task Creation for Feature Prioritization**
   - **How Code0 helped:** Used Code0's interview workflow and task creation to clarify requirements upfront, break work into prioritized phases (security & auth hardening, media uploads & notifications, verification, CI/CD, tooling), and track objectives systematically during development.
   - **What I independently verified:** Checked each completed task against concrete acceptance criteria (e.g., cookie session persistence, single-use refresh rotation, unverified account `403` block, MIME-checked uploads, passing tests, and production build) before marking work complete.
   - **Outcome:** Clear roadmap execution without scope creep, keeping core campus mess rescue features shippable first while documenting future phases accurately.
