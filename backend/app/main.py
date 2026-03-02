"""URANYS - Revenue Leakage Intelligence Platform"""
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import structlog
import time

from app.core.config import settings
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.dashboard import router as dashboard_router
from app.api.v1.endpoints.customers import router as customers_router
from app.api.v1.endpoints.routes import (
    alerts_router, playbooks_router, notifications_router,
    org_router, onboarding_router, integrations_router,
    settings_router, billing_router, audit_router, admin_router
)
from app.api.v1.endpoints.webhooks import router as webhooks_router

logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("URANYS starting up", env=settings.APP_ENV)
    yield
    logger.info("URANYS shutting down")


app = FastAPI(
    title="URANYS API",
    description="Revenue Leakage Intelligence Platform - See the revenue you're about to lose.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request timing middleware
@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    duration = time.time() - start
    response.headers["X-Process-Time"] = f"{duration:.4f}"
    return response


# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception", error=str(exc), path=request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


# Mount routers
PREFIX = "/api/v1"
app.include_router(auth_router, prefix=PREFIX, tags=["Authentication"])
app.include_router(dashboard_router, prefix=PREFIX, tags=["Dashboard"])
app.include_router(customers_router, prefix=PREFIX, tags=["Customers"])
app.include_router(alerts_router, prefix=PREFIX, tags=["Alerts"])
app.include_router(playbooks_router, prefix=PREFIX, tags=["Playbooks"])
app.include_router(notifications_router, prefix=PREFIX, tags=["Notifications"])
app.include_router(org_router, prefix=PREFIX, tags=["Organization"])
app.include_router(onboarding_router, prefix=PREFIX, tags=["Onboarding"])
app.include_router(integrations_router, prefix=PREFIX, tags=["Integrations"])
app.include_router(settings_router, prefix=PREFIX, tags=["Settings"])
app.include_router(billing_router, prefix=PREFIX, tags=["Billing"])
app.include_router(audit_router, prefix=PREFIX, tags=["Audit"])
app.include_router(admin_router, prefix=PREFIX, tags=["Admin"])
app.include_router(webhooks_router, prefix=PREFIX, tags=["Webhooks"])


@app.get("/health", tags=["System"])
async def health_check():
    return {"status": "healthy", "app": "URANYS", "service": "uranys-api", "version": "1.0.0"}


@app.get("/", tags=["System"])
async def root():
    return {
        "name": "URANYS API",
        "tagline": "Revenue Leakage Intelligence",
        "version": "1.0.0",
        "docs": "/api/docs",
    }
