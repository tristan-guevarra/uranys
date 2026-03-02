from celery import Celery
from celery.schedules import crontab
from datetime import datetime, timezone
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

celery_app = Celery(
    "uranys",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=3600,
    task_soft_time_limit=3000,
    worker_prefetch_multiplier=1,
    worker_max_tasks_per_child=100,
)

# Scheduled tasks
celery_app.conf.beat_schedule = {
    "daily-stripe-sync": {
        "task": "app.workers.tasks.sync_all_stripe_accounts",
        "schedule": crontab(hour=2, minute=0),
    },
    "daily-risk-scoring": {
        "task": "app.workers.tasks.score_all_customers",
        "schedule": crontab(hour=3, minute=0),
    },
    "daily-forecast-generation": {
        "task": "app.workers.tasks.generate_forecasts",
        "schedule": crontab(hour=4, minute=0),
    },
    "hourly-alert-check": {
        "task": "app.workers.tasks.check_alerts",
        "schedule": crontab(minute=0),
    },
    "daily-playbook-execution": {
        "task": "app.workers.tasks.execute_playbooks",
        "schedule": crontab(hour=9, minute=0),
    },
}
