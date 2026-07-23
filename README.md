# PreQual

Equipment Finance Pre-Qualification SaaS — an embeddable widget that lets equipment dealers pre-qualify buyers in under two minutes.

## Structure

```
prequal/
├── frontend/    # Vite + React + TypeScript (admin dashboard)
├── backend/     # Bun + Hono + TypeScript (API server)
├── widget/      # Vanilla JS embed snippet + widget HTML/CSS/JS
├── package.json # Root workspace scripts
└── README.md
```

## Prerequisites

- [Bun](https://bun.sh) >= 1.0
- PostgreSQL database (local or cloud — Neon, Supabase, etc.)

## Quick Start

### 1. Install dependencies

```bash
cd backend && bun install
cd ../frontend && bun install
cd .. && bun install
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```
DATABASE_URL=postgres://user:password@host:5432/prequal
JWT_SECRET=your-secret-key-here
FRONTEND_URL=https://your-frontend-domain.com  # optional, for production CORS
```

### 3. Set up the database

```bash
# Generate and apply migrations
bun run db:generate
bun run db:migrate

# Or push schema directly (dev only):
bun run db:push
```

### 4. Start dev servers

```bash
# Start both backend (port 4000) and frontend (port 5173):
bun run dev

# Or individually:
bun run dev:backend   # API on http://localhost:4000
bun run dev:frontend  # App on http://localhost:5173
```

### 5. Verify

```bash
curl http://localhost:4000/api/health
# => {"status":"ok"}
```

Open http://localhost:5173 to see the admin dashboard. Sign up a new account to create your first tenant.

## Widget Embed

The widget lives in `widget/`. Include it on any page with a single script tag:

```html
<script src="https://your-domain.com/widget/prequal.js"
        data-tenant-slug="acme-equipment"></script>
```

The widget is served by the backend at:
- `GET /widget/prequal.js` — the embed script
- `GET /widget/prequal.html` — the form (loaded inside an iframe)

### How it works

1. The script tag injects a floating "Check Financing" button on the host page.
2. Clicking the button opens an iframe with the multi-step pre-qual form.
3. On submit, the form calls `POST /api/widget/submit` with the buyer's info.
4. The scoring engine returns an approval tier (A/B/C/Decline), rate range, and score.
5. A `prequal:complete` custom event fires on the host page with the result.

### Configuration

The widget auto-detects the API base URL from the script `src` attribute. The tenant slug is set via the `data-tenant-slug` attribute.

## Production Build

```bash
# Build both frontend and backend
bun run build

# Start the backend in production mode
cd backend && bun run start
```

The frontend produces static files in `frontend/dist/`. Serve them with any static file server or deploy to Vercel/Netlify.

## API Endpoints

### Public

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/widget/config/:tenantSlug` | Get tenant branding config for widget |
| POST | `/api/widget/submit` | Submit a pre-qual lead (scored + stored) |

### Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/signup` | Create account + tenant |
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/me` | Get current user + tenant (authenticated) |

### Protected (requires Bearer token)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tenants` | Get current tenant details |
| PUT | `/api/tenants/:id` | Update tenant branding/webhook |
| GET | `/api/leads` | List leads (paginated, filterable) |
| GET | `/api/leads/export` | Export leads as CSV |
| GET | `/api/leads/:id` | Get single lead |
| PATCH | `/api/leads/:id` | Update lead status |
| GET | `/api/scoring` | Get scoring config |
| PUT | `/api/scoring` | Update scoring config |
| GET | `/api/stats` | Dashboard statistics |
| GET | `/widget/:filename` | Serve static widget files |

## Deployment

### Frontend

The frontend builds to static files (`frontend/dist/`). Deploy to any static host (Vercel, Netlify, S3 + CloudFront). Set the API proxy so `/api` and `/widget` requests reach the backend.

For Vercel, you can use the `vercel.json` rewrites pattern:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://your-backend.com/api/:path*" },
    { "source": "/widget/:path*", "destination": "https://your-backend.com/widget/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

### Backend

The backend builds to a single `dist/index.js` with Bun's bundler. Run it anywhere Bun is available:

```bash
cd backend
bun run build
DATABASE_URL=... JWT_SECRET=... bun run start
```

The backend listens on port 4000 by default.

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes | `prequal-dev-secret` | Secret for signing JWTs (use a strong random value in production) |
| `FRONTEND_URL` | No | — | Production frontend URL for CORS (e.g. `https://app.prequal.io`) |

## License

Proprietary — all rights reserved.
