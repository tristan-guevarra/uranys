"""
URANYS — Unit Tests for Services
"""
import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from pathlib import Path


class TestEmailService:
    """Test email template rendering and delivery."""

    def test_template_directory_exists(self):
        tmpl_dir = Path(__file__).parent.parent.parent / "app" / "templates" / "email"
        assert tmpl_dir.exists()

    def test_template_files_exist(self):
        tmpl_dir = Path(__file__).parent.parent.parent / "app" / "templates" / "email"
        for name in ["base.html", "churn_alert.html", "payment_failure.html", "weekly_digest.html", "welcome.html"]:
            assert (tmpl_dir / name).exists(), f"Missing template: {name}"

    def test_render_template(self):
        from app.services.email import render_template
        html = render_template("email/welcome.html", {"first_name": "Test"})
        assert "Test" in html
        assert "URANYS" in html

    def test_render_churn_alert(self):
        from app.services.email import render_template
        html = render_template("email/churn_alert.html", {
            "customer_name": "Acme Corp",
            "risk_score": 85,
            "mrr": "1,200",
            "factors": {"usage_drop": 40, "payment_failures": 30, "low_engagement": 30},
        })
        assert "Acme Corp" in html
        assert "85" in html

    def test_render_weekly_digest(self):
        from app.services.email import render_template
        html = render_template("email/weekly_digest.html", {
            "org_name": "TestOrg",
            "mrr": "50,000",
            "health_grade": "A",
            "at_risk": 5,
            "expansion": "12,000",
            "recovery": "3,500",
            "new_alerts": 8,
        })
        assert "TestOrg" in html
        assert "50,000" in html


class TestSlackService:
    """Test Slack notification service."""

    def test_import(self):
        from app.services.slack import SlackService
        assert hasattr(SlackService, "send_webhook")

    def test_format_methods_exist(self):
        from app.services.slack import SlackService
        assert hasattr(SlackService, "churn_risk_blocks")
        assert hasattr(SlackService, "payment_failure_blocks")
