# API
GET /api/v1/health returns {"status":"ok"}
GET /api/v1/health/db returns 200, or 503 if PostgreSQL is unreachable.

Auth (/api/v1/auth): POST login, refresh, logout, password; GET me. Access tokens last 15 minutes. The refresh cookie lasts 7 days (HttpOnly, SameSite=Strict). Logout and password change revoke all tokens. Login and password change share a limit of 5 attempts per minute per address, held in memory.
