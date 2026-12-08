# GainsFreak API

The API provides email one-time-code sign-in and stores profiles, training plans and sessions in PostgreSQL using Drizzle ORM.

## Getting started

1. Install Node.js 22 and npm, and create a PostgreSQL database.
2. Run `npm install` in this directory.
3. Copy `.env.example` to `.env` and set `DATABASE_URL` and a long random `JWT_SECRET`. Configure SMTP to send codes, or set `DEV_OTP=true` for local development to print codes in the API terminal. Never use development OTP mode in production.
4. Run `npm run db:migrate` to apply the committed Drizzle migrations, then `npm run dev`. The API listens on port 4000 by default. Point the mobile app's `EXPO_PUBLIC_API_URL` to this server.

Use `npm run typecheck` to check types, `npm run build` to compile, and `npm start` to run the compiled API. After changing `src/schema.ts`, run `npm run db:generate`, review the generated SQL, and apply it with `npm run db:migrate`.

## Endpoints

- `POST /auth/request-otp` and `POST /auth/verify-otp`
- `GET/PUT /api/profile`, `GET/PUT /api/plan`, `GET /api/sessions`, `PUT /api/sessions/:date`
- Authenticated endpoints require `Authorization: Bearer <token>`.

The API hashes short-lived OTPs and rate limits authentication requests. For deployment, configure HTTPS, a strong secret, SMTP, restricted CORS and production infrastructure.

## Default workout plan

Users who do not yet have a saved plan receive the five-day PPL + Upper/Lower plan when they open their plan. Thursday and Sunday are rest days. Exercise names include the prescribed working sets and rep ranges because the current plan model stores exercises as text.

To add this plan to existing users without a saved plan, run `npm run seed:default-plan` with `DATABASE_URL` configured after applying migrations. The seeder can be run again safely and does not replace existing plans, including intentionally empty plans.
