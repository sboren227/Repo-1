import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { healthRoute } from './routes/health';
import { tenantsRoute } from './routes/tenants';
import { authRoute } from './routes/auth';
import { leadsRoute } from './routes/leads';
import { scoringRoute } from './routes/scoring';
import { statsRoute } from './routes/stats';
import { widgetRoute } from './routes/widget';

const app = new Hono();

// CORS — allow the frontend dev server and any configured production URL.
// Widget routes handle their own permissive CORS (origin: *), so this only
// applies to auth, dashboard, and other API routes.
const FRONTEND_URL = process.env.FRONTEND_URL;
const corsOrigins: string[] = [
  'http://localhost:5173',
  'http://localhost:3000',
];
if (FRONTEND_URL) {
  corsOrigins.push(FRONTEND_URL);

  // If FRONTEND_URL is https, also allow prod Vercel URL patterns
  if (FRONTEND_URL.startsWith('https://')) {
    try {
      const url = new URL(FRONTEND_URL);
      corsOrigins.push(url.origin);
    } catch {
      // ignore malformed URLs
    }
  }
}

app.use(
  '*',
  cors({
    origin: corsOrigins,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);

// Health check (unauthenticated)
app.route('/api', healthRoute);

// Auth routes (signup, login, me)
app.route('/api', authRoute);

// Widget routes — PUBLIC, permissive CORS handled in the route itself
app.route('/api', widgetRoute);

// Protected routes
app.route('/api', tenantsRoute);
app.route('/api', leadsRoute);
app.route('/api', scoringRoute);
app.route('/api', statsRoute);

// Serve static widget files from the widget/ directory
// Uses Node fs (works on both Bun and Vercel Node runtime).
app.get('/widget/:filename', async (c) => {
  const filename = c.req.param('filename');
  const allowedFiles = ['prequal.js', 'prequal.html'];

  if (!allowedFiles.includes(filename)) {
    return c.text('Not Found', 404);
  }

  // Try multiple paths: frontend/public/widget (dev / Vite static), then widget/
  const paths = [
    join(import.meta.dirname ?? '.', '../../frontend/public/widget', filename),
    join(import.meta.dirname ?? '.', '../../widget', filename),
  ];

  for (const filePath of paths) {
    try {
      const content = await readFile(filePath, 'utf-8');
      const contentType = filename.endsWith('.js')
        ? 'application/javascript; charset=utf-8'
        : 'text/html; charset=utf-8';

      return new Response(content, {
        headers: {
          'Content-Type': contentType,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    } catch {
      // try next path
    }
  }

  return c.text('Not Found', 404);
});

export default app;
