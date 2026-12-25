import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

log = logging.getLogger("pyjourney")


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(LookupError)
    def not_found(_: Request, exc: LookupError) -> JSONResponse:
        return JSONResponse({"detail": "Not found"}, status_code=404)

    @app.exception_handler(IntegrityError)
    def conflict(_: Request, exc: IntegrityError) -> JSONResponse:
        return JSONResponse({"detail": "Conflicts with existing data"}, status_code=409)

    @app.exception_handler(SQLAlchemyError)
    def database(_: Request, exc: SQLAlchemyError) -> JSONResponse:
        log.error("Database error", exc_info=exc)
        return JSONResponse({"detail": "Database error"}, status_code=500)
