# API
GET /api/v1/health returns {"status":"ok"}
GET /api/v1/health/db returns 200, or 503 if PostgreSQL is unreachable.
