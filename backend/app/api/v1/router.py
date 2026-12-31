from fastapi import APIRouter

from app.api.v1.endpoints import (
    analytics,
    auth,
    content,
    data,
    health,
    journal,
    milestones,
    programmes,
    progress,
    sync,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, tags=["auth"])
api_router.include_router(programmes.router, tags=["programmes"])
api_router.include_router(content.router, tags=["content"])
api_router.include_router(progress.router, tags=["progress"])
api_router.include_router(journal.router, tags=["journal"])
api_router.include_router(analytics.router, tags=["analytics"])
api_router.include_router(milestones.router, tags=["milestones"])
api_router.include_router(sync.router, tags=["sync"])
api_router.include_router(data.router, tags=["data"])
