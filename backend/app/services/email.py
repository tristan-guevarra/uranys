"""
URANYS Email Service — Production email delivery with Jinja2 templates.
"""
import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import Dict, Optional
from datetime import datetime

from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.core.config import settings

logger = logging.getLogger(__name__)

# template engine
TEMPLATE_DIR = Path(__file__).parent.parent / "templates"
jinja_env = Environment(
    loader=FileSystemLoader(str(TEMPLATE_DIR)),
    autoescape=select_autoescape(["html"]),
)


def render_template(template_name: str, context: Dict) -> str:
    """Render a Jinja2 email template with given context."""
    context.setdefault("year", datetime.now().year)
    context.setdefault("unsubscribe_url", f"{settings.FRONTEND_URL}/settings/notifications")
    context.setdefault("dashboard_url", f"{settings.FRONTEND_URL}/dashboard/overview")
    template = jinja_env.get_template(template_name)
    return template.render(**context)


async def send_email(to: str, subject: str, html_body: str, from_name: str = "URANYS") -> bool:
    """Send an email via SMTP. Returns True on success."""
    if not settings.SMTP_HOST:
        logger.info(f"[EMAIL-DRY-RUN] To: {to} | Subject: {subject}")
        return True

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{from_name} <{settings.SMTP_FROM or 'noreply@uranys.io'}>"
        msg["To"] = to

        # plain text fallback
        text_part = MIMEText("Please view this email in an HTML-capable client.", "plain")
        html_part = MIMEText(html_body, "html")
        msg.attach(text_part)
        msg.attach(html_part)

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT or 587) as server:
            server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(msg["From"], [to], msg.as_string())

        logger.info(f"[EMAIL] Sent to {to}: {subject}")
        return True
    except Exception as e:
        logger.error(f"[EMAIL-ERROR] Failed to send to {to}: {e}")
        return False


# pre-built email senders

async def send_welcome_email(to: str, first_name: str):
    html = render_template("email/welcome.html", {"first_name": first_name})
    return await send_email(to, "Welcome to URANYS 🚀", html)


async def send_churn_alert_email(to: str, customer_name: str, risk_score: int, mrr: float, factors: Dict):
    html = render_template("email/churn_alert.html", {
        "customer_name": customer_name,
        "risk_score": risk_score,
        "mrr": f"{mrr:,.0f}",
        "factors": factors,
    })
    return await send_email(to, f"⚠️ High Churn Risk: {customer_name}", html)


async def send_payment_failure_email(to: str, failure_count: int, total_amount: float, recoverable: float):
    html = render_template("email/payment_failure.html", {
        "failure_count": failure_count,
        "total_amount": f"{total_amount:,.0f}",
        "recoverable": f"{recoverable:,.0f}",
    })
    return await send_email(to, f"💳 {failure_count} Payment Failures Detected", html)


async def send_weekly_digest(to: str, org_name: str, metrics: Dict):
    html = render_template("email/weekly_digest.html", {
        "org_name": org_name,
        "mrr": f"{metrics.get('mrr', 0):,.0f}",
        "health_grade": metrics.get("health_grade", "B"),
        "at_risk": metrics.get("at_risk", 0),
        "expansion": f"{metrics.get('expansion', 0):,.0f}",
        "recovery": f"{metrics.get('recovery', 0):,.0f}",
        "new_alerts": metrics.get("new_alerts", 0),
    })
    return await send_email(to, f"📊 Weekly Revenue Digest — {org_name}", html)
