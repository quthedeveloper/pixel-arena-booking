# Pixel Arena — Game Center Booking System

Book gaming stations (PS5, Xbox, PC, VR, racing rigs) by the hour, pay at the
desk or with Mobile Money, and manage the day's schedule from an admin
dashboard.

## Stack

- **Frontend** (Phase 3): React + TypeScript + Vite
- **Backend** (Phase 2): Node.js + Express + TypeScript
- **Database**: MongoDB (Mongoose)
- **Auth**: JWT in an httpOnly cookie, role-based access (`customer` / `admin`)
- **Ops**: normal (non-Docker) deployment — e.g. frontend on Vercel, backend on Render, database on MongoDB Atlas

## Build phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Design prototype (customer flow, login/register, admin, popups) | ✅ Approved |
| 2 | Backend API: auth, stations, bookings, admin, seed data | ✅ Done |
| 3 | React frontend built from the approved design | ✅ Done |
| 4 | Payments (Paystack), deployment, hardening | ⏳ Planned |

## Repository layout

```text
pixel-arena-booking/
├── backend/            # Express + TypeScript API (Phase 2)
│   └── src/
│       ├── config/     # env validation, MongoDB connection
│       ├── models/     # User, Station, Booking (Mongoose)
│       ├── middleware/ # auth, role checks, error handling
│       ├── routes/     # auth, stations, bookings
│       └── utils/      # pricing, overlap checks, HTTP helpers
└── frontend/           # React + TypeScript + Vite app (Phase 3)
    └── src/
        ├── api.ts      # API client (cookie credentials)
        ├── context/    # auth session + toast notifications
        ├── components/ # header, station cards, modals, back-to-top
        └── pages/      # home, booking, login/register, my bookings, admin
```

## Running the backend locally

You need Node.js 20+ and a MongoDB database (local install or MongoDB Atlas).

```bash
cd backend
npm install
cp .env.example .env   # then fill in the values (see below)
npm run seed           # creates the admin account + gaming stations
npm run dev            # API on http://localhost:5000
```

Checks:

```bash
npm run typecheck
npm test
npm run build
```

### Environment variables (`backend/.env`)

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default `5000`) |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random secret used to sign auth tokens |
| `CLIENT_URL` | Frontend origin(s) allowed by CORS, comma-separated (default `http://localhost:5173`) |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First admin account, created by `npm run seed` |

> Registration always creates a **customer** account. Admin accounts are never
> self-registered: the first admin is seeded from the env vars above, and later
> admins are created by an existing admin.

## Running the frontend locally

The backend must be running first (see above, API on `http://localhost:5000`).
Then, in a second terminal:

```bash
cd frontend
npm install
npm run dev            # app on http://localhost:5173
```

The API base URL comes from `VITE_API_URL` (see `frontend/.env.example`);
it defaults to `http://localhost:5000`, so no `.env` file is needed locally.
Checks: `npm run typecheck` and `npm run build`.

## API overview

All routes are under `/api`. Errors return `{ "error": { "message": "..." } }`.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Create a customer account |
| POST | `/api/auth/login` | Public | Log in (customer or admin) |
| POST | `/api/auth/logout` | Signed in | Log out |
| GET | `/api/auth/me` | Signed in | Current user |
| GET | `/api/stations` | Public (Admin for `?includeInactive=true`) | List active stations |
| GET | `/api/stations/:id/availability?date=YYYY-MM-DD` | Public | Booked ranges for a day |
| POST | `/api/stations` | Admin | Create a station |
| PATCH | `/api/stations/:id` | Admin | Update a station / toggle online |
| GET | `/api/bookings/addons` | Public | Add-on catalogue (server-priced) |
| POST | `/api/bookings` | Customer | Create a booking (overlap-checked) |
| GET | `/api/bookings/mine` | Customer | My bookings |
| PATCH | `/api/bookings/:id/cancel` | Owner/Admin | Cancel a booking |
| GET | `/api/bookings` | Admin | All bookings (filter by `date`, `status`) |
| PATCH | `/api/bookings/:id/status` | Admin | Check in / complete / no-show |

## Booking rules

- Stations are booked by the hour, 1–6 hours per booking, within opening
  hours (09:00–22:00).
- A station cannot be double-booked: overlapping `confirmed` / `in_session`
  bookings for the same station are rejected with `409`.
- Pricing is calculated on the server: `pricePerHour × hours`, plus add-ons,
  with 10% off the station cost for bookings of 3+ hours.
- Every booking gets a short code (e.g. `PA-7K2QX`) for check-in at the desk.

## Deployment (normal, no Docker)

Frontend on **Vercel**, backend on **Render**, database on **MongoDB Atlas**.
Deploy in this order — the backend needs the frontend URL and vice versa, so
`CLIENT_URL` gets its final value last.

### 1. MongoDB Atlas — allow Render to connect

Atlas → **Network Access** → **Add IP Address** → **Allow Access from
Anywhere** (`0.0.0.0/0`). Render's free plan has no static outbound IP, so
allowlisting one address won't work. The `pixel-arena` database is already
seeded (admin + stations), so **do not re-seed** for deployment.

### 2. Backend on Render

Easiest: Render dashboard → **New → Blueprint** → connect this repo. It reads
[`render.yaml`](render.yaml) and creates the `pixel-arena-backend` web service
(free plan, root directory `backend`, health check `/health`). It asks for the
two `sync: false` values:

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Atlas connection string for the `pixel_arena_app` user, ending in `/pixel-arena` |
| `CLIENT_URL` | Placeholder for now: `http://localhost:5173` (fixed in step 4) |

`NODE_ENV=production` is set by the blueprint and `JWT_SECRET` is generated by
Render. `ADMIN_*` vars are seed-only and not needed here. `PORT` is provided
by Render — don't set it.

Manual alternative: **New → Web Service**, root directory `backend`, build
command `npm install --include=dev && npm run build` (the flag matters:
`NODE_ENV=production` would skip the TypeScript devDependency), start command
`npm start`, then add the same env vars by hand.

When the deploy finishes, open `https://<your-service>.onrender.com/health` —
expect `{"status":"ok",...}`. Note the backend URL for step 3.

### 3. Frontend on Vercel

Vercel dashboard → **Add New → Project** → import this repo, then:

- **Root Directory**: `frontend`
- Framework preset **Vite** (build `npm run build`, output `dist` — defaults)
- **Environment variable**: `VITE_API_URL` = the Render backend URL from
  step 2, no trailing slash (e.g. `https://pixel-arena-backend.onrender.com`)

Deploy, and note the frontend URL (e.g. `https://pixel-arena.vercel.app`).
[`frontend/vercel.json`](frontend/vercel.json) rewrites all routes to
`index.html`, so refreshing on `/login` or `/admin` works.

### 4. Point the backend at the frontend

Render → `pixel-arena-backend` → **Environment** → set:

```text
CLIENT_URL=https://pixel-arena.vercel.app,http://localhost:5173
```

(use your real Vercel URL; keeping localhost lets the local frontend use the
deployed backend too). Save — Render redeploys automatically. This is what
makes CORS and the cross-site auth cookie (`SameSite=None; Secure` in
production) work between the two sites.

### 5. Verify

1. `https://<backend>.onrender.com/health` → `{"status":"ok",...}`
2. `https://<backend>.onrender.com/api/stations` → the seeded stations
3. Open the Vercel URL — stations load on the home page
4. Log in with the seeded admin account → lands on the Admin dashboard
5. Refresh while on `/admin` — page reloads instead of 404ing

> **Free-tier cold starts:** Render free web services sleep after ~15 minutes
> idle; the first request afterwards takes ~30–60s while the backend wakes.
> The frontend will look like it's loading stations slowly — that's normal on
> the free plan, not a bug.
