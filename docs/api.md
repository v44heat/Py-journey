# API
GET /api/v1/health returns {"status":"ok"}
GET /api/v1/health/db returns 200, or 503 if PostgreSQL is unreachable.

Auth (/api/v1/auth): POST login, refresh, logout, password; GET me. Access tokens last 15 minutes. The refresh cookie lasts 7 days (HttpOnly, SameSite=Strict). Logout and password change revoke all tokens. Login and password change share a limit of 5 attempts per minute per address, held in memory.

Content (signed in, owner only): POST /programmes, /programmes/{id}/stages, /stages/{id}/days, /days/{id}/exercises. PATCH and DELETE /programmes|stages|days|exercises/{id}. GET /exercises/{id}. Deleting content that has learning history returns 409; archive the programme instead.
POST /programmes/import and GET /programmes/{id}/export use the same JSON shape as content/. Prerequisite days are not exported yet.

Progress: GET /programmes/{id}/roadmap, GET /days/{id}, GET and PUT /exercises/{id}/progress. Only COMPLETED counts as complete. completed_at is kept for NEEDS_REVISION and cleared if an exercise is reopened.
Journal: GET/POST /journal, PUT/DELETE /journal/{id}. Sessions: GET/POST /study-sessions. Date filters use UTC days.
GET /programmes/{id}/analytics?tz=Area/City. A learning day has a completion or a saved focus session.
GET /achievements, POST /achievements/check, GET /revision, POST /revision/{exercise_id}.
GET /search, POST /programmes/{id}/duplicate, GET /backup, POST /restore, GET and PUT /settings.
