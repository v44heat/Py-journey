# Deployment (no Docker)
1. PostgreSQL: create a role and database with a strong password.
2. `backend/.env`: DATABASE_URL, a new JWT_SECRET, PRODUCTION=true, COOKIE_SECURE=true, CORS_ORIGINS=["https://your.domain"].
3. In backend: install requirements, `alembic upgrade head`, `python -m app.cli`, `python -m app.seed`.
4. Run ONE server process (the login rate limit is in memory): `uvicorn app.main:app --host 127.0.0.1 --port 8000`, under a service manager.
5. In frontend: `npm ci && npm run build`.
6. Serve `frontend/dist` over HTTPS from a reverse proxy, send `/api` to port 8000 on the same origin, and fall back to `index.html` for other paths. Do not cache `sw.js`.

Behind a proxy, start uvicorn with `--proxy-headers --forwarded-allow-ips=127.0.0.1` so rate limiting sees real client addresses.

Back up with `pg_dump`; the in-app backup does not include accounts or settings.

## End-to-end test
Use a throwaway database: migrate, create user `owner` with password `e2e-password-123`, seed it, then `npm run build && npx playwright install chromium && npx playwright test`.
