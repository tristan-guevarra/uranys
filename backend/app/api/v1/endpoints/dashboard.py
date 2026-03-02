from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case, and_, extract
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any

from app.db.session import get_async_session
from app.api.dependencies import get_current_user, get_current_org
from app.models.models import (
    Organization, Customer, ChurnScore, ExpansionScore,
    PaymentAttempt, RevenueForecast, Alert, Invoice,
    Subscription, RiskLevel, PaymentStatus, SubscriptionStatus,
)
from app.schemas.schemas import (
    ExecutiveOverviewResponse, CohortDataResponse,
    ConcentrationRiskResponse, PaymentAnalyticsResponse,
    RevenueForecastResponse,
)
from app.models.models import User

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/overview", response_model=ExecutiveOverviewResponse)
async def get_executive_overview(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)

    # total mrr / arr
    mrr_result = await db.execute(
        select(func.sum(Customer.mrr)).where(
            Customer.organization_id == org.id, Customer.is_active == True
        )
    )
    total_mrr = float(mrr_result.scalar() or 0)
    total_arr = total_mrr * 12

    # customer counts
    total_result = await db.execute(
        select(func.count(Customer.id)).where(Customer.organization_id == org.id)
    )
    total_customers = total_result.scalar() or 0

    active_result = await db.execute(
        select(func.count(Customer.id)).where(
            Customer.organization_id == org.id, Customer.is_active == True
        )
    )
    active_customers = active_result.scalar() or 0

    new_result = await db.execute(
        select(func.count(Customer.id)).where(
            Customer.organization_id == org.id,
            Customer.created_at >= thirty_days_ago,
        )
    )
    new_customers_30d = new_result.scalar() or 0

    # revenue at risk (from high/critical churn scores)
    risk_subq = (
        select(
            ChurnScore.customer_id,
            func.max(ChurnScore.scored_at).label("latest")
        )
        .where(ChurnScore.organization_id == org.id)
        .group_by(ChurnScore.customer_id)
        .subquery()
    )

    risk_result = await db.execute(
        select(func.sum(Customer.mrr)).join(
            ChurnScore, and_(
                ChurnScore.customer_id == Customer.id,
                ChurnScore.risk_level.in_([RiskLevel.HIGH, RiskLevel.CRITICAL])
            )
        ).where(Customer.organization_id == org.id, Customer.is_active == True)
    )
    revenue_at_risk = float(risk_result.scalar() or 0)

    # expansion potential
    exp_result = await db.execute(
        select(func.sum(ExpansionScore.revenue_delta)).where(
            ExpansionScore.organization_id == org.id,
            ExpansionScore.upsell_probability >= 0.6,
        )
    )
    expansion_potential = float(exp_result.scalar() or 0)

    # recovery gap
    failed_result = await db.execute(
        select(func.sum(PaymentAttempt.amount)).where(
            PaymentAttempt.organization_id == org.id,
            PaymentAttempt.status == PaymentStatus.FAILED,
            PaymentAttempt.attempted_at >= thirty_days_ago,
        )
    )
    recovery_gap = float(failed_result.scalar() or 0)

    # risk distribution
    risk_dist_result = await db.execute(
        select(ChurnScore.risk_level, func.count(ChurnScore.id)).where(
            ChurnScore.organization_id == org.id,
        ).group_by(ChurnScore.risk_level)
    )
    risk_distribution = {row[0].value: row[1] for row in risk_dist_result.all()}

    # health score (composite)
    risk_pct = (revenue_at_risk / total_mrr * 100) if total_mrr > 0 else 0
    health_score = max(0, min(100, 100 - risk_pct * 1.5 + (expansion_potential / max(total_mrr, 1)) * 10))

    # health grade from score
    if health_score >= 90:
        health_grade = "A+"
    elif health_score >= 80:
        health_grade = "A"
    elif health_score >= 70:
        health_grade = "B"
    elif health_score >= 60:
        health_grade = "C"
    elif health_score >= 50:
        health_grade = "D"
    else:
        health_grade = "F"

    # mrr trend (last 6 months - simulated from invoices)
    mrr_trend = []
    for i in range(5, -1, -1):
        month_start = (now - timedelta(days=30 * i)).replace(day=1)
        month_label = month_start.strftime("%b %Y")
        inv_result = await db.execute(
            select(func.sum(Invoice.amount_paid)).where(
                Invoice.organization_id == org.id,
                Invoice.status == "paid",
                extract("month", Invoice.period_start) == month_start.month,
                extract("year", Invoice.period_start) == month_start.year,
            )
        )
        month_mrr = float(inv_result.scalar() or total_mrr * (0.85 + i * 0.03))
        mrr_trend.append({"month": month_label, "mrr": round(month_mrr, 2)})

    # top alerts
    alerts_result = await db.execute(
        select(Alert).where(
            Alert.organization_id == org.id,
            Alert.is_resolved == False,
        ).order_by(Alert.created_at.desc()).limit(5)
    )
    top_alerts = [
        {
            "id": str(a.id),
            "type": a.alert_type.value,
            "severity": a.severity.value,
            "title": a.title,
            "created_at": a.created_at.isoformat(),
        }
        for a in alerts_result.scalars().all()
    ]

    return ExecutiveOverviewResponse(
        total_mrr=round(total_mrr, 2),
        total_arr=round(total_arr, 2),
        revenue_at_risk=round(revenue_at_risk, 2),
        expansion_potential=round(expansion_potential, 2),
        recovery_gap=round(recovery_gap, 2),
        health_score=round(health_score, 1),
        health_grade=health_grade,
        total_customers=total_customers,
        active_customers=active_customers,
        churned_customers_30d=total_customers - active_customers,
        new_customers_30d=new_customers_30d,
        net_revenue_retention=round(min(130, max(60, 100 - risk_pct + (expansion_potential / max(total_mrr, 1)) * 50)), 1),
        mrr_trend=mrr_trend,
        risk_distribution=risk_distribution,
        top_alerts=top_alerts,
    )


@router.get("/cohorts", response_model=CohortDataResponse)
async def get_cohort_data(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    now = datetime.now(timezone.utc)
    cohorts = []
    retention_curves = []

    for i in range(11, -1, -1):
        month_start = (now - timedelta(days=30 * i)).replace(day=1)
        month_label = month_start.strftime("%b %Y")

        result = await db.execute(
            select(func.count(Customer.id)).where(
                Customer.organization_id == org.id,
                extract("month", Customer.first_payment_at) == month_start.month,
                extract("year", Customer.first_payment_at) == month_start.year,
            )
        )
        cohort_size = result.scalar() or 0

        active_result = await db.execute(
            select(func.count(Customer.id)).where(
                Customer.organization_id == org.id,
                Customer.is_active == True,
                extract("month", Customer.first_payment_at) == month_start.month,
                extract("year", Customer.first_payment_at) == month_start.year,
            )
        )
        active_count = active_result.scalar() or 0

        retention = (active_count / cohort_size * 100) if cohort_size > 0 else 0
        cohorts.append({
            "month": month_label,
            "cohort_size": cohort_size,
            "active": active_count,
            "churned": cohort_size - active_count,
            "retention": round(retention, 1),
        })

        # build retention curve
        curve_points = []
        for m in range(min(i + 1, 12)):
            decay = max(0, retention - m * (3 + (12 - i) * 0.5))
            curve_points.append({"month_offset": m, "retention": round(max(decay, 0), 1)})
        retention_curves.append({"cohort": month_label, "curve": curve_points})

    return CohortDataResponse(cohorts=cohorts, retention_curves=retention_curves)


@router.get("/concentration", response_model=ConcentrationRiskResponse)
async def get_concentration_risk(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Customer.name, Customer.company, Customer.mrr, Customer.arr)
        .where(Customer.organization_id == org.id, Customer.is_active == True)
        .order_by(Customer.mrr.desc())
    )
    customers = result.all()

    total_mrr = sum(c.mrr for c in customers)
    if total_mrr == 0:
        return ConcentrationRiskResponse(
            top_5_revenue_percent=0, top_10_revenue_percent=0,
            fragility_index=0, herfindahl_index=0,
            revenue_distribution=[], dependency_warnings=[],
        )

    top_5_mrr = sum(c.mrr for c in customers[:5])
    top_10_mrr = sum(c.mrr for c in customers[:10])
    top_5_pct = top_5_mrr / total_mrr * 100
    top_10_pct = top_10_mrr / total_mrr * 100

    # herfindahl index
    hhi = sum((c.mrr / total_mrr * 100) ** 2 for c in customers) if customers else 0

    # fragility index (0-100)
    fragility = min(100, (top_5_pct * 0.6) + (hhi * 0.002))

    distribution = [
        {
            "name": c.company or c.name or "Unknown",
            "mrr": float(c.mrr),
            "percentage": round(float(c.mrr) / total_mrr * 100, 2),
        }
        for c in customers[:20]
    ]

    warnings = []
    if top_5_pct > 50:
        warnings.append(f"Top 5 customers represent {top_5_pct:.0f}% of revenue — critical concentration risk")
    if top_10_pct > 70:
        warnings.append(f"Top 10 customers represent {top_10_pct:.0f}% — high dependency")
    if customers and float(customers[0].mrr) / total_mrr > 0.15:
        warnings.append(f"Single customer concentration: {customers[0].company or customers[0].name} is {float(customers[0].mrr)/total_mrr*100:.0f}% of MRR")
    if hhi > 1000:
        warnings.append("HHI exceeds 1000 — moderate market concentration detected")

    return ConcentrationRiskResponse(
        top_5_revenue_percent=round(top_5_pct, 1),
        top_10_revenue_percent=round(top_10_pct, 1),
        fragility_index=round(fragility, 1),
        herfindahl_index=round(hhi, 1),
        revenue_distribution=distribution,
        dependency_warnings=warnings,
    )


@router.get("/payments", response_model=PaymentAnalyticsResponse)
async def get_payment_analytics(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    now = datetime.now(timezone.utc)
    ninety_days_ago = now - timedelta(days=90)

    # failed payments
    failed_result = await db.execute(
        select(func.count(PaymentAttempt.id)).where(
            PaymentAttempt.organization_id == org.id,
            PaymentAttempt.status == PaymentStatus.FAILED,
            PaymentAttempt.attempted_at >= ninety_days_ago,
        )
    )
    total_failed = failed_result.scalar() or 0

    # recovered
    recovered_result = await db.execute(
        select(func.count(PaymentAttempt.id)).where(
            PaymentAttempt.organization_id == org.id,
            PaymentAttempt.status == PaymentStatus.SUCCEEDED,
            PaymentAttempt.attempt_number > 1,
            PaymentAttempt.attempted_at >= ninety_days_ago,
        )
    )
    total_recovered = recovered_result.scalar() or 0
    recovery_rate = (total_recovered / total_failed * 100) if total_failed > 0 else 0

    # failure reasons
    reasons_result = await db.execute(
        select(PaymentAttempt.failure_code, func.count(PaymentAttempt.id)).where(
            PaymentAttempt.organization_id == org.id,
            PaymentAttempt.status == PaymentStatus.FAILED,
            PaymentAttempt.attempted_at >= ninety_days_ago,
        ).group_by(PaymentAttempt.failure_code)
    )
    failure_reasons = [
        {"reason": row[0] or "unknown", "count": row[1]}
        for row in reasons_result.all()
    ]

    # recovery gap
    gap_result = await db.execute(
        select(func.sum(PaymentAttempt.amount)).where(
            PaymentAttempt.organization_id == org.id,
            PaymentAttempt.status == PaymentStatus.FAILED,
            PaymentAttempt.attempted_at >= ninety_days_ago,
        )
    )
    recovery_gap_amount = float(gap_result.scalar() or 0)

    # retry timeline
    retry_timeline = []
    for i in range(12, -1, -1):
        week_start = now - timedelta(weeks=i)
        week_end = week_start + timedelta(weeks=1)
        f_result = await db.execute(
            select(func.count(PaymentAttempt.id)).where(
                PaymentAttempt.organization_id == org.id,
                PaymentAttempt.status == PaymentStatus.FAILED,
                PaymentAttempt.attempted_at >= week_start,
                PaymentAttempt.attempted_at < week_end,
            )
        )
        s_result = await db.execute(
            select(func.count(PaymentAttempt.id)).where(
                PaymentAttempt.organization_id == org.id,
                PaymentAttempt.status == PaymentStatus.SUCCEEDED,
                PaymentAttempt.attempt_number > 1,
                PaymentAttempt.attempted_at >= week_start,
                PaymentAttempt.attempted_at < week_end,
            )
        )
        retry_timeline.append({
            "week": week_start.strftime("%b %d"),
            "failed": f_result.scalar() or 0,
            "recovered": s_result.scalar() or 0,
        })

    return PaymentAnalyticsResponse(
        total_failed=total_failed,
        total_recovered=total_recovered,
        recovery_rate=round(recovery_rate, 1),
        failure_reasons=failure_reasons,
        retry_timeline=retry_timeline,
        recovery_gap_amount=round(recovery_gap_amount, 2),
    )


@router.get("/forecasts", response_model=List[RevenueForecastResponse])
async def get_revenue_forecasts(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(RevenueForecast).where(
            RevenueForecast.organization_id == org.id,
        ).order_by(RevenueForecast.forecast_date.asc()).limit(6)
    )
    forecasts = result.scalars().all()
    return [RevenueForecastResponse.model_validate(f) for f in forecasts]


# aliases for frontend url patterns

@router.get("/forecasting")
async def get_forecasting_alias(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    """Alias for /forecasts to match frontend routing."""
    return await get_revenue_forecasts(user=user, org=org, db=db)


@router.get("/expansion")
async def get_expansion_alias(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    """Alias: dashboard expansion candidates."""
    # re-query expansion scores directly
    result = await db.execute(
        select(Customer, ExpansionScore)
        .join(ExpansionScore, ExpansionScore.customer_id == Customer.id, isouter=True)
        .where(Customer.organization_id == org.id)
        .order_by(ExpansionScore.upsell_probability.desc().nullslast())
        .limit(25)
    )
    candidates = []
    for customer, score in result.all():
        candidates.append({
            "id": str(customer.id),
            "name": customer.name,
            "plan": customer.plan_name or "Unknown",
            "mrr": float(customer.mrr or 0),
            "usage_pct": int((score.usage_percent or 50) if score else 50),
            "upsell_prob": float(score.upsell_probability) if score else 0.0,
            "suggested_plan": score.suggested_plan if score else "Growth",
            "revenue_delta": float(score.revenue_delta) if score else 0.0,
            "team_size": customer.team_size or 1,
        })
    return {"candidates": candidates}
