Pixel Arena — Game Center Booking System
Book gaming stations (PS5, Xbox, PC, VR, racing rigs) by the hour, pay at the
desk or with Mobile Money, and manage the day's schedule from an admin
dashboard.
Stack
Frontend (Phase 3): React + TypeScript + Vite
Backend (Phase 2): Node.js + Express + TypeScript
Database: MongoDB (Mongoose)
Auth: JWT in an httpOnly cookie, role-based access (customer / admin)
Ops: normal (non-Docker) deployment — e.g. frontend on Vercel, backend on Render, database on MongoDB Atlas
Build phases
Phase
Scope
Status
1
Design prototype (customer flow, login/register, admin, popups)
✅ Approved
2
Backend API: auth, stations, bookings, admin, seed data
✅ Done
3
React frontend built from the approved design
⏳ Next
4
Payments (Paystack), deployment, hardening
⏳ Planned
Repository layout
pixel-arena-booking/
├── backend/            # Express + TypeScript API (Phase 2)
│   └── src/
│       ├── config/     # env validation, MongoDB connection
│       ├── models/     # User, Station, Booking (Mongoose)
│       ├── middleware/ # auth, role checks, error handling
│       ├── routes/     # auth, stations, bookings
│       └── utils/      # pricing, overlap checks, HTTP helpers
└── frontend/           # React app (Phase 3, planned)
Running the backend locally
You need Node.js 20+ and a MongoDB database (local install or MongoDB Atlas).
cd backend
npm install
cp .env.example .env   # then fill in the values (see below)
npm run seed           # creates the admin account + gaming stations
npm run dev            # API on http://localhost:5000
Checks:
npm run typecheck
npm test
npm run build
Environment variables (backend/.env)
Variable
Purpose
PORT
API port (default 5000)
MONGODB_URI
MongoDB connection string
JWT_SECRET
Long random secret used to sign auth tokens
CLIENT_URL
Frontend origin allowed by CORS (default http://localhost:5173)
ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD
First admin account, created by npm run seed
Registration always creates a customer account. Admin accounts are never
self-registered: the first admin is seeded from the env vars above, and later
admins are created by an existing admin.
API overview
All routes are under /api. Errors return { "error": { "message": "..." } }.
Method
Route
Access
Purpose
GET
/health
Public
Health check
POST
/api/auth/register
Public
Create a customer account
POST
/api/auth/login
Public
Log in (customer or admin)
POST
/api/auth/logout
Signed in
Log out
GET
/api/auth/me
Signed in
Current user
GET
/api/stations
Public
List active stations
GET
/api/stations/:id/availability?date=YYYY-MM-DD
Public
Booked ranges for a day
POST
/api/stations
Admin
Create a station
PATCH
/api/stations/:id
Admin
Update a station / toggle online
GET
/api/bookings/addons
Public
Add-on catalogue (server-priced)
POST
/api/bookings
Customer
Create a booking (overlap-checked)
GET
/api/bookings/mine
Customer
My bookings
PATCH
/api/bookings/:id/cancel
Owner/Admin
Cancel a booking
GET
/api/bookings
Admin
All bookings (filter by date, status)
PATCH
/api/bookings/:id/status
Admin
Check in / complete / no-show
Booking rules
Stations are booked by the hour, 1–6 hours per booking, within opening
  hours (09:00–22:00).
A station cannot be double-booked: overlapping confirmed / in_session
  bookings for the same station are rejected with 409.
Pricing is calculated on the server: pricePerHour × hours, plus add-ons,
  with 10% off the station cost for bookings of 3+ hours.
Every booking gets a short code (e.g. PA-7K2QX) for check-in at the desk.
Deployment (normal, no Docker)
Database: MongoDB Atlas — copy the connection string into MONGODB_URI.
Backend (e.g. Render Web Service): root directory backend,
  build command npm install && npm run build, start command npm start.
  Set every variable from backend/.env.example in the host's environment
  settings, with NODE_ENV=production and CLIENT_URL set to the deployed
  frontend URL. Run npm run seed once against the production database to
  create the admin account and stations.
Frontend (Phase 3, e.g. Vercel): root directory frontend, with the
  API base URL pointing at the deployed backend.