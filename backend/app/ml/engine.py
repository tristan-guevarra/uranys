"""
URANYS Revenue Leakage Intelligence — ML Engine v2.0
----------------------------------------------------
Production-grade scoring models for revenue intelligence.
"""
import numpy as np
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
from datetime import datetime, timedelta
import logging

logger = logging.getLogger(__name__)


# churn risk model - weighted logistic scoring

@dataclass
class ChurnPrediction:
    score: int                  # 0–100
    risk_level: str             # low / medium / high / critical
    factors: Dict[str, float]   # feature name → contribution %
    model_version: str = "2.0"
    confidence: float = 0.0


class ChurnRiskModel:
    """
    Weighted logistic regression-style churn model.
    Features are normalized and weighted; final score mapped to 0–100.
    """
    VERSION = "2.0"
    WEIGHTS = {
        "login_frequency":       -0.25,   # higher login → lower risk
        "usage_drop_pct":         0.30,   # larger drop → higher risk
        "payment_failure_rate":   0.20,
        "tenure_months":         -0.10,   # longer tenure → lower risk
        "plan_tier":             -0.05,   # higher plan → lower risk
        "discount_level":         0.08,   # higher discount → higher risk
        "support_ticket_rate":    0.12,
    }
    PLAN_TIERS = {"free": 0, "starter": 1, "growth": 2, "professional": 3, "enterprise": 4, "scale": 4}

    def predict(self, features: Dict) -> ChurnPrediction:
        normed = self._normalize(features)
        raw = sum(self.WEIGHTS[k] * normed.get(k, 0) for k in self.WEIGHTS)
        score = int(np.clip(self._sigmoid(raw) * 100, 0, 100))
        risk_level = (
            "critical" if score >= 80 else
            "high" if score >= 60 else
            "medium" if score >= 40 else
            "low"
        )
        factors = self._compute_factors(normed)
        confidence = 0.85 - 0.1 * abs(score - 50) / 50
        return ChurnPrediction(score=score, risk_level=risk_level, factors=factors,
                               model_version=self.VERSION, confidence=round(confidence, 2))

    def _normalize(self, f: Dict) -> Dict:
        plan_str = str(f.get("plan_tier", "growth")).lower()
        return {
            "login_frequency":     np.clip(f.get("login_frequency", 10) / 30, 0, 1),
            "usage_drop_pct":      np.clip(f.get("usage_drop_pct", 0) / 100, 0, 1),
            "payment_failure_rate": np.clip(f.get("payment_failure_rate", 0) / 0.5, 0, 1),
            "tenure_months":       np.clip(f.get("tenure_months", 6) / 36, 0, 1),
            "plan_tier":           self.PLAN_TIERS.get(plan_str, 2) / 4,
            "discount_level":      np.clip(f.get("discount_level", 0) / 50, 0, 1),
            "support_ticket_rate": np.clip(f.get("support_ticket_rate", 0) / 10, 0, 1),
        }

    def _compute_factors(self, normed: Dict) -> Dict[str, float]:
        contribs = {}
        for k, w in self.WEIGHTS.items():
            contribs[k] = abs(w * normed.get(k, 0))
        total = max(sum(contribs.values()), 0.001)
        return {k: round(v / total * 100, 1) for k, v in sorted(contribs.items(), key=lambda x: -x[1])}

    @staticmethod
    def _sigmoid(x: float) -> float:
        return 1 / (1 + np.exp(-x * 4))


# expansion opportunity scorer

@dataclass
class ExpansionPrediction:
    upsell_probability: float
    suggested_plan: str
    revenue_delta: float
    factors: Dict[str, float]

PLAN_HIERARCHY = [
    {"name": "Starter",      "price": 49},
    {"name": "Growth",       "price": 149},
    {"name": "Professional", "price": 299},
    {"name": "Scale",        "price": 499},
    {"name": "Enterprise",   "price": 999},
]

class ExpansionScorer:
    def score(self, features: Dict) -> ExpansionPrediction:
        usage_pct = features.get("usage_percent", 50) / 100
        team_size = min(features.get("team_size", 5) / 50, 1)
        login_freq = min(features.get("login_count_30d", 10) / 40, 1)
        tenure = min(features.get("tenure_months", 6) / 24, 1)
        nps = min(max(features.get("nps_score", 7) / 10, 0), 1)

        prob = np.clip(0.3 * usage_pct + 0.25 * team_size + 0.2 * login_freq + 0.15 * tenure + 0.1 * nps, 0, 1)

        current_plan = str(features.get("plan_tier", "growth")).lower()
        current_idx = next((i for i, p in enumerate(PLAN_HIERARCHY) if p["name"].lower() == current_plan), 1)
        next_idx = min(current_idx + 1, len(PLAN_HIERARCHY) - 1)
        suggested = PLAN_HIERARCHY[next_idx]
        current_price = PLAN_HIERARCHY[current_idx]["price"]
        delta = suggested["price"] - current_price

        factors = {
            "usage_capacity": round(usage_pct * 100, 1),
            "team_growth": round(team_size * 100, 1),
            "engagement": round(login_freq * 100, 1),
            "tenure_maturity": round(tenure * 100, 1),
        }
        return ExpansionPrediction(
            upsell_probability=round(prob, 3),
            suggested_plan=suggested["name"],
            revenue_delta=delta,
            factors=factors,
        )


# underpricing detector

@dataclass
class UnderpricingResult:
    is_underpriced: bool
    current_mrr: float
    peer_median_mrr: float
    price_gap_pct: float
    estimated_delta: float
    confidence: float

class UnderpricingDetector:
    def detect(self, target_mrr: float, peer_mrrs: List[float], threshold: float = 0.75) -> UnderpricingResult:
        if not peer_mrrs or len(peer_mrrs) < 3:
            return UnderpricingResult(False, target_mrr, 0, 0, 0, 0)
        median = float(np.median(peer_mrrs))
        ratio = target_mrr / max(median, 1)
        gap_pct = round((1 - ratio) * 100, 1)
        delta = round(median - target_mrr, 2) if ratio < threshold else 0
        confidence = min(len(peer_mrrs) / 20, 1.0)
        return UnderpricingResult(
            is_underpriced=(ratio < threshold),
            current_mrr=target_mrr,
            peer_median_mrr=round(median, 2),
            price_gap_pct=gap_pct,
            estimated_delta=max(delta, 0),
            confidence=round(confidence, 2),
        )


# discount abuse detector

@dataclass
class DiscountAbuseResult:
    is_abusive: bool
    discount_pct: float
    revenue_impact: float
    severity: str          # low / medium / high
    signals: List[str]

class DiscountAbuseDetector:
    """Detects customers with excessive or inappropriate discounts."""

    THRESHOLDS = {
        "excessive_pct": 30,        # > 30% discount is suspicious
        "long_discount_months": 6,  # discount > 6 months without review
        "high_mrr_discount": 20,    # high-MRR accounts with >20% discount
        "mrr_threshold": 500,       # MRR threshold for "high MRR"
    }

    def detect(self, features: Dict) -> DiscountAbuseResult:
        discount = features.get("discount_pct", 0)
        mrr = features.get("mrr", 0)
        months_with_discount = features.get("months_with_discount", 0)
        original_price = mrr / (1 - discount / 100) if discount < 100 else mrr

        signals = []
        severity_score = 0

        if discount > self.THRESHOLDS["excessive_pct"]:
            signals.append(f"Discount of {discount}% exceeds {self.THRESHOLDS['excessive_pct']}% threshold")
            severity_score += 2

        if months_with_discount > self.THRESHOLDS["long_discount_months"]:
            signals.append(f"Discount active for {months_with_discount} months without review")
            severity_score += 1

        if mrr > self.THRESHOLDS["mrr_threshold"] and discount > self.THRESHOLDS["high_mrr_discount"]:
            signals.append(f"High-value account (${mrr}/mo) with {discount}% discount")
            severity_score += 2

        revenue_impact = round(original_price * (discount / 100), 2)
        severity = "high" if severity_score >= 4 else "medium" if severity_score >= 2 else "low"

        return DiscountAbuseResult(
            is_abusive=severity_score >= 2,
            discount_pct=discount,
            revenue_impact=revenue_impact,
            severity=severity,
            signals=signals,
        )


# renewal risk scorer

@dataclass
class RenewalRiskResult:
    risk_score: int           # 0–100
    days_until_renewal: int
    risk_level: str
    factors: Dict[str, float]
    recommended_action: str

class RenewalRiskScorer:
    """Scores renewal risk for accounts approaching contract end."""

    def score(self, features: Dict) -> RenewalRiskResult:
        days_left = features.get("days_until_renewal", 365)
        churn_score = features.get("churn_score", 30)
        usage_trend = features.get("usage_trend_pct", 0)    # negative = declining
        nps = features.get("nps_score", 7)
        support_issues = features.get("open_support_tickets", 0)
        payment_issues = features.get("failed_payments_90d", 0)

        # urgency multiplier based on time to renewal
        urgency = np.clip(1 - days_left / 180, 0, 1) if days_left < 180 else 0

        base_risk = (
            churn_score * 0.35 +
            max(-usage_trend, 0) * 0.8 +
            (10 - nps) * 5 +
            support_issues * 8 +
            payment_issues * 12
        )

        final_score = int(np.clip(base_risk * (0.5 + urgency * 0.8), 0, 100))

        risk_level = (
            "critical" if final_score >= 80 else
            "high" if final_score >= 60 else
            "medium" if final_score >= 40 else
            "low"
        )

        if final_score >= 80:
            action = "Immediate executive escalation — schedule renewal meeting this week"
        elif final_score >= 60:
            action = "Proactive outreach — demonstrate value, address concerns"
        elif final_score >= 40:
            action = "Schedule business review — reinforce ROI and roadmap"
        else:
            action = "Standard renewal process — send renewal notice"

        factors = {
            "churn_correlation": round(churn_score * 0.35, 1),
            "usage_decline": round(max(-usage_trend, 0) * 0.8, 1),
            "satisfaction": round((10 - nps) * 5, 1),
            "support_burden": round(support_issues * 8, 1),
            "payment_reliability": round(payment_issues * 12, 1),
            "renewal_urgency": round(urgency * 100, 1),
        }

        return RenewalRiskResult(
            risk_score=final_score,
            days_until_renewal=days_left,
            risk_level=risk_level,
            factors=factors,
            recommended_action=action,
        )


# downgrade drift detector

@dataclass
class DowngradeDriftResult:
    drift_detected: bool
    drift_score: int         # 0–100
    signals: List[str]
    estimated_revenue_loss: float
    recommended_action: str

class DowngradeDriftDetector:
    """Detects accounts showing signs of potential downgrade."""

    def detect(self, features: Dict) -> DowngradeDriftResult:
        usage_trend = features.get("usage_trend_pct", 0)
        feature_adoption = features.get("feature_adoption_pct", 50)
        seat_utilization = features.get("seat_utilization_pct", 80)
        api_usage_trend = features.get("api_usage_trend_pct", 0)
        mrr = features.get("mrr", 100)

        signals = []
        score = 0

        if usage_trend < -15:
            signals.append(f"Usage declining {abs(usage_trend):.0f}% over 30 days")
            score += min(abs(usage_trend), 40)

        if feature_adoption < 30:
            signals.append(f"Only {feature_adoption:.0f}% of plan features used")
            score += int((100 - feature_adoption) * 0.3)

        if seat_utilization < 50:
            signals.append(f"Seat utilization at {seat_utilization:.0f}% — overpaying for capacity")
            score += int((100 - seat_utilization) * 0.25)

        if api_usage_trend < -20:
            signals.append(f"API usage dropped {abs(api_usage_trend):.0f}%")
            score += min(abs(api_usage_trend), 20)

        score = min(score, 100)
        estimated_loss = mrr * min(score / 100, 0.5)  # Conservative: max 50% revenue at risk

        if score >= 70:
            action = "Urgent: Schedule success call, demonstrate unused premium features"
        elif score >= 40:
            action = "Proactive: Send feature adoption guide, offer training session"
        else:
            action = "Monitor: Track usage trends over next 30 days"

        return DowngradeDriftResult(
            drift_detected=score >= 30,
            drift_score=score,
            signals=signals,
            estimated_revenue_loss=round(estimated_loss, 2),
            recommended_action=action,
        )


# revenue forecaster

@dataclass
class ForecastResult:
    month: str
    predicted_mrr: float
    lower_bound: float
    upper_bound: float
    confidence: float

class RevenueForecaster:
    """Linear regression based MRR forecaster with confidence intervals."""

    def forecast(self, historical_mrr: List[float], months_ahead: int = 3) -> List[ForecastResult]:
        if len(historical_mrr) < 2:
            return []

        x = np.arange(len(historical_mrr))
        coeffs = np.polyfit(x, historical_mrr, 1)
        slope, intercept = coeffs
        residuals = np.array(historical_mrr) - (slope * x + intercept)
        std_err = float(np.std(residuals))

        results = []
        for i in range(1, months_ahead + 1):
            idx = len(historical_mrr) - 1 + i
            predicted = slope * idx + intercept
            confidence = max(0.95 - i * 0.05, 0.7)
            margin = std_err * (1 + i * 0.3) * 1.96

            month_num = (datetime.now().month + i - 1) % 12 + 1
            year = datetime.now().year + (datetime.now().month + i - 1) // 12
            month_label = f"{year}-{month_num:02d}"

            results.append(ForecastResult(
                month=month_label,
                predicted_mrr=round(max(predicted, 0), 2),
                lower_bound=round(max(predicted - margin, 0), 2),
                upper_bound=round(predicted + margin, 2),
                confidence=round(confidence, 2),
            ))
        return results


# payment recovery analyzer

@dataclass
class RecoveryStrategy:
    failure_code: str
    count: int
    total_amount: float
    recovery_rate: float
    suggested_strategy: str

class PaymentRecoveryAnalyzer:
    """Clusters failed payments by failure code and suggests recovery strategies."""

    STRATEGIES = {
        "card_declined":          ("Smart retry in 48h with updated dunning email", 0.45),
        "insufficient_funds":     ("Retry in 3-5 days, suggest smaller payment plan", 0.55),
        "expired_card":           ("Immediate card update request via email + in-app", 0.65),
        "processing_error":       ("Immediate retry — likely transient issue", 0.80),
        "authentication_required": ("Send 3DS authentication link to customer", 0.60),
        "do_not_honor":           ("Escalate to customer — bank issue requires their action", 0.25),
        "fraudulent":             ("Review account — potential unauthorized charge", 0.10),
        "generic_decline":        ("Retry after 24h with alternative payment method prompt", 0.40),
    }

    def analyze(self, failed_payments: List[Dict]) -> List[RecoveryStrategy]:
        clusters: Dict[str, List] = {}
        for p in failed_payments:
            code = p.get("failure_code", "generic_decline")
            clusters.setdefault(code, []).append(p)

        results = []
        for code, payments in sorted(clusters.items(), key=lambda x: -len(x[1])):
            strategy, rate = self.STRATEGIES.get(code, ("Manual review recommended", 0.30))
            total_amount = sum(p.get("amount", 0) for p in payments)
            results.append(RecoveryStrategy(
                failure_code=code,
                count=len(payments),
                total_amount=round(total_amount, 2),
                recovery_rate=rate,
                suggested_strategy=strategy,
            ))
        return results


# concentration risk analyzer

@dataclass
class ConcentrationRiskResult:
    hhi_index: float           # Herfindahl–Hirschman Index
    top5_pct: float
    top10_pct: float
    risk_level: str
    fragility_index: float
    warnings: List[str]

class ConcentrationRiskAnalyzer:
    """Analyzes revenue concentration using HHI and top-N metrics."""

    def analyze(self, customer_revenues: List[float]) -> ConcentrationRiskResult:
        if not customer_revenues:
            return ConcentrationRiskResult(0, 0, 0, "low", 0, [])

        total = sum(customer_revenues)
        if total == 0:
            return ConcentrationRiskResult(0, 0, 0, "low", 0, [])

        shares = [r / total for r in customer_revenues]
        hhi = sum(s ** 2 for s in shares) * 10000

        sorted_rev = sorted(customer_revenues, reverse=True)
        top5_rev = sum(sorted_rev[:5])
        top10_rev = sum(sorted_rev[:10])
        top5_pct = round(top5_rev / total * 100, 1)
        top10_pct = round(top10_rev / total * 100, 1)

        fragility = round(hhi / 100, 1)  # Simplified fragility index

        warnings = []
        if top5_pct > 50:
            warnings.append(f"Top 5 customers represent {top5_pct}% of revenue — high dependency risk")
        if hhi > 2500:
            warnings.append("HHI > 2500 indicates highly concentrated revenue base")
        if sorted_rev[0] / total > 0.2:
            pct = round(sorted_rev[0] / total * 100, 1)
            warnings.append(f"Largest customer is {pct}% of revenue — single point of failure")

        risk_level = "critical" if hhi > 4000 else "high" if hhi > 2500 else "medium" if hhi > 1500 else "low"

        return ConcentrationRiskResult(
            hhi_index=round(hhi, 1),
            top5_pct=top5_pct,
            top10_pct=top10_pct,
            risk_level=risk_level,
            fragility_index=fragility,
            warnings=warnings,
        )


# composite health score

def calculate_health_score(metrics: Dict) -> Tuple[int, str, Dict[str, int]]:
    """
    Composite organizational health score.
    Returns (score 0-100, letter grade, breakdown dict).
    """
    risk_ratio = 1 - np.clip(metrics.get("at_risk_pct", 10) / 100, 0, 1)
    growth_ratio = np.clip(metrics.get("mrr_growth_pct", 5) / 20, -1, 1) * 0.5 + 0.5
    nrr = np.clip((metrics.get("net_revenue_retention", 100) - 70) / 60, 0, 1)
    conc_inv = 1 - np.clip(metrics.get("concentration_index", 20) / 80, 0, 1)
    payment_health = 1 - np.clip(metrics.get("failed_payment_pct", 3) / 15, 0, 1)

    weights = {"risk_ratio": 0.30, "growth": 0.25, "retention": 0.20, "diversification": 0.15, "payment_health": 0.10}
    components = {
        "risk_ratio": risk_ratio,
        "growth": growth_ratio,
        "retention": nrr,
        "diversification": conc_inv,
        "payment_health": payment_health,
    }

    score = sum(components[k] * weights[k] for k in weights)
    final = int(np.clip(score * 100, 0, 100))
    breakdown = {k: int(v * 100) for k, v in components.items()}

    if final >= 90: grade = "A+"
    elif final >= 80: grade = "A"
    elif final >= 70: grade = "B"
    elif final >= 60: grade = "C"
    elif final >= 50: grade = "D"
    else: grade = "F"

    return final, grade, breakdown
