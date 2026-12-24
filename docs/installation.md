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
