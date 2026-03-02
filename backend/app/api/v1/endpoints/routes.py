from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update, desc
from typing import Optional, List
from uuid import UUID
from datetime import datetime, timezone

from app.db.session import get_async_session
from app.api.dependencies import get_current_user, get_current_org, require_admin, require_superadmin
from app.models.models import (
    Organization, User, Alert, Playbook, Notification, AuditLog,
    Membership, FeatureFlag, BillingPlan, OrgSubscription,
    StripeAccount, StripeSyncLog, Customer, UserRole, PlaybookStatus,
    RiskLevel,
)
from app.schemas.schemas import (
    AlertResponse, AlertUpdate, PlaybookCreate, PlaybookResponse, PlaybookUpdate,
    NotificationResponse, AuditLogResponse, MembershipResponse, UserResponse,
    InviteRequest, OrgResponse, OrgUpdate, FeatureFlagResponse, FeatureFlagUpdate,
    BillingPlanResponse, OnboardingStepUpdate, MessageResponse,
    NotificationSettingsUpdate, ModelWeightsUpdate,
)
from app.core.security import hash_password

# alerts

alerts_router = APIRouter(prefix="/alerts", tags=["Alerts"])

@alerts_router.get("", response_model=List[AlertResponse])
async def list_alerts(
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=100),
    severity: Optional[str] = None,
    is_resolved: Optional[bool] = None,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    query = select(Alert).where(Alert.organization_id == org.id)
    if severity:
        query = query.where(Alert.severity == severity)
    if is_resolved is not None:
        query = query.where(Alert.is_resolved == is_resolved)
    query = query.order_by(Alert.created_at.desc()).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    return [AlertResponse.model_validate(a) for a in result.scalars().all()]

@alerts_router.patch("/{alert_id}", response_model=AlertResponse)
async def update_alert(
    alert_id: UUID,
    data: AlertUpdate,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Alert).where(Alert.id == alert_id, Alert.organization_id == org.id)
    )
    alert = result.scalar_one_or_none()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    if data.is_read is not None:
        alert.is_read = data.is_read
    if data.is_resolved is not None:
        alert.is_resolved = data.is_resolved
        if data.is_resolved:
            alert.resolved_at = datetime.now(timezone.utc)
            alert.resolved_by = user.id
    return AlertResponse.model_validate(alert)

@alerts_router.post("/mark-all-read", response_model=MessageResponse)
async def mark_all_read(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    await db.execute(
        update(Alert).where(Alert.organization_id == org.id, Alert.is_read == False)
        .values(is_read=True)
    )
    return MessageResponse(message="All alerts marked as read")


# playbooks

playbooks_router = APIRouter(prefix="/playbooks", tags=["Playbooks"])

@playbooks_router.get("", response_model=List[PlaybookResponse])
async def list_playbooks(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Playbook).where(Playbook.organization_id == org.id)
        .order_by(Playbook.created_at.desc())
    )
    return [PlaybookResponse.model_validate(p) for p in result.scalars().all()]

@playbooks_router.get("/{playbook_id}", response_model=PlaybookResponse)
async def get_playbook(
    playbook_id: UUID,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Playbook).where(Playbook.id == playbook_id, Playbook.organization_id == org.id)
    )
    playbook = result.scalar_one_or_none()
    if not playbook:
        raise HTTPException(status_code=404, detail="Playbook not found")
    return PlaybookResponse.model_validate(playbook)

@playbooks_router.post("", response_model=PlaybookResponse, status_code=201)
async def create_playbook(
    data: PlaybookCreate,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    playbook = Playbook(
        organization_id=org.id,
        name=data.name,
        description=data.description,
        trigger_type=data.trigger_type,
        trigger_conditions=data.trigger_conditions,
        actions=data.actions,
        created_by=user.id,
        status=PlaybookStatus.DRAFT,
    )
    db.add(playbook)
    await db.flush()
    return PlaybookResponse.model_validate(playbook)

@playbooks_router.patch("/{playbook_id}", response_model=PlaybookResponse)
async def update_playbook(
    playbook_id: UUID,
    data: PlaybookUpdate,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Playbook).where(Playbook.id == playbook_id, Playbook.organization_id == org.id)
    )
    playbook = result.scalar_one_or_none()
    if not playbook:
        raise HTTPException(status_code=404, detail="Playbook not found")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(playbook, field, value)
    return PlaybookResponse.model_validate(playbook)

@playbooks_router.delete("/{playbook_id}", response_model=MessageResponse)
async def delete_playbook(
    playbook_id: UUID,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Playbook).where(Playbook.id == playbook_id, Playbook.organization_id == org.id)
    )
    playbook = result.scalar_one_or_none()
    if not playbook:
        raise HTTPException(status_code=404, detail="Playbook not found")
    await db.delete(playbook)
    return MessageResponse(message="Playbook deleted")


# notifications

notifications_router = APIRouter(prefix="/notifications", tags=["Notifications"])

@notifications_router.get("", response_model=List[NotificationResponse])
async def list_notifications(
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=50),
    unread_only: bool = False,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    query = select(Notification).where(
        Notification.organization_id == org.id,
        Notification.user_id == user.id,
    )
    if unread_only:
        query = query.where(Notification.is_read == False)
    query = query.order_by(Notification.created_at.desc()).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    return [NotificationResponse.model_validate(n) for n in result.scalars().all()]

@notifications_router.get("/count")
async def notification_count(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(func.count(Notification.id)).where(
            Notification.organization_id == org.id,
            Notification.user_id == user.id,
            Notification.is_read == False,
        )
    )
    return {"unread": result.scalar() or 0}

@notifications_router.patch("/{notification_id}/read")
async def mark_notification_read(
    notification_id: UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Notification).where(Notification.id == notification_id, Notification.user_id == user.id)
    )
    n = result.scalar_one_or_none()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    n.read_at = datetime.now(timezone.utc)
    return {"success": True}


# organization

org_router = APIRouter(prefix="/organization", tags=["Organization"])

@org_router.get("", response_model=OrgResponse)
async def get_organization(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
):
    return OrgResponse.model_validate(org)

@org_router.patch("", response_model=OrgResponse)
async def update_organization(
    data: OrgUpdate,
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(org, field, value)
    return OrgResponse.model_validate(org)

@org_router.get("/members", response_model=List[MembershipResponse])
async def list_members(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Membership).where(Membership.organization_id == org.id)
    )
    memberships = result.scalars().all()
    responses = []
    for m in memberships:
        u_result = await db.execute(select(User).where(User.id == m.user_id))
        u = u_result.scalar_one_or_none()
        resp = MembershipResponse.model_validate(m)
        if u:
            resp.user = UserResponse.model_validate(u)
        responses.append(resp)
    return responses

@org_router.post("/invite", response_model=MessageResponse)
async def invite_member(
    data: InviteRequest,
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    # check if already member
    result = await db.execute(
        select(User).where(User.email == data.email.lower())
    )
    existing_user = result.scalar_one_or_none()

    if existing_user:
        mem_check = await db.execute(
            select(Membership).where(
                Membership.user_id == existing_user.id,
                Membership.organization_id == org.id,
            )
        )
        if mem_check.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="User is already a member")

        membership = Membership(
            user_id=existing_user.id,
            organization_id=org.id,
            role=UserRole(data.role.value),
            invited_by=user.id,
            joined_at=datetime.now(timezone.utc),
        )
        db.add(membership)
    else:
        # create placeholder user
        new_user = User(
            email=data.email.lower(),
            password_hash=hash_password("temp-change-me-123"),
            first_name="Invited",
            last_name="User",
        )
        db.add(new_user)
        await db.flush()

        membership = Membership(
            user_id=new_user.id,
            organization_id=org.id,
            role=UserRole(data.role.value),
            invited_by=user.id,
        )
        db.add(membership)

    return MessageResponse(message=f"Invitation sent to {data.email}")

@org_router.delete("/members/{membership_id}", response_model=MessageResponse)
async def remove_member(
    membership_id: UUID,
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(Membership).where(
            Membership.id == membership_id,
            Membership.organization_id == org.id,
        )
    )
    membership = result.scalar_one_or_none()
    if not membership:
        raise HTTPException(status_code=404, detail="Membership not found")
    if membership.user_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot remove yourself")
    await db.delete(membership)
    return MessageResponse(message="Member removed")


# onboarding

onboarding_router = APIRouter(prefix="/onboarding", tags=["Onboarding"])

@onboarding_router.get("/status")
async def get_onboarding_status(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    # check what's been completed
    stripe_connected = await db.execute(
        select(StripeAccount).where(StripeAccount.organization_id == org.id, StripeAccount.is_active == True)
    )
    has_stripe = stripe_connected.scalar_one_or_none() is not None

    member_count = await db.execute(
        select(func.count(Membership.id)).where(Membership.organization_id == org.id)
    )
    has_team = (member_count.scalar() or 0) > 1

    customer_count = await db.execute(
        select(func.count(Customer.id)).where(Customer.organization_id == org.id)
    )
    has_data = (customer_count.scalar() or 0) > 0

    steps = [
        {"step": 0, "label": "Create account", "completed": True},
        {"step": 1, "label": "Set up organization", "completed": org.onboarding_step >= 1},
        {"step": 2, "label": "Connect Stripe", "completed": has_stripe},
        {"step": 3, "label": "Invite team", "completed": has_team},
        {"step": 4, "label": "Revenue Risk Audit", "completed": has_data and org.onboarding_completed},
    ]

    return {
        "current_step": org.onboarding_step,
        "completed": org.onboarding_completed,
        "steps": steps,
        "has_stripe": has_stripe,
        "has_team": has_team,
        "has_data": has_data,
    }

@onboarding_router.post("/step", response_model=MessageResponse)
async def update_onboarding_step(
    data: OnboardingStepUpdate,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    org.onboarding_step = max(org.onboarding_step, data.step)
    if data.step >= 4:
        org.onboarding_completed = True
    return MessageResponse(message="Step updated")


# integrations

integrations_router = APIRouter(prefix="/integrations", tags=["Integrations"])

@integrations_router.get("/stripe/status")
async def get_stripe_status(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(StripeAccount).where(StripeAccount.organization_id == org.id)
    )
    accounts = result.scalars().all()
    return {
        "connected": len(accounts) > 0,
        "accounts": [
            {
                "id": str(a.id),
                "stripe_account_id": a.stripe_account_id,
                "is_active": a.is_active,
                "last_sync_at": a.last_sync_at.isoformat() if a.last_sync_at else None,
                "sync_status": a.sync_status.value,
            }
            for a in accounts
        ],
    }

@integrations_router.post("/stripe/connect")
async def connect_stripe(
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    # in production: redirect to stripe oauth
    # for demo: create a mock connected account
    account = StripeAccount(
        organization_id=org.id,
        stripe_account_id=f"acct_demo_{org.id.hex[:12]}",
        access_token="demo_access_token",
        livemode=False,
        scope="read_only",
    )
    db.add(account)
    await db.flush()
    return {"success": True, "account_id": str(account.id)}

@integrations_router.post("/stripe/sync")
async def trigger_stripe_sync(
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(StripeAccount).where(
            StripeAccount.organization_id == org.id,
            StripeAccount.is_active == True,
        )
    )
    account = result.scalar_one_or_none()
    if not account:
        raise HTTPException(status_code=400, detail="No Stripe account connected")

    # in production: trigger celery task
    account.sync_status = "in_progress"
    return {"success": True, "message": "Sync started"}

@integrations_router.get("/stripe/sync-logs")
async def get_sync_logs(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(
        select(StripeSyncLog).join(StripeAccount).where(
            StripeAccount.organization_id == org.id,
        ).order_by(StripeSyncLog.started_at.desc()).limit(50)
    )
    logs = result.scalars().all()
    return [
        {
            "id": str(l.id),
            "sync_type": l.sync_type,
            "status": l.status.value,
            "records_synced": l.records_synced,
            "error_message": l.error_message,
            "started_at": l.started_at.isoformat(),
            "completed_at": l.completed_at.isoformat() if l.completed_at else None,
        }
        for l in logs
    ]


# settings

settings_router = APIRouter(prefix="/settings", tags=["Settings"])

@settings_router.get("/notifications")
async def get_notification_settings(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
):
    s = org.settings or {}
    return {
        "email_alerts": s.get("email_alerts", True),
        "slack_alerts": s.get("slack_alerts", False),
        "slack_webhook_url": s.get("slack_webhook_url", ""),
        "alert_types": s.get("alert_types", ["churn_risk", "payment_failure", "concentration_risk"]),
        "churn_risk_threshold": s.get("churn_risk_threshold", 70),
    }

@settings_router.put("/notifications", response_model=MessageResponse)
async def update_notification_settings(
    data: NotificationSettingsUpdate,
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    settings = org.settings or {}
    settings.update(data.model_dump())
    org.settings = settings
    return MessageResponse(message="Notification settings updated")

@settings_router.get("/model-weights")
async def get_model_weights(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
):
    s = org.settings or {}
    return {
        "login_frequency_weight": s.get("login_frequency_weight", 0.15),
        "usage_drop_weight": s.get("usage_drop_weight", 0.25),
        "payment_failure_weight": s.get("payment_failure_weight", 0.20),
        "tenure_weight": s.get("tenure_weight", 0.10),
        "plan_tier_weight": s.get("plan_tier_weight", 0.10),
        "discount_weight": s.get("discount_weight", 0.10),
        "support_ticket_weight": s.get("support_ticket_weight", 0.10),
    }

@settings_router.put("/model-weights", response_model=MessageResponse)
async def update_model_weights(
    data: ModelWeightsUpdate,
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    settings = org.settings or {}
    settings.update(data.model_dump())
    org.settings = settings
    return MessageResponse(message="Model weights updated")

@settings_router.get("/profile")
async def get_profile(user: User = Depends(get_current_user)):
    return UserResponse.model_validate(user)

@settings_router.patch("/profile")
async def update_profile(
    first_name: Optional[str] = None,
    last_name: Optional[str] = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
):
    if first_name:
        user.first_name = first_name
    if last_name:
        user.last_name = last_name
    return UserResponse.model_validate(user)


# billing

billing_router = APIRouter(prefix="/billing", tags=["Billing"])

@billing_router.get("/plans", response_model=List[BillingPlanResponse])
async def list_plans(db: AsyncSession = Depends(get_async_session)):
    result = await db.execute(
        select(BillingPlan).where(BillingPlan.is_active == True).order_by(BillingPlan.sort_order)
    )
    return [BillingPlanResponse.model_validate(p) for p in result.scalars().all()]

@billing_router.get("/current")
async def get_current_billing(
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    sub_result = await db.execute(
        select(OrgSubscription).where(OrgSubscription.organization_id == org.id)
    )
    sub = sub_result.scalar_one_or_none()

    plan_result = await db.execute(
        select(BillingPlan).where(BillingPlan.slug == org.plan.value)
    )
    plan = plan_result.scalar_one_or_none()

    return {
        "plan": org.plan.value,
        "plan_details": BillingPlanResponse.model_validate(plan) if plan else None,
        "trial_ends_at": org.trial_ends_at.isoformat() if org.trial_ends_at else None,
        "subscription": {
            "status": sub.status.value if sub else "trialing",
            "current_period_end": sub.current_period_end.isoformat() if sub and sub.current_period_end else None,
        } if sub else None,
    }

@billing_router.post("/checkout")
async def create_checkout(
    plan_slug: str,
    user: User = Depends(require_admin),
    org: Organization = Depends(get_current_org),
):
    # in production: create stripe checkout session
    return {
        "checkout_url": f"https://checkout.stripe.com/demo/{plan_slug}",
        "session_id": "cs_demo_session",
    }


# audit logs

audit_router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])

@audit_router.get("", response_model=List[AuditLogResponse])
async def list_audit_logs(
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=100),
    action: Optional[str] = None,
    user: User = Depends(get_current_user),
    org: Organization = Depends(get_current_org),
    db: AsyncSession = Depends(get_async_session),
):
    query = select(AuditLog).where(AuditLog.organization_id == org.id)
    if action:
        query = query.where(AuditLog.action.ilike(f"%{action}%"))
    query = query.order_by(AuditLog.created_at.desc()).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    return [AuditLogResponse.model_validate(a) for a in result.scalars().all()]


# admin (superadmin only)

admin_router = APIRouter(prefix="/admin", tags=["Admin"])

@admin_router.get("/organizations")
async def admin_list_orgs(
    user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(select(Organization).order_by(Organization.created_at.desc()))
    orgs = result.scalars().all()
    return [OrgResponse.model_validate(o) for o in orgs]

@admin_router.get("/feature-flags", response_model=List[FeatureFlagResponse])
async def list_feature_flags(
    user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(select(FeatureFlag))
    return [FeatureFlagResponse.model_validate(f) for f in result.scalars().all()]

@admin_router.patch("/feature-flags/{flag_id}", response_model=FeatureFlagResponse)
async def update_feature_flag(
    flag_id: UUID,
    data: FeatureFlagUpdate,
    user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(select(FeatureFlag).where(FeatureFlag.id == flag_id))
    flag = result.scalar_one_or_none()
    if not flag:
        raise HTTPException(status_code=404, detail="Flag not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(flag, field, value)
    return FeatureFlagResponse.model_validate(flag)

@admin_router.get("/users")
async def admin_list_users(
    user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_async_session),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return [UserResponse.model_validate(u) for u in result.scalars().all()]

@admin_router.get("/stats")
async def admin_stats(
    user: User = Depends(require_superadmin),
    db: AsyncSession = Depends(get_async_session),
):
    org_count = (await db.execute(select(func.count(Organization.id)))).scalar() or 0
    user_count = (await db.execute(select(func.count(User.id)))).scalar() or 0
    customer_count = (await db.execute(select(func.count(Customer.id)))).scalar() or 0
    return {
        "total_organizations": org_count,
        "total_users": user_count,
        "total_customers_tracked": customer_count,
    }
