# MyCatholicBuddy

A worldwide Catholic community web app for sharing **Holy Mass, Confession and Eucharistic Adoration** timings and church locations.

## Features (phase 1)
- **Find nearby**: use your location or search a place, then filter by Mass / Confession / Adoration, day and distance. Results show on a map with directions.
- **Add churches**: pin the church on the map, then add its timings for one or several days at once.
- **Public profiles** at `/u/<username>` with name, parish, bio and contribution history.
- **Contributions & points**: adding a church = 10, each timing = 5, each approved correction = 5. See `/contributors`.
- **Works worldwide**: each church stores its time zone (computed offline from its map pin), so "Today" and "next Mass" are right wherever the church is. Times and distances follow the visitor's locale (24-hour clock, km or miles).
- **Rites**: churches and individual times carry a rite (Latin, Syro-Malabar, Maronite, Ukrainian Greek Catholic and more), with a rite filter in search.
- **Liturgical colours**: the site accent follows the liturgical season (green, violet, rose, white/gold, red).
- **Corrections with admin approval**: any logged-in user can propose a change or removal for a church or timing. Admins review a before/after diff at `/admin` and approve or reject it.

## Tech
- Next.js 16 (App Router, Server Actions), Tailwind CSS 4
- PostgreSQL via `pg` (Neon on Vercel), read from `DATABASE_URL`; tables are created automatically on first request
- Google Maps (`@vis.gl/react-google-maps`, needs `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`; no Map ID, so the style that hides shops and landmarks applies); place search via OpenStreetMap Nominatim, because Google's terms forbid storing coordinates from its search

## Run
```bash
npm install
npm run dev        # http://localhost:3000
```
**The first account you register becomes the admin.**

## Notes for production
Hosted on Vercel at https://mycatholicbuddy.vercel.app with a Neon Postgres database. For local development run `vercel env pull .env.local --yes` to get `DATABASE_URL`, then `npm run dev`.
