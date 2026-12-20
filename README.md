# KeyFlow

KeyFlow is a full-stack, original typing speed test web app built with React 18, Vite, TypeScript, Tailwind CSS, Zustand, Recharts, Node 20, Express, Prisma, PostgreSQL, and Zod.

## Architecture

```text
/ (npm workspaces monorepo)
  client/              React 18 + Vite + TS + Tailwind + Zustand + Recharts + React Router
  server/              Node 20 + Express + TS + Prisma + PostgreSQL + Zod + Pino
  e2e/                 Playwright end-to-end tests
  vercel.json          Vercel SPA fallback + /api rewrite proxy to Render backend
  render.yaml          Render Blueprint for API web service + PostgreSQL
  .github/workflows/   CI pipeline (install, prisma generate, lint, typecheck, test, build)
```

## Features

- **Pure Typing Engine** (`client/src/engine/`): Zero React dependencies, handles `time` (15/30/60/120), `words` (10/25/50/100), `quote` (short/medium/long), `zen`, and `custom` modes.
- **Options**: Punctuation, numbers, difficulty (`normal` / `expert` / `master`), stop-on-error (`off` / `letter` / `word`), backspace toggle, blind mode, tape mode, freedom mode.
- **Carets & Input**: Smooth animated caret (`line`, `block`, `underline`), IME-safe hidden input for desktop and mobile, paste blocking, `Ctrl+Backspace` word delete, `Tab+Enter` restart, `Esc` finish/restart.
- **Analytics**: Live WPM, raw WPM, accuracy, consistency, character counts (`correct/incorrect/extra/missed`), Recharts speed/error chart, personal best detection, streaks, 12-week activity calendar, virtual keyboard heatmap (error rate & latency).
- **Customization**: 14 original themes, live custom theme editor, 5 monospace fonts, font size slider, WebAudio synthesized keypress sounds (zero external audio files), reduced-motion toggle, focus mode, `Ctrl/Cmd+K` command palette, JSON export/import.
- **Auth & Sync**: Works completely in Guest mode via `localStorage`. Logged-in users get server-synced results, settings, and personal bests with:
  - Email + password auth (`bcrypt` cost 12, Zod validation, rate limiting)
  - Google Sign-In (Google Identity Services + `google-auth-library` verification, auto account creation and linking by verified email)
  - HttpOnly JWT access cookie (15 min) + rotated hashed refresh token cookie (7 days) with reuse detection
  - Same-origin proxy cookie support (`SameSite=Lax`) or cross-site (`SameSite=None; Secure`) via `COOKIE_SAMESITE`
  - CSRF header protection (`X-Requested-With: KeyFlow` or allowlisted `Origin`)
  - Forgot/reset password tokens (1 hour expiry) via Resend or Nodemailer SMTP (logs reset link in development when unconfigured)
- **Public Leaderboard**: Top 50 per mode/duration/period (`daily`, `weekly`, `all`), exposing **usernames only** (never emails).

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

3. **Start PostgreSQL and run Prisma migrations + seed**:
   ```bash
   npm run prisma:generate --workspace=server
   npm run prisma:migrate --workspace=server
   npm run prisma:seed --workspace=server
   ```
   Demo account created by seed: `alex@keyflow.demo` / `KeyFlowDemo123!`

4. **Run dev servers**:
   ```bash
   npm run dev
   ```
   - Client: http://localhost:5173 (proxies `/api` to `http://localhost:4000`)
   - Server: http://localhost:4000/api/health

## Environment Variables

### Server (`server/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `4000` | HTTP server port |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Yes (prod) | dev secret | Secret for 15m access tokens |
| `JWT_REFRESH_SECRET` | Yes (prod) | dev secret | Secret for 7d refresh tokens |
| `CLIENT_ORIGIN` | Yes | `http://localhost:5173` | Allowed frontend origin(s), comma-separated |
| `COOKIE_SAMESITE` | No | `lax` | `lax` (Vercel proxy rewrite) or `none` (cross-site HTTPS) |
| `COOKIE_DOMAIN` | No | — | Optional cookie domain override |
| `GOOGLE_CLIENT_ID` | No | — | Google OAuth 2.0 Web Client ID for verifying ID tokens |
| `MAIL_FROM` | No | `KeyFlow <no-reply@keyflow.local>` | Sender header for reset emails |
| `RESEND_API_KEY` | No | — | Resend API key for transactional email |
| `SMTP_HOST` | No | — | Nodemailer SMTP host |
| `SMTP_PORT` | No | `587` | SMTP port (`465` enables TLS) |
| `SMTP_USER` | No | — | SMTP username |
| `SMTP_PASS` | No | — | SMTP password |

### Client (`client/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `/api` | API base path (`/api` uses Vite proxy in dev and Vercel rewrite in prod) |
| `VITE_GOOGLE_CLIENT_ID` | No | — | Google OAuth 2.0 Web Client ID (must match server `GOOGLE_CLIENT_ID`) |

## Google OAuth Credentials Setup

1. Go to [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).
2. Click **Create Credentials → OAuth client ID → Web application**.
3. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173`
   - `https://your-vercel-domain.vercel.app`
4. Copy the generated **Client ID**.
5. Set `GOOGLE_CLIENT_ID` in `server/.env` (and Render env vars) and `VITE_GOOGLE_CLIENT_ID` in `client/.env` (and Vercel env vars).

## Running Tests & Quality Checks

```bash
npm run lint          # ESLint across client and server
npm run typecheck     # Strict TypeScript check
npm test              # Client Vitest + RTL tests, Server Vitest + Supertest tests
npm run build         # Build server + client bundles
npm run test:e2e      # Playwright E2E tests
```

## Deploy Guide

### 1. Deploy API + PostgreSQL on Render

1. Push this repository to GitHub.
2. In Render, click **New → Blueprint** and select this repository (reads `render.yaml`).
3. Render provisions `keyflow-db` (PostgreSQL) and `keyflow-api` (Node web service).
4. Set `CLIENT_ORIGIN` to your production Vercel URL (e.g. `https://keyflow.vercel.app`).
5. Optionally set `GOOGLE_CLIENT_ID`, `RESEND_API_KEY` (or SMTP vars), and `MAIL_FROM`.
6. Deploy. Render runs `npm run build` (`prisma generate && tsc`) and starts with `prisma migrate deploy && node dist/index.js`, health-checked at `GET /api/health`.
7. Copy the Render API URL (e.g. `https://keyflow-api.onrender.com`).

### 2. Deploy Client on Vercel

1. In `vercel.json`, replace `https://YOUR-RENDER-API-URL.onrender.com` with your actual Render API URL. (Keeping `/api/:path*` rewritten ensures cookies remain **same-origin** with `SameSite=Lax`.)
2. In Vercel, import the repository:
   - **Root Directory**: `client`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add environment variables:
   - `VITE_API_URL=/api`
   - `VITE_GOOGLE_CLIENT_ID=<your-google-client-id>` (optional)
4. Deploy. Update `CLIENT_ORIGIN` on Render if your Vercel URL changed, and add the domain to Google OAuth authorized JS origins.

> **Note:** Also copy `vercel.json` into `client/vercel.json` if deploying with Vercel Root Directory set to `client`, or keep Vercel Root Directory at repo root with `buildCommand: "npm run build --workspace=client"` and `outputDirectory: "client/dist"`.
