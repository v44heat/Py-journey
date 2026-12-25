# Installation (Node 20+, Python 3.12+)
Frontend: `cd frontend && npm install && npm run dev` (http://localhost:5173)

Backend:

    cd backend
    python -m venv .venv
    source .venv/bin/activate    # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env
    uvicorn app.main:app --reload

Tests: `npm test` in frontend, `pytest` in backend.

## PostgreSQL (Phase 02)
In `psql` as the postgres superuser (choose your own password):

    CREATE ROLE pyjourney LOGIN PASSWORD 'your-password';
    CREATE DATABASE pyjourney OWNER pyjourney;
    CREATE DATABASE pyjourney_test OWNER pyjourney;

Put that password in both URLs in `backend/.env` (URL-encode characters such as @ or #).
Then, in `backend`: `pip install -r requirements.txt`, `alembic upgrade head`, `pytest`.
Tests wipe the _test database.
