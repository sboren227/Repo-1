#!/usr/bin/env bash
# Produce a Vercel Build Output API bundle (.vercel/output) for PreQual:
#   - Static SPA (Vite build output from frontend/dist)
#   - Serverless API function at api/[...route] (Node.js)
set -euo pipefail
cd "$(dirname "$0")"
umask 002

echo "[1/3] building frontend (Vite)"
cd frontend
bun install --silent
bunx vite build
cd ..

echo "[2/3] assemble .vercel/output (Build Output API v3)"
rm -rf .vercel/output
mkdir -p .vercel/output/static
cp -r frontend/dist/* .vercel/output/static/

# Write the config
cat > .vercel/output/config.json <<'JSON'
{
  "version": 3,
  "routes": [
    { "handle": "filesystem" },
    { "src": "/api/(.*)", "dest": "/api/$1" },
    { "src": "/(.*)", "dest": "/index.html" }
  ]
}
JSON

echo "[3/3] done -> .vercel/output ready for: bunx vercel deploy --prebuilt"
