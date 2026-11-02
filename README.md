# Wahala

A live feed of Nigerian youth stories, with the lessons built in.

Young Nigerians share short, real stories about what happened to them: a hustle that worked, a scam they almost fell for, a relationship mistake, a campus event gone wrong. Every story can carry a lesson, so other people learn from mistakes they have not made yet. Events are put on a live map so you can see what is happening around you.

## Features

- **Feed and stories:** text, photos and voice notes, with a lesson tag (including a Relationships category). Comments stay hidden until you tap the comment icon.
- **Lessons:** a browsable feed of lessons, plus saved lessons.
- **"Mistake saved me":** a button that tells the author their story helped you avoid a mistake.
- **Live Pulse:** an event map. You post an event with a searchable place, see it on the map, get directions in the app and open it in Google Maps. Events are verified when three people other than the organiser check in near the place.
- **Circles:** small interest groups.
- **Direct messages:** WhatsApp-style chat. You choose who can message you (everyone, circles only, or nobody) and can block anyone. There is no follow system.
- **Notifications:** an in-app bell plus push notifications that reach people outside the app.
- **Ideas:** people suggest features and upvote them, so the most wanted ideas rise to the top. Admins mark ideas Planned, Live or Declined and the author is notified.
- **Profiles and badges:** reputation based on being useful.
- **Accounts:** sign in with Google or email and password, with email verification and password reset.
- **Light and dark themes:** the "Ankara" palette (terracotta, saffron, deep indigo), with a wax-print wordmark and icon.
- **Safety and moderation:** report buttons, automatic hiding after several reports, an admin role and account suspension.
- **Legal pages:** Terms, Privacy Policy (written for the Nigeria Data Protection Act 2023), What others can see, Community Guidelines and Events and safety.
- **PWA:** installable on the Home Screen. Launch scope is text, photos and voice notes only (no video).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React (Vite), PWA, React Router |
| Backend | Spring Boot 4 (Java 21, Maven), REST API with plain SQL (`JdbcClient`) |
| Database | PostgreSQL, migrations with Flyway (V1 to V7) |
| Auth | Firebase Authentication (Google and email/password) |
| Push | Firebase Cloud Messaging (web push), sent from the backend with `firebase-admin` |
| Media | Cloudinary (signed direct uploads) |
| Maps | MapLibre GL with OpenFreeMap, or MapTiler for dark and light styles |

## Repository structure

```
Wahala/
  backend/wahala-api/   Spring Boot API (package com.wahala.wahala_api)
  frontend/             React PWA
  docs/                 ERD, wireframes, notes
```

## Getting started

### Prerequisites

- Java 21
- Node.js 20 or newer
- PostgreSQL 15 or newer
- Optional while developing: a Firebase project, a Cloudinary account, a MapTiler key

### Run in dev mode (no accounts needed)

Dev mode skips Firebase login. The backend trusts an `X-User-Id` header and the login page shows a test login.

```bash
# backend
cd backend/wahala-api
./mvnw spring-boot:run          # http://localhost:8080  (Flyway creates the tables)

# frontend
cd frontend
cp .env.example .env.local      # keep VITE_AUTH_MODE=dev
npm install
npm run dev                     # http://localhost:5173
```

The Vite dev server forwards `/api` to `http://localhost:8080`.

### Run with real sign-in (Firebase mode)

1. In the Firebase console, enable Google and Email/Password under Authentication, and add your domain under Authorized domains.
2. Frontend `.env.local`: set `VITE_AUTH_MODE=firebase` and the `VITE_FIREBASE_*` values.
3. Backend: set `wahala.auth.mode=firebase` and `wahala.firebase.project-id`.

### Make yourself an admin

Admin is a flag on your user row. Run in pgAdmin:

```sql
UPDATE users SET role = 'ADMIN' WHERE id = '<your user id>';
```

Admins see the status buttons on the Ideas page and can handle reports.

## Configuration

Never commit real values. Keep them in git-ignored files (`.env.local` for the frontend) or in environment variables. Spring maps `wahala.auth.mode` to the environment variable `WAHALA_AUTH_MODE`, and so on.

### Backend (`wahala.*` properties)

| Property | Purpose |
| --- | --- |
| `wahala.auth.mode` | `dev` or `firebase` (default `dev`) |
| `wahala.firebase.project-id` | Firebase project, used to verify login tokens |
| `wahala.cors.allowed-origins` | Allowed frontend origins (default `http://localhost:5173`). Set this to your live site. |
| `wahala.cloudinary.cloud-name`, `api-key`, `api-secret`, `upload-preset` | Photo and voice uploads. Without them the app says uploads are not configured. |
| `wahala.push.credentials-file` or `wahala.push.credentials-json` | Firebase service account for push. Push is off when empty. Environment variables: `FIREBASE_SERVICE_ACCOUNT_FILE`, `FIREBASE_SERVICE_ACCOUNT_JSON`. |
| `wahala.rate-limit.*` | Per-minute read and write limits |
| `wahala.media.video-enabled` | Keep `false` for launch |

Keep the Firebase service account file **outside the repository** and never commit it.

### Frontend (`frontend/.env.local`)

`VITE_AUTH_MODE`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_VAPID_KEY` (push), `VITE_MAP_STYLE_URL` and `VITE_MAP_STYLE_URL_LIGHT` (optional MapTiler styles; leave empty to use OpenFreeMap).

See `frontend/.env.example`.

## Push notifications

Needs the VAPID key and sender ID on the frontend and a service account on the backend. On iPhone the app must be installed to the Home Screen first. Tokens are stored even when push is off, and push never blocks a request.

## Deploying

Three pieces: a hosted PostgreSQL, the Spring Boot API, and the static frontend build (`npm run build`). Before going live:

- point the frontend at the live API (in dev it relies on the Vite `/api` proxy, so production needs a reverse proxy or rewrite for `/api`, or a configurable API base URL)
- set `wahala.cors.allowed-origins` to the live frontend URL (PATCH must be an allowed method)
- add the live domain to Firebase Authorized domains
- restrict the MapTiler key to the live domain
- set all secrets as environment variables on the host
- Flyway applies new migrations in order on startup. Never edit a migration that has already run.

## Documentation

Data model and wireframes live in `docs/`.

## Status

Built and working locally:

- [x] Database schema and migrations (V1 to V7)
- [x] Firebase login (Google, email) and profiles
- [x] Stories with photos and voice notes, comments, saves
- [x] Lessons feed
- [x] Live Pulse map, events, check-in verification and directions
- [x] Circles
- [x] Direct messages
- [x] Notifications and push
- [x] Badges
- [x] Reports, moderation and admin role
- [x] Ideas (feature requests and votes)
- [x] Light and dark themes, logo
- [x] Terms, Privacy, Guidelines and safety pages

Next:

- [ ] Deploy (database, API, frontend) and test on a real phone
- [ ] Seed 20 to 30 real stories
- [ ] Soft launch on one campus or friend group
- [ ] Legal review of Terms and Privacy before public launch
- [ ] "Download my data" button (for now, data requests are handled by email)

## License

To be decided.