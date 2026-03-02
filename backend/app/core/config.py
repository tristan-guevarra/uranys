from pydantic_settings import BaseSettings
from typing import Optional
import os


class Settings(BaseSettings):
    # App
    APP_NAME: str = "URANYS"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True
    BACKEND_URL: str = "http://localhost:8000"
    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: str = "http://localhost:3000"

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://uranys:uranys_secret_2024@localhost:5432/uranys"
    DATABASE_URL_SYNC: str = "postgresql://uranys:uranys_secret_2024@localhost:5432/uranys"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # Auth
    JWT_SECRET_KEY: str = "uranys-super-secret-jwt-key-change-in-production-2024"
    JWT_REFRESH_SECRET_KEY: str = "uranys-refresh-secret-key-change-in-production-2024"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Stripe
    STRIPE_SECRET_KEY: str = "sk_test_xxxxx"
    STRIPE_PUBLISHABLE_KEY: str = "pk_test_xxxxx"
    STRIPE_WEBHOOK_SECRET: str = "whsec_xxxxx"
    STRIPE_STARTER_PRICE_ID: str = "price_starter"
    STRIPE_GROWTH_PRICE_ID: str = "price_growth"
    STRIPE_SCALE_PRICE_ID: str = "price_scale"

    # Stripe Connect
    STRIPE_CONNECT_CLIENT_ID: str = "ca_xxxxx"
    STRIPE_CONNECT_REDIRECT_URI: str = "http://localhost:8000/api/v1/integrations/stripe/callback"

    # Email
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = "noreply@uranys.io"
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "URANYS <noreply@uranys.io>"

    # Slack
    SLACK_WEBHOOK_URL: str = ""

    # ML
    MODEL_RETRAIN_INTERVAL_HOURS: int = 24
    CHURN_RISK_THRESHOLD_HIGH: int = 70
    CHURN_RISK_THRESHOLD_MEDIUM: int = 40

    # Rate Limiting
    RATE_LIMIT_PER_MINUTE: int = 60
    RATE_LIMIT_AI_PER_MINUTE: int = 20

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"


settings = Settings()
