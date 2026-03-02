"""
URANYS Stripe Webhook Handler
Processes Stripe events for real-time data ingestion.
"""
import logging
from datetime import datetime, timezone
from typing import Dict, Optional
from uuid import UUID
from fastapi import APIRouter, Request, HTTPException, Header
from sqlalchemy import select, and_
from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.models.models import (
    StripeAccount, Customer, Subscription, Invoice,
    PaymentAttempt, Alert, AuditLog,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/webhooks")

# in production, use stripe.Webhook.construct_event() for verification
# for now, we provide the handler structure with mock verification


def _verify_webhook_signature(
    payload: bytes,
    sig_header: str,
    webhook_secret: str,
) -> bool:
    """Verify Stripe webhook signature. In production, use stripe SDK."""
    if settings.APP_ENV == "development":
        return True  # Skip verification in dev
    try:
        import stripe
        stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
        return True
    except Exception as e:
        logger.error(f"Webhook signature verification failed: {e}")
        return False


async def _get_org_for_stripe_account(stripe_account_id: str) -> Optional[UUID]:
    """Look up organization ID from Stripe account ID."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(StripeAccount.organization_id).where(
                StripeAccount.stripe_account_id == stripe_account_id
            )
        )
        row = result.scalar_one_or_none()
        return row


# event handlers

async def handle_customer_created(data: Dict, org_id: UUID):
    """Process customer.created event."""
    async with AsyncSessionLocal() as session:
        customer = Customer(
            organization_id=org_id,
            stripe_customer_id=data.get("id"),
            email=data.get("email"),
            name=data.get("name"),
            company=data.get("metadata", {}).get("company"),
            is_active=True,
        )
        session.add(customer)
        await session.commit()
        logger.info(f"Customer created via webhook: {data.get('id')}")


async def handle_customer_updated(data: Dict, org_id: UUID):
    """Process customer.updated event."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Customer).where(and_(
                Customer.organization_id == org_id,
                Customer.stripe_customer_id == data.get("id"),
            ))
        )
        customer = result.scalar_one_or_none()
        if customer:
            customer.email = data.get("email", customer.email)
            customer.name = data.get("name", customer.name)
            customer.updated_at = datetime.now(timezone.utc)
            await session.commit()
            logger.info(f"Customer updated via webhook: {data.get('id')}")


async def handle_customer_deleted(data: Dict, org_id: UUID):
    """Process customer.deleted event."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Customer).where(and_(
                Customer.organization_id == org_id,
                Customer.stripe_customer_id == data.get("id"),
            ))
        )
        customer = result.scalar_one_or_none()
        if customer:
            customer.is_active = False
            customer.updated_at = datetime.now(timezone.utc)
            await session.commit()
            logger.info(f"Customer deactivated via webhook: {data.get('id')}")


async def handle_subscription_created(data: Dict, org_id: UUID):
    """Process customer.subscription.created event."""
    async with AsyncSessionLocal() as session:
        # find customer
        result = await session.execute(
            select(Customer).where(and_(
                Customer.organization_id == org_id,
                Customer.stripe_customer_id == data.get("customer"),
            ))
        )
        customer = result.scalar_one_or_none()
        if not customer:
            logger.warning(f"Customer not found for subscription: {data.get('customer')}")
            return

        plan = data.get("items", {}).get("data", [{}])[0].get("plan", {})
        amount = plan.get("amount", 0) / 100  # cents to dollars

        sub = Subscription(
            customer_id=customer.id,
            organization_id=org_id,
            stripe_subscription_id=data.get("id"),
            status=data.get("status"),
            plan_id=plan.get("id"),
            plan_name=plan.get("nickname", "Unknown"),
            plan_amount=amount,
            plan_interval=plan.get("interval", "month"),
            quantity=data.get("items", {}).get("data", [{}])[0].get("quantity", 1),
        )
        session.add(sub)

        # update customer mrr
        if plan.get("interval") == "month":
            customer.mrr = amount
        elif plan.get("interval") == "year":
            customer.mrr = amount / 12
        customer.arr = float(customer.mrr) * 12
        customer.plan_name = plan.get("nickname", customer.plan_name)

        await session.commit()
        logger.info(f"Subscription created via webhook: {data.get('id')}")


async def handle_subscription_updated(data: Dict, org_id: UUID):
    """Process customer.subscription.updated event."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Subscription).where(and_(
                Subscription.organization_id == org_id,
                Subscription.stripe_subscription_id == data.get("id"),
            ))
        )
        sub = result.scalar_one_or_none()
        if sub:
            sub.status = data.get("status", sub.status)
            sub.cancel_at_period_end = data.get("cancel_at_period_end", False)
            if data.get("canceled_at"):
                sub.canceled_at = datetime.fromtimestamp(
                    data["canceled_at"], tz=timezone.utc
                )
            sub.updated_at = datetime.now(timezone.utc)
            await session.commit()

            # if cancellation pending, create alert
            if sub.cancel_at_period_end:
                customer_result = await session.execute(
                    select(Customer).where(Customer.id == sub.customer_id)
                )
                customer = customer_result.scalar_one_or_none()
                if customer:
                    alert = Alert(
                        organization_id=org_id,
                        alert_type="churn_risk",
                        severity="high",
                        title=f"Subscription cancellation pending: {customer.name}",
                        message=f"{customer.name} has scheduled their subscription for cancellation. MRR at risk: ${float(customer.mrr):,.2f}",
                        customer_id=customer.id,
                        channels=["in_app", "email"],
                    )
                    session.add(alert)
                    await session.commit()

            logger.info(f"Subscription updated via webhook: {data.get('id')}")


async def handle_subscription_deleted(data: Dict, org_id: UUID):
    """Process customer.subscription.deleted event (churned)."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Subscription).where(and_(
                Subscription.organization_id == org_id,
                Subscription.stripe_subscription_id == data.get("id"),
            ))
        )
        sub = result.scalar_one_or_none()
        if sub:
            sub.status = "canceled"
            sub.canceled_at = datetime.now(timezone.utc)

            # zero out customer mrr
            customer_result = await session.execute(
                select(Customer).where(Customer.id == sub.customer_id)
            )
            customer = customer_result.scalar_one_or_none()
            if customer:
                customer.mrr = 0
                customer.arr = 0
                customer.is_active = False

                alert = Alert(
                    organization_id=org_id,
                    alert_type="churn_risk",
                    severity="critical",
                    title=f"Customer churned: {customer.name}",
                    message=f"{customer.name} has cancelled their subscription.",
                    customer_id=customer.id,
                    channels=["in_app", "email", "slack"],
                )
                session.add(alert)

            await session.commit()
            logger.info(f"Subscription cancelled via webhook: {data.get('id')}")


async def handle_invoice_paid(data: Dict, org_id: UUID):
    """Process invoice.paid event."""
    async with AsyncSessionLocal() as session:
        customer_result = await session.execute(
            select(Customer).where(and_(
                Customer.organization_id == org_id,
                Customer.stripe_customer_id == data.get("customer"),
            ))
        )
        customer = customer_result.scalar_one_or_none()

        invoice = Invoice(
            customer_id=customer.id if customer else None,
            organization_id=org_id,
            stripe_invoice_id=data.get("id"),
            amount_due=data.get("amount_due", 0) / 100,
            amount_paid=data.get("amount_paid", 0) / 100,
            currency=data.get("currency", "usd"),
            status="paid",
            paid_at=datetime.now(timezone.utc),
        )
        session.add(invoice)
        await session.commit()
        logger.info(f"Invoice paid via webhook: {data.get('id')}")


async def handle_invoice_payment_failed(data: Dict, org_id: UUID):
    """Process invoice.payment_failed event."""
    async with AsyncSessionLocal() as session:
        customer_result = await session.execute(
            select(Customer).where(and_(
                Customer.organization_id == org_id,
                Customer.stripe_customer_id == data.get("customer"),
            ))
        )
        customer = customer_result.scalar_one_or_none()

        payment = PaymentAttempt(
            customer_id=customer.id if customer else None,
            organization_id=org_id,
            stripe_payment_intent_id=data.get("payment_intent"),
            amount=data.get("amount_due", 0) / 100,
            currency=data.get("currency", "usd"),
            status="failed",
            failure_code=data.get("last_finalization_error", {}).get("code", "unknown"),
            failure_message=data.get("last_finalization_error", {}).get("message", ""),
            attempted_at=datetime.now(timezone.utc),
        )
        session.add(payment)

        # create alert
        if customer:
            alert = Alert(
                organization_id=org_id,
                alert_type="payment_failure",
                severity="high",
                title=f"Payment failed: {customer.name}",
                message=f"Payment of ${data.get('amount_due', 0) / 100:,.2f} failed for {customer.name}.",
                customer_id=customer.id,
                channels=["in_app", "email"],
            )
            session.add(alert)

        await session.commit()
        logger.info(f"Payment failure via webhook: {data.get('id')}")


async def handle_charge_dispute_created(data: Dict, org_id: UUID):
    """Process charge.dispute.created event."""
    async with AsyncSessionLocal() as session:
        alert = Alert(
            organization_id=org_id,
            alert_type="payment_failure",
            severity="critical",
            title=f"Dispute opened: ${data.get('amount', 0) / 100:,.2f}",
            message=f"A charge dispute has been opened for ${data.get('amount', 0) / 100:,.2f}. "
                    f"Reason: {data.get('reason', 'unknown')}. Respond before deadline.",
            channels=["in_app", "email", "slack"],
        )
        session.add(alert)
        await session.commit()
        logger.info(f"Dispute created via webhook: {data.get('id')}")


# event router

EVENT_HANDLERS = {
    "customer.created": handle_customer_created,
    "customer.updated": handle_customer_updated,
    "customer.deleted": handle_customer_deleted,
    "customer.subscription.created": handle_subscription_created,
    "customer.subscription.updated": handle_subscription_updated,
    "customer.subscription.deleted": handle_subscription_deleted,
    "invoice.paid": handle_invoice_paid,
    "invoice.payment_failed": handle_invoice_payment_failed,
    "charge.dispute.created": handle_charge_dispute_created,
}


@router.post("/stripe")
async def stripe_webhook(
    request: Request,
    stripe_signature: Optional[str] = Header(None, alias="Stripe-Signature"),
):
    """
    Handle incoming Stripe webhook events.
    Verifies signature, routes to appropriate handler.
    """
    payload = await request.body()

    # verify signature
    if not _verify_webhook_signature(
        payload, stripe_signature or "", settings.STRIPE_WEBHOOK_SECRET
    ):
        raise HTTPException(status_code=400, detail="Invalid signature")

    try:
        import json
        event = json.loads(payload)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid payload")

    event_type = event.get("type")
    data = event.get("data", {}).get("object", {})
    account = event.get("account")  # Connected account ID

    logger.info(f"Webhook received: {event_type} (account: {account})")

    # route to handler
    handler = EVENT_HANDLERS.get(event_type)
    if handler:
        # look up org from stripe account
        if account:
            org_id = await _get_org_for_stripe_account(account)
        else:
            # for direct account webhooks (billing for uranys itself)
            org_id = None

        if org_id:
            try:
                await handler(data, org_id)

                # audit log
                async with AsyncSessionLocal() as session:
                    audit = AuditLog(
                        organization_id=org_id,
                        action=f"webhook.{event_type}",
                        resource_type="stripe_event",
                        resource_id=event.get("id"),
                        details={"event_type": event_type},
                    )
                    session.add(audit)
                    await session.commit()

            except Exception as e:
                logger.error(f"Webhook handler error: {event_type} — {e}")
                raise HTTPException(status_code=500, detail="Handler error")
        else:
            logger.warning(f"No org found for Stripe account: {account}")
    else:
        logger.info(f"Unhandled webhook event: {event_type}")

    return {"received": True}
