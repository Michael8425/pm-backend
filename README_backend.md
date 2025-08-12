# PM API (Node/Express + PostgreSQL)

## Setup
1. Create a PostgreSQL database (Supabase/Neon or local).
2. Run `schema.sql` to create tables.
3. Copy `.env.example` to `.env` and fill `DATABASE_URL`.
4. Install deps & run:
```bash
npm install
npm run dev
```
API: `http://localhost:5174/api/health` → `{ ok: true }`

## Deploy (Render)
- Build: `npm install`
- Start: `node server.js`
- Env: `DATABASE_URL`, `PORT` (Render assigns), `CORS_ORIGINS`
