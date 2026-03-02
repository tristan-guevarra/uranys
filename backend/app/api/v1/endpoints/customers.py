from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, asc
from sqlalchemy.orm import selectinload
from typing import Optional
from uuid import UUID

from app.db.session import get_async_session
from app.api.dependencies import get_current_user, get_current_org
from app.models.models import (
    Organization, User, Customer, ChurnScore, ExpansionScore,
    Subscription, Invoice, PaymentAttempt, RiskLevel,
)
from app.schemas.schemas import CustomerResponse, CustomerListResponse, ChurnScoreResponse, ExpansionScoreResponse

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.get("", response_model=CustomerListResponse)
async def list_customers(
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=100),
    search: Optional[str] = None,
    risk_level: Optional[str] = None,
    sort_by: str = "mrr",
    sort_order: str = "desc",
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    query = select(Customer).where(Customer.organization_id == org.id)

    if search:
        query = query.where(
            (Customer.name.ilike(f"%{search}%")) |
            (Customer.email.ilike(f"%{search}%")) |
            (Customer.company.ilike(f"%{search}%"))
        )

    # Count total
    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    # Sort
    sort_col = getattr(Customer, sort_by, Customer.mrr)
    query = query.order_by(desc(sort_col) if sort_order == "desc" else asc(sort_col))

    # Paginate
    query = query.offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    customers = result.scalars().all()

    # Enrich with scores
    customer_responses = []
    for c in customers:
        # Get latest churn score
        cs_result = await db.execute(
            select(ChurnScore).where(
                ChurnScore.customer_id == c.id,
            ).order_by(ChurnScore.scored_at.desc()).limit(1)
        )
        churn = cs_result.scalar_one_or_none()

        # Get latest expansion score
        es_result = await db.execute(
            select(ExpansionScore).where(
                ExpansionScore.customer_id == c.id,
            ).order_by(ExpansionScore.scored_at.desc()).limit(1)
        )
        expansion = es_result.scalar_one_or_none()

        resp = CustomerResponse.model_validate(c)
        if churn:
            resp.churn_score = ChurnScoreResponse.model_validate(churn)
        if expansion:
            resp.expansion_score = ExpansionScoreResponse.model_validate(expansion)
        customer_responses.append(resp)

    return CustomerListResponse(
        customers=customer_responses,
        total=total,
        page=page,
        per_page=per_page,
    )


@router.get("/risk-table")
async def get_risk_table(
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=100),
    min_risk: int = Query(0, ge=0, le=100),
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Customer, ChurnScore)
        .join(ChurnScore, ChurnScore.customer_id == Customer.id)
        .where(
            Customer.organization_id == org.id,
            Customer.is_active == True,
            ChurnScore.score >= min_risk,
        )
        .order_by(ChurnScore.score.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    rows = result.all()

    items = []
    for customer, score in rows:
        # Determine suggested action
        if score.score >= 80:
            action = "Immediate executive outreach — schedule urgent review"
        elif score.score >= 60:
            action = "Deploy retention playbook — proactive engagement"
        elif score.score >= 40:
            action = "Monitor closely — add to watch list"
        else:
            action = "Standard nurture — continue current engagement"

        items.append({
            "id": str(customer.id),
            "name": customer.name or customer.company or customer.email,
            "company": customer.company,
            "email": customer.email,
            "arr": float(customer.arr),
            "mrr": float(customer.mrr),
            "risk_score": score.score,
            "risk_level": score.risk_level.value,
            "factors": score.factors,
            "plan": customer.plan_name,
            "tenure_months": customer.tenure_months,
            "suggested_action": action,
        })

    count_result = await db.execute(
        select(func.count()).select_from(
            select(Customer.id)
            .join(ChurnScore, ChurnScore.customer_id == Customer.id)
            .where(
                Customer.organization_id == org.id,
                Customer.is_active == True,
                ChurnScore.score >= min_risk,
            ).subquery()
        )
    )
    total = count_result.scalar() or 0

    return {"items": items, "total": total, "page": page, "per_page": per_page}


@router.get("/expansion")
async def get_expansion_candidates(
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=100),
    min_probability: float = Query(0.5, ge=0, le=1.0),
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Customer, ExpansionScore)
        .join(ExpansionScore, ExpansionScore.customer_id == Customer.id)
        .where(
            Customer.organization_id == org.id,
            Customer.is_active == True,
            ExpansionScore.upsell_probability >= min_probability,
        )
        .order_by(ExpansionScore.revenue_delta.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    rows = result.all()

    items = []
    for customer, score in rows:
        items.append({
            "id": str(customer.id),
            "name": customer.name or customer.company or customer.email,
            "company": customer.company,
            "current_mrr": float(customer.mrr),
            "current_plan": customer.plan_name,
            "upsell_probability": score.upsell_probability,
            "suggested_plan": score.suggested_plan,
            "revenue_delta": float(score.revenue_delta),
            "factors": score.factors,
            "usage_percent": customer.usage_percent,
            "team_size": customer.team_size,
        })

    return {"items": items, "total": len(items), "page": page, "per_page": per_page}


@router.get("/{customer_id}")
async def get_customer_detail(
    customer_id: UUID,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Customer).where(
            Customer.id == customer_id,
            Customer.organization_id == org.id,
        )
    )
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Get scores
    cs_result = await db.execute(
        select(ChurnScore).where(ChurnScore.customer_id == customer.id)
        .order_by(ChurnScore.scored_at.desc()).limit(10)
    )
    churn_scores = cs_result.scalars().all()

    es_result = await db.execute(
        select(ExpansionScore).where(ExpansionScore.customer_id == customer.id)
        .order_by(ExpansionScore.scored_at.desc()).limit(1)
    )
    expansion = es_result.scalar_one_or_none()

    # Get subscriptions
    sub_result = await db.execute(
        select(Subscription).where(Subscription.customer_id == customer.id)
    )
    subscriptions = sub_result.scalars().all()

    # Get invoices
    inv_result = await db.execute(
        select(Invoice).where(Invoice.customer_id == customer.id)
        .order_by(Invoice.created_at.desc()).limit(12)
    )
    invoices = inv_result.scalars().all()

    # Get payment attempts
    pa_result = await db.execute(
        select(PaymentAttempt).where(PaymentAttempt.customer_id == customer.id)
        .order_by(PaymentAttempt.attempted_at.desc()).limit(20)
    )
    payments = pa_result.scalars().all()

    return {
        "customer": CustomerResponse.model_validate(customer),
        "churn_history": [ChurnScoreResponse.model_validate(s) for s in churn_scores],
        "expansion_score": ExpansionScoreResponse.model_validate(expansion) if expansion else None,
        "subscriptions": [
            {
                "id": str(s.id),
                "plan": s.plan_name,
                "status": s.status.value,
                "amount": float(s.plan_amount),
                "interval": s.plan_interval,
                "current_period_end": s.current_period_end.isoformat() if s.current_period_end else None,
            }
            for s in subscriptions
        ],
        "invoices": [
            {
                "id": str(inv.id),
                "amount": float(inv.amount_due),
                "status": inv.status,
                "date": inv.created_at.isoformat(),
            }
            for inv in invoices
        ],
        "payment_history": [
            {
                "id": str(p.id),
                "amount": float(p.amount),
                "status": p.status.value,
                "failure_code": p.failure_code,
                "attempt_number": p.attempt_number,
                "date": p.attempted_at.isoformat(),
            }
            for p in payments
        ],
    }
