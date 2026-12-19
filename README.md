# GreenBasket Server

GreenBasket is a grocery marketplace for customers in Bangladesh. This repository contains its REST API, built with Express and backed by MongoDB.

**Live API:** https://greenbasket-server-vert.vercel.app

**Health check:** https://greenbasket-server-vert.vercel.app/api/health

**Client URL:** https://<your-client-domain>

## Features

- Customer, store manager, and administrator accounts with JWT authentication in an httpOnly cookie.
- Product, category, and store catalogue; manager-owned product and order management.
- Customer cart, checkout, per-store orders, cash on delivery, and SSLCommerz payments.
- Password reset email, Google sign-in verification, image uploads, and a Gemini grocery assistant.
- Role-based authorization, request validation, rate limits, and server-calculated totals and stock changes.

## Technology

Node.js, TypeScript, Express 5, MongoDB Atlas with Mongoose 8, Zod, JWT, Google Identity verification, Gemini, Cloudinary, Nodemailer, SSLCommerz, and Vercel serverless functions.

## Environment variables

Copy `.env.example` to `.env` and supply values in your deployment environment. Keep secrets out of source control.

| Name | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime environment |
| `PORT` | Local HTTP port |
| `CLIENT_URL` | Allowed browser origin and payment return destination |
| `SERVER_URL` | Public API base URL |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | JWT lifetime |
| `GOOGLE_CLIENT_ID` | Google Identity audience |
| `SMTP_HOST` | SMTP server host |
| `SMTP_PORT` | SMTP server port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `MAIL_FROM` | Password reset sender address |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `SSLC_STORE_ID` | SSLCommerz store identifier |
| `SSLC_STORE_PASSWORD` | SSLCommerz store password |
| `SSLC_IS_LIVE` | Select live SSLCommerz gateway |
| `GEMINI_API_KEY` | Gemini API credential |
| `GEMINI_MODEL` | Gemini model identifier |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the TypeScript API with reload |
| `npm run build` | Type-check and compile to `dist/` |
| `npm start` | Run the compiled API |
| `npm run seed` | Seed administrator, manager, categories, and demo catalogue |

## Demo credentials

Use these credentials with a seeded development database:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@greenbasket.demo` | `Admin123` |
| Store manager | `manager.gulshan@greenbasket.demo` | `Manager123` |

## Folder structure

```text
src/
  config/       Environment validation and Mongo connection
  controllers/  HTTP request handlers
  lib/          Shared response, types, and pricing logic
  middleware/   Authentication, rate limits, and errors
  models/       Mongoose schemas
  routes/       Express route definitions
  scripts/      Database seed script
  services/     Business logic and external integrations
```

## API overview

All endpoints are rooted at `/api`. Auth endpoints are public unless listed as protected. Payment gateway callbacks are public and validated with SSLCommerz; payment status is customer-owned.

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/health` | Public |
| `POST` | `/auth/register`, `/auth/login`, `/auth/google` | Public, rate limited |
| `POST` | `/auth/forgot-password`, `/auth/reset-password` | Public, rate limited |
| `GET` | `/auth/me` | Any active account |
| `POST` | `/auth/logout` | Any active account |
| `GET` | `/categories`, `/stores`, `/products`, `/products/featured`, `/products/offers` | Public |
| `GET` | `/products/:id` | Authenticated |
| `GET`, `PATCH` | `/users/me` | Any active account; profile fields only |
| `POST` | `/upload/image` | Authenticated, rate limited |
| `GET`, `PATCH` | `/manager/store` | Store manager; own store |
| `GET`, `POST`, `PATCH`, `DELETE` | `/manager/products`, `/manager/products/:id` | Store manager; own products |
| `GET`, `PATCH` | `/manager/orders`, `/manager/orders/:id/status` | Store manager; own orders |
| `GET` | `/manager/overview` | Store manager; own store |
| `GET`, `DELETE` | `/cart` | Customer; own cart |
| `POST` | `/cart/items` | Customer; own cart |
| `PATCH`, `DELETE` | `/cart/items/:productId` | Customer; own cart |
| `POST` | `/checkout` | Customer; own cart |
| `GET` | `/orders/my`, `/orders/:id` | Customer; own orders |
| `PATCH` | `/orders/:id/cancel` | Customer; own eligible order |
| `POST` | `/payments/success`, `/payments/fail`, `/payments/cancel`, `/payments/ipn` | SSLCommerz callback validation |
| `GET` | `/payments/status/:tranId` | Customer; own transaction |
| `GET` | `/admin/overview`, `/admin/managers`, `/admin/transactions` | Administrator |
| `PATCH` | `/admin/managers/:id/status` | Administrator |
| `GET` | `/customer/overview` | Customer; own data |
| `POST` | `/ai/chat` | Authenticated, rate limited |

## Vercel deployment

Deploy this repository as a Vercel project with the server directory as its root. Add every required environment variable in the Vercel project settings, set `NODE_ENV` to production, and configure `CLIENT_URL` to the exact deployed client origin. Configure the production MongoDB network access and SSLCommerz credentials before enabling checkout. The serverless entry uses the compiled Express app and caches the Mongo connection across invocations. Verify `/api/health` after deployment.

## npm packages

| Package | Purpose |
| --- | --- |
| `@google/genai` | Gemini grocery assistant |
| `bcryptjs` | Password hashing |
| `cloudinary` | Product image storage |
| `cookie-parser` | Read JWT cookies |
| `cors` | Restrict cross-origin requests |
| `dotenv` | Load local environment variables |
| `express` | HTTP API framework |
| `express-rate-limit` | Request throttling |
| `google-auth-library` | Verify Google ID tokens |
| `helmet` | HTTP security headers |
| `jsonwebtoken` | Sign and verify session tokens |
| `mongoose` | MongoDB models and queries |
| `multer` | Validate and parse image uploads |
| `nodemailer` | Send password reset mail |
| `zod` | Environment and request validation |
| `@types/cookie-parser` | Cookie parser type declarations |
| `@types/cors` | CORS type declarations |
| `@types/express` | Express type declarations |
| `@types/jsonwebtoken` | JWT type declarations |
| `@types/multer` | Multer type declarations |
| `@types/node` | Node.js type declarations |
| `@types/nodemailer` | Nodemailer type declarations |
| `tsx` | Run TypeScript during development and seeding |
| `typescript` | Type checking and compilation |
