# Database
12 tables, defined in backend/app/models; schema in backend/migrations.
- Progress is unique per user and exercise. Exercises with progress cannot be deleted (RESTRICT).
- Programmes are archived by status, so history is kept. Journals and sessions also block programme deletion.
- A composite foreign key keeps a day and its stage in the same programme.
- Timestamps are timezone-aware; connections use UTC. updated_at is set by SQLAlchemy, not by a database trigger.
- Totals such as programmes.total_exercises must be maintained by the Phase 03 services.

After changing models: `alembic revision --autogenerate -m "..."`, review it, then `alembic upgrade head`.
