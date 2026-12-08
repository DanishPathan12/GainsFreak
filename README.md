# GainsFreak API

The API provides email one-time-code sign-in and stores training and profile data in MongoDB. It is used by the separately maintained GainsFreak mobile app.

## Getting started

1. Install Node.js 22 and npm, and start MongoDB locally or obtain a MongoDB Atlas connection.
2. Run `npm install` in this directory.
3. Copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `JWT_SECRET`. Configure SMTP to send codes, or set `DEV_OTP=true` for local development to print codes in the API terminal. Never use development OTP mode in production.
4. Run `npm run dev`. The API listens on port 4000 by default. Point the mobile app's `EXPO_PUBLIC_API_URL` to this server.

Use `npm run typecheck` to check types, `npm run build` to compile, and `npm start` to run the compiled API.

## Endpoints

- `POST /auth/request-otp` and `POST /auth/verify-otp`
- `GET/PUT /api/profile`, `GET/PUT /api/plan`, `GET /api/sessions`, `PUT /api/sessions/:date`
- Authenticated endpoints require `Authorization: Bearer <token>`.

The API hashes short-lived OTPs and rate limits authentication requests. For deployment, configure HTTPS, a strong secret, SMTP, restricted CORS and production infrastructure.
