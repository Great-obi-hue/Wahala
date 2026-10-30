# Wahala

A live story feed of Nigerian youth life, with lessons built in.

Young people share short stories about what is happening around them: a danfo ride gone wrong, a hustle that worked, a scam they almost fell for, a campus event. Every story is tied to a place, so the app doubles as a live map of what is going on in your city right now. Lessons from real mistakes help others avoid the same ones.



## Core features

- **Live Pulse:** a map and feed of real-time events and moments near you.
- **Story Cards:** short posts (text, voice note, image) with an optional lesson tag.
- **Lessons:** a browsable feed of peer-sourced lessons, ranked by how many people they helped.
- **Circles:** small interest groups for networking and collaboration.
- **Profiles and badges:** reputation based on being useful, not just popular.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React (Vite), built as a PWA |
| Backend | Spring Boot (Java), REST API |
| Database | PostgreSQL, migrations with Flyway |
| Auth and push | Firebase |
| Media storage | Cloudinary |

## Repository structure

```
wahala/
  backend/    Spring Boot API
  frontend/   React PWA
  docs/       ERD, wireframes, notes
```

## Getting started

### Prerequisites

- Java 21
- Node.js 20 or newer
- PostgreSQL 15 or newer
- A Firebase project and a Cloudinary account

### Backend

```bash
cd backend
cp .env.example .env      # then fill in your own values
./mvnw spring-boot:run
```

The API runs on http://localhost:8080.

### Frontend

```bash
cd frontend
cp .env.example .env      # then fill in your own values
npm install
npm run dev
```

The app runs on http://localhost:5173.

## Environment variables

Never commit real values. Keep them in `.env` files, which are git-ignored, and list only the variable names in `.env.example`.

Backend: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `FIREBASE_CREDENTIALS_PATH`

Frontend: `VITE_API_URL`, `VITE_FIREBASE_API_KEY`, `VITE_CLOUDINARY_CLOUD_NAME`

## Documentation

Data model and wireframes live in the `docs/` folder.

## Roadmap

- [ ] Database schema and migrations
- [ ] Firebase login and user profiles
- [ ] Posting and viewing stories
- [ ] Lessons feed and bookmarks
- [ ] Live Pulse map and events
- [ ] Circles
- [ ] Badges and helpful score
- [ ] PWA install and low-data mode
- [ ] Pilot launch with one campus or friend group

## License

To be decided.
