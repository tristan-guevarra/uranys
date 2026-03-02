"""
URANYS — Unit Tests for ML Engine v2.0
Complete coverage for all scoring models.
"""
import pytest
import numpy as np
from app.ml.engine import (
    ChurnRiskModel, ExpansionScorer, UnderpricingDetector,
    DiscountAbuseDetector, RenewalRiskScorer, DowngradeDriftDetector,
    RevenueForecaster, PaymentRecoveryAnalyzer, ConcentrationRiskAnalyzer,
    calculate_health_score,
)


# ═══════════════════════════════════════════════════════
#  CHURN RISK MODEL
# ═══════════════════════════════════════════════════════

class TestChurnRiskModel:
    def setup_method(self):
        self.model = ChurnRiskModel()

    def test_healthy_customer_low_risk(self):
        pred = self.model.predict({
            "login_frequency": 25,
            "usage_drop_pct": 0,
            "payment_failure_rate": 0,
            "tenure_months": 24,
            "plan_tier": "enterprise",
            "discount_level": 0,
            "support_ticket_rate": 0,
        })
        assert pred.score < 40
        assert pred.risk_level == "low"
        assert pred.model_version == "2.0"

    def test_at_risk_customer_high_score(self):
        pred = self.model.predict({
            "login_frequency": 1,
            "usage_drop_pct": 80,
            "payment_failure_rate": 0.3,
            "tenure_months": 2,
            "plan_tier": "starter",
            "discount_level": 40,
            "support_ticket_rate": 8,
        })
        assert pred.score >= 60
        assert pred.risk_level in ("high", "critical")

    def test_score_bounded_0_100(self):
        for _ in range(50):
            features = {
                "login_frequency": np.random.randint(0, 50),
                "usage_drop_pct": np.random.randint(0, 100),
                "payment_failure_rate": np.random.random() * 0.5,
                "tenure_months": np.random.randint(1, 48),
                "plan_tier": np.random.choice(["starter", "growth", "enterprise"]),
                "discount_level": np.random.randint(0, 50),
                "support_ticket_rate": np.random.randint(0, 15),
            }
            pred = self.model.predict(features)
            assert 0 <= pred.score <= 100

    def test_factors_sum_to_100(self):
        pred = self.model.predict({
            "login_frequency": 10, "usage_drop_pct": 30,
            "payment_failure_rate": 0.1, "tenure_months": 12,
            "plan_tier": "growth", "discount_level": 15, "support_ticket_rate": 3,
        })
        total = sum(pred.factors.values())
        assert abs(total - 100) < 1  # Allow rounding error

    def test_risk_levels_ordered(self):
        low = self.model.predict({"login_frequency": 30, "usage_drop_pct": 0, "payment_failure_rate": 0, "tenure_months": 36, "plan_tier": "enterprise", "discount_level": 0, "support_ticket_rate": 0})
        high = self.model.predict({"login_frequency": 1, "usage_drop_pct": 90, "payment_failure_rate": 0.4, "tenure_months": 1, "plan_tier": "free", "discount_level": 45, "support_ticket_rate": 10})
        assert low.score < high.score

    def test_default_values(self):
        pred = self.model.predict({})
        assert 0 <= pred.score <= 100
        assert pred.risk_level in ("low", "medium", "high", "critical")

    def test_confidence_range(self):
        pred = self.model.predict({"login_frequency": 15, "tenure_months": 12})
        assert 0 < pred.confidence < 1


# ═══════════════════════════════════════════════════════
#  EXPANSION SCORER
# ═══════════════════════════════════════════════════════

class TestExpansionScorer:
    def setup_method(self):
        self.scorer = ExpansionScorer()

    def test_high_usage_high_probability(self):
        result = self.scorer.score({
            "usage_percent": 95, "team_size": 30, "login_count_30d": 35,
            "tenure_months": 18, "plan_tier": "growth", "nps_score": 9,
        })
        assert result.upsell_probability > 0.6
        assert result.revenue_delta > 0

    def test_low_usage_low_probability(self):
        result = self.scorer.score({
            "usage_percent": 20, "team_size": 2, "login_count_30d": 3,
            "tenure_months": 1, "plan_tier": "growth",
        })
        assert result.upsell_probability < 0.4

    def test_suggested_plan_is_upgrade(self):
        result = self.scorer.score({"plan_tier": "starter", "usage_percent": 80})
        assert result.suggested_plan != "Starter"

    def test_probability_bounded(self):
        result = self.scorer.score({"usage_percent": 200, "team_size": 1000})
        assert 0 <= result.upsell_probability <= 1

    def test_revenue_delta_positive(self):
        result = self.scorer.score({"plan_tier": "growth", "usage_percent": 90})
        assert result.revenue_delta >= 0


# ═══════════════════════════════════════════════════════
#  UNDERPRICING DETECTOR
# ═══════════════════════════════════════════════════════

class TestUnderpricingDetector:
    def setup_method(self):
        self.detector = UnderpricingDetector()

    def test_underpriced_account(self):
        result = self.detector.detect(50, [100, 120, 110, 130, 90, 105])
        assert result.is_underpriced
        assert result.estimated_delta > 0
        assert result.price_gap_pct > 0

    def test_fairly_priced_account(self):
        result = self.detector.detect(100, [100, 120, 110, 90, 105])
        assert not result.is_underpriced
        assert result.estimated_delta == 0

    def test_empty_peers(self):
        result = self.detector.detect(100, [])
        assert not result.is_underpriced
        assert result.confidence == 0

    def test_few_peers_low_confidence(self):
        result = self.detector.detect(50, [100, 110, 120])
        assert result.confidence < 0.5


# ═══════════════════════════════════════════════════════
#  DISCOUNT ABUSE DETECTOR
# ═══════════════════════════════════════════════════════

class TestDiscountAbuseDetector:
    def setup_method(self):
        self.detector = DiscountAbuseDetector()

    def test_excessive_discount(self):
        result = self.detector.detect({"discount_pct": 45, "mrr": 200, "months_with_discount": 12})
        assert result.is_abusive
        assert result.severity in ("medium", "high")
        assert len(result.signals) > 0

    def test_normal_discount(self):
        result = self.detector.detect({"discount_pct": 10, "mrr": 100, "months_with_discount": 2})
        assert not result.is_abusive
        assert result.severity == "low"

    def test_high_mrr_with_discount(self):
        result = self.detector.detect({"discount_pct": 25, "mrr": 800, "months_with_discount": 3})
        assert result.is_abusive
        assert result.revenue_impact > 0

    def test_zero_discount(self):
        result = self.detector.detect({"discount_pct": 0, "mrr": 500})
        assert not result.is_abusive
        assert result.revenue_impact == 0


# ═══════════════════════════════════════════════════════
#  RENEWAL RISK SCORER
# ═══════════════════════════════════════════════════════

class TestRenewalRiskScorer:
    def setup_method(self):
        self.scorer = RenewalRiskScorer()

    def test_imminent_risky_renewal(self):
        result = self.scorer.score({
            "days_until_renewal": 15, "churn_score": 75, "usage_trend_pct": -30,
            "nps_score": 3, "open_support_tickets": 5, "failed_payments_90d": 2,
        })
        assert result.risk_score >= 60
        assert result.risk_level in ("high", "critical")

    def test_safe_distant_renewal(self):
        result = self.scorer.score({
            "days_until_renewal": 300, "churn_score": 10, "usage_trend_pct": 10,
            "nps_score": 9, "open_support_tickets": 0, "failed_payments_90d": 0,
        })
        assert result.risk_score < 40
        assert result.risk_level == "low"

    def test_has_recommended_action(self):
        result = self.scorer.score({"days_until_renewal": 30, "churn_score": 60})
        assert len(result.recommended_action) > 0


# ═══════════════════════════════════════════════════════
#  DOWNGRADE DRIFT DETECTOR
# ═══════════════════════════════════════════════════════

class TestDowngradeDriftDetector:
    def setup_method(self):
        self.detector = DowngradeDriftDetector()

    def test_clear_drift_signals(self):
        result = self.detector.detect({
            "usage_trend_pct": -40, "feature_adoption_pct": 20,
            "seat_utilization_pct": 30, "api_usage_trend_pct": -25, "mrr": 300,
        })
        assert result.drift_detected
        assert result.drift_score >= 50
        assert len(result.signals) >= 3

    def test_healthy_account_no_drift(self):
        result = self.detector.detect({
            "usage_trend_pct": 10, "feature_adoption_pct": 80,
            "seat_utilization_pct": 90, "api_usage_trend_pct": 5, "mrr": 300,
        })
        assert not result.drift_detected
        assert result.drift_score < 30

    def test_estimated_loss_bounded(self):
        result = self.detector.detect({"mrr": 500, "usage_trend_pct": -50, "feature_adoption_pct": 10})
        assert result.estimated_revenue_loss <= 500 * 0.5


# ═══════════════════════════════════════════════════════
#  REVENUE FORECASTER
# ═══════════════════════════════════════════════════════

class TestRevenueForecaster:
    def setup_method(self):
        self.forecaster = RevenueForecaster()

    def test_basic_uptrend(self):
        historical = [10000, 11000, 12000, 13000, 14000, 15000]
        results = self.forecaster.forecast(historical, months_ahead=3)
        assert len(results) == 3
        assert results[0].predicted_mrr > 15000  # Should continue upward

    def test_confidence_decreases_over_time(self):
        historical = [10000, 11000, 12000, 13000]
        results = self.forecaster.forecast(historical, months_ahead=3)
        assert results[0].confidence >= results[2].confidence

    def test_bands_widen_over_time(self):
        historical = [10000, 10500, 11000, 11500]
        results = self.forecaster.forecast(historical, months_ahead=3)
        band0 = results[0].upper_bound - results[0].lower_bound
        band2 = results[2].upper_bound - results[2].lower_bound
        assert band2 >= band0

    def test_insufficient_data(self):
        results = self.forecaster.forecast([10000])
        assert len(results) == 0

    def test_predicted_mrr_non_negative(self):
        historical = [5000, 4000, 3000, 2000, 1000]
        results = self.forecaster.forecast(historical, months_ahead=3)
        for r in results:
            assert r.predicted_mrr >= 0
            assert r.lower_bound >= 0


# ═══════════════════════════════════════════════════════
#  PAYMENT RECOVERY ANALYZER
# ═══════════════════════════════════════════════════════

class TestPaymentRecoveryAnalyzer:
    def setup_method(self):
        self.analyzer = PaymentRecoveryAnalyzer()

    def test_clusters_by_failure_code(self):
        payments = [
            {"failure_code": "card_declined", "amount": 100},
            {"failure_code": "card_declined", "amount": 200},
            {"failure_code": "expired_card", "amount": 150},
        ]
        results = self.analyzer.analyze(payments)
        assert len(results) == 2
        codes = [r.failure_code for r in results]
        assert "card_declined" in codes
        assert "expired_card" in codes

    def test_recovery_rates_bounded(self):
        payments = [{"failure_code": "processing_error", "amount": 500}]
        results = self.analyzer.analyze(payments)
        for r in results:
            assert 0 <= r.recovery_rate <= 1

    def test_empty_payments(self):
        results = self.analyzer.analyze([])
        assert len(results) == 0


# ═══════════════════════════════════════════════════════
#  CONCENTRATION RISK ANALYZER
# ═══════════════════════════════════════════════════════

class TestConcentrationRiskAnalyzer:
    def setup_method(self):
        self.analyzer = ConcentrationRiskAnalyzer()

    def test_highly_concentrated(self):
        revenues = [10000, 100, 100, 100, 100]
        result = self.analyzer.analyze(revenues)
        assert result.risk_level in ("high", "critical")
        assert result.top5_pct > 90
        assert len(result.warnings) > 0

    def test_well_diversified(self):
        revenues = [100] * 50
        result = self.analyzer.analyze(revenues)
        assert result.risk_level == "low"
        assert result.hhi_index < 1500

    def test_empty_revenues(self):
        result = self.analyzer.analyze([])
        assert result.risk_level == "low"
        assert result.hhi_index == 0

    def test_hhi_single_customer(self):
        result = self.analyzer.analyze([10000])
        assert result.hhi_index == 10000


# ═══════════════════════════════════════════════════════
#  HEALTH SCORE
# ═══════════════════════════════════════════════════════

class TestHealthScore:
    def test_excellent_metrics(self):
        score, grade, breakdown = calculate_health_score({
            "at_risk_pct": 2, "mrr_growth_pct": 15,
            "net_revenue_retention": 120, "concentration_index": 10,
            "failed_payment_pct": 1,
        })
        assert score >= 80
        assert grade in ("A+", "A")

    def test_poor_metrics(self):
        score, grade, breakdown = calculate_health_score({
            "at_risk_pct": 60, "mrr_growth_pct": -10,
            "net_revenue_retention": 75, "concentration_index": 70,
            "failed_payment_pct": 12,
        })
        assert score < 50
        assert grade in ("D", "F")

    def test_breakdown_has_all_keys(self):
        _, _, breakdown = calculate_health_score({})
        assert "risk_ratio" in breakdown
        assert "growth" in breakdown
        assert "retention" in breakdown
        assert "diversification" in breakdown
        assert "payment_health" in breakdown

    def test_score_bounded(self):
        for _ in range(20):
            score, _, _ = calculate_health_score({
                "at_risk_pct": np.random.randint(0, 100),
                "mrr_growth_pct": np.random.randint(-20, 30),
                "net_revenue_retention": np.random.randint(60, 140),
                "concentration_index": np.random.randint(0, 100),
                "failed_payment_pct": np.random.randint(0, 20),
            })
            assert 0 <= score <= 100
