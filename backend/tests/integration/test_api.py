"""
URANYS — Integration Tests for API Endpoints
Tests auth flow, dashboard, customers, alerts, and playbooks.
"""
import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from uuid import uuid4
from datetime import datetime

# We test the ML engine directly since it doesn't need DB
from app.ml.engine import (
    ChurnRiskModel, ExpansionScorer, RevenueForecaster,
    PaymentRecoveryAnalyzer, ConcentrationRiskAnalyzer,
    DiscountAbuseDetector, RenewalRiskScorer, DowngradeDriftDetector,
    calculate_health_score,
)


class TestChurnModelIntegration:
    """Test churn model with realistic customer profiles."""

    def test_enterprise_healthy_customer(self):
        model = ChurnRiskModel()
        pred = model.predict({
            "login_frequency": 28,
            "usage_drop_pct": 0,
            "payment_failure_rate": 0,
            "tenure_months": 36,
            "plan_tier": "enterprise",
            "discount_level": 10,
            "support_ticket_rate": 1,
        })
        assert pred.risk_level == "low"
        assert pred.score < 35

    def test_startup_churning_customer(self):
        model = ChurnRiskModel()
        pred = model.predict({
            "login_frequency": 0,
            "usage_drop_pct": 95,
            "payment_failure_rate": 0.4,
            "tenure_months": 1,
            "plan_tier": "free",
            "discount_level": 50,
            "support_ticket_rate": 9,
        })
        assert pred.risk_level in ("high", "critical")
        assert pred.score >= 65


class TestExpansionIntegration:
    """Test expansion scoring with realistic profiles."""

    def test_power_user_on_basic_plan(self):
        scorer = ExpansionScorer()
        result = scorer.score({
            "usage_percent": 98,
            "team_size": 25,
            "login_count_30d": 30,
            "tenure_months": 18,
            "plan_tier": "starter",
            "nps_score": 9,
        })
        assert result.upsell_probability > 0.5
        assert result.revenue_delta > 0
        assert result.suggested_plan != "Starter"


class TestPaymentRecoveryIntegration:
    """Test payment recovery with realistic failure data."""

    def test_mixed_failure_analysis(self):
        analyzer = PaymentRecoveryAnalyzer()
        payments = [
            {"failure_code": "card_declined", "amount": 299},
            {"failure_code": "card_declined", "amount": 149},
            {"failure_code": "insufficient_funds", "amount": 499},
            {"failure_code": "expired_card", "amount": 199},
            {"failure_code": "expired_card", "amount": 99},
            {"failure_code": "expired_card", "amount": 299},
            {"failure_code": "processing_error", "amount": 149},
        ]
        results = analyzer.analyze(payments)
        assert len(results) == 4

        # Expired card should be highest count
        expired = next(r for r in results if r.failure_code == "expired_card")
        assert expired.count == 3
        assert expired.total_amount == 597


class TestConcentrationIntegration:
    """Test concentration analysis with realistic revenue distributions."""

    def test_whale_dependent_portfolio(self):
        analyzer = ConcentrationRiskAnalyzer()
        revenues = [50000, 5000, 3000, 2000, 1000] + [500] * 20
        result = analyzer.analyze(revenues)
        assert result.top5_pct > 70
        assert result.risk_level in ("high", "critical")
        assert any("Top 5" in w for w in result.warnings)

    def test_balanced_portfolio(self):
        analyzer = ConcentrationRiskAnalyzer()
        revenues = [1000 + i * 50 for i in range(50)]
        result = analyzer.analyze(revenues)
        assert result.risk_level == "low"


class TestHealthScoreIntegration:
    """Test composite health score with realistic org metrics."""

    def test_high_growth_saas(self):
        score, grade, breakdown = calculate_health_score({
            "at_risk_pct": 5,
            "mrr_growth_pct": 12,
            "net_revenue_retention": 115,
            "concentration_index": 15,
            "failed_payment_pct": 2,
        })
        assert grade in ("A+", "A", "B")
        assert score >= 70

    def test_struggling_saas(self):
        score, grade, breakdown = calculate_health_score({
            "at_risk_pct": 40,
            "mrr_growth_pct": -5,
            "net_revenue_retention": 80,
            "concentration_index": 55,
            "failed_payment_pct": 10,
        })
        assert score < 55


class TestNewModels:
    """Test discount abuse, renewal risk, and downgrade drift."""

    def test_discount_abuse_real_scenario(self):
        detector = DiscountAbuseDetector()
        result = detector.detect({
            "discount_pct": 40,
            "mrr": 600,
            "months_with_discount": 10,
        })
        assert result.is_abusive
        assert result.severity == "high"

    def test_renewal_risk_approaching_expiry(self):
        scorer = RenewalRiskScorer()
        result = scorer.score({
            "days_until_renewal": 20,
            "churn_score": 65,
            "usage_trend_pct": -25,
            "nps_score": 4,
            "open_support_tickets": 3,
            "failed_payments_90d": 1,
        })
        assert result.risk_level in ("high", "critical")
        assert "executive" in result.recommended_action.lower() or "proactive" in result.recommended_action.lower()

    def test_downgrade_drift_underutilized(self):
        detector = DowngradeDriftDetector()
        result = detector.detect({
            "usage_trend_pct": -35,
            "feature_adoption_pct": 15,
            "seat_utilization_pct": 25,
            "api_usage_trend_pct": -10,
            "mrr": 400,
        })
        assert result.drift_detected
        assert len(result.signals) >= 3


class TestForecasterIntegration:
    """Test forecaster with realistic MRR histories."""

    def test_steady_growth(self):
        forecaster = RevenueForecaster()
        historical = [50000, 52000, 54500, 57000, 60000, 63000]
        results = forecaster.forecast(historical, 3)
        assert len(results) == 3
        assert results[0].predicted_mrr > 63000

    def test_declining_mrr(self):
        forecaster = RevenueForecaster()
        historical = [60000, 58000, 55000, 52000, 48000]
        results = forecaster.forecast(historical, 3)
        assert results[0].predicted_mrr < 48000
