# MyCatholicBuddy

A worldwide Catholic community web app for sharing **Holy Mass, Confession and Eucharistic Adoration** timings and church locations.

## Features
- **Invite-only joining**: new members join through an invite link (`/invite` to create, share and revoke; `/join/<token>`), for both password and Google sign-up. How many open links each role may hold is set by the superadmin.
- **Roles**: `superadmin`, `admin` and `user`. The first account created in an empty database becomes the superadmin. Admins review corrections and suspend members; only the superadmin changes roles and settings. The last active superadmin is protected.
- **Members-only community**: `/community` and profiles at `/u/<username>` need a login. Points are private to each member.
- **Admin area**: `/admin` (review corrections), `/admin/members` (members, suspend, roles) and `/admin/settings` (invite limits, superadmin only).
- **About page** at `/about`: the meaning of the name Mizpah and the disclaimer. Public.
- **Find nearby**: use your location or search a place, then filter by Mass / Confession / Adoration, day and distance. Results show on a map with directions.
- **Add churches**: pin the church on the map, then add its timings for one or several days at once.
- **Contributions & points**: adding a church = 10, each timing = 5, each approved correction = 5. Points are visible only to their owner.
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
npm test           # unit tests (node --test)
```
**The first account you register in an empty database becomes the superadmin**; everyone after needs an invite.

To develop against a local database instead of production, set `DATABASE_URL` on the command line. It overrides `.env.local`, so you never test against production by accident:
```bash
DATABASE_URL=postgres://user@localhost:5432/mizpah_dev npm run dev
```

## Notes for production
Hosted on Vercel at https://mycatholicbuddy.vercel.app with a Neon Postgres database. For local development run `vercel env pull .env.local --yes` to get `DATABASE_URL`, then `npm run dev`.
