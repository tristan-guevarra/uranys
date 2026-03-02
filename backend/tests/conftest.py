"""
URANYS Test Configuration
Shared fixtures for unit and integration tests.
"""
import pytest
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Dict, List
from uuid import uuid4


# ─── Async event loop ───
@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


# ─── Sample customer data ───
@pytest.fixture
def sample_customer() -> Dict:
    return {
        "id": str(uuid4()),
        "name": "Acme Corp",
        "email": "billing@acme.com",
        "mrr": 499.00,
        "arr": 5988.00,
        "plan_name": "Growth",
        "plan_tier": "growth",
        "discount_percent": 0,
        "tenure_months": 12,
        "login_count_30d": 45,
        "usage_percent": 0.72,
        "team_size": 8,
        "support_tickets": 2,
    }


@pytest.fixture
def high_risk_customer() -> Dict:
    """Customer with high churn risk indicators."""
    return {
        "id": str(uuid4()),
        "name": "Declining Inc",
        "email": "billing@declining.com",
        "mrr": 299.00,
        "arr": 3588.00,
        "plan_name": "Starter",
        "plan_tier": "starter",
        "discount_percent": 30,
        "tenure_months": 3,
        "login_count_30d": 2,
        "usage_percent": 0.15,
        "team_size": 1,
        "support_tickets": 8,
    }


@pytest.fixture
def expansion_candidate() -> Dict:
    """Customer with high expansion potential."""
    return {
        "id": str(uuid4()),
        "name": "RocketGrowth Ltd",
        "email": "billing@rocketgrowth.com",
        "mrr": 199.00,
        "arr": 2388.00,
        "plan_name": "Starter",
        "plan_tier": "starter",
        "discount_percent": 0,
        "tenure_months": 8,
        "login_count_30d": 120,
        "usage_percent": 0.95,
        "team_size": 15,
        "support_tickets": 0,
    }


@pytest.fixture
def customer_portfolio() -> List[Dict]:
    """A mix of customers for portfolio-level testing."""
    return [
        {"name": "Big Enterprise", "mrr": 2499.00, "plan_tier": "scale", "login_count_30d": 80, "usage_percent": 0.65, "tenure_months": 24, "discount_percent": 10, "support_tickets": 1, "team_size": 20},
        {"name": "Growing Startup", "mrr": 499.00, "plan_tier": "growth", "login_count_30d": 60, "usage_percent": 0.88, "tenure_months": 6, "discount_percent": 0, "support_tickets": 0, "team_size": 12},
        {"name": "At Risk Co", "mrr": 299.00, "plan_tier": "starter", "login_count_30d": 5, "usage_percent": 0.10, "tenure_months": 4, "discount_percent": 25, "support_tickets": 6, "team_size": 2},
        {"name": "Stable Corp", "mrr": 799.00, "plan_tier": "growth", "login_count_30d": 40, "usage_percent": 0.55, "tenure_months": 18, "discount_percent": 0, "support_tickets": 2, "team_size": 8},
        {"name": "New Customer", "mrr": 99.00, "plan_tier": "starter", "login_count_30d": 30, "usage_percent": 0.40, "tenure_months": 1, "discount_percent": 0, "support_tickets": 0, "team_size": 3},
    ]


@pytest.fixture
def failed_payments() -> List[Dict]:
    """Sample failed payment data for recovery analysis."""
    return [
        {"failure_code": "insufficient_funds", "amount": 299.00, "attempted_at": "2025-01-15"},
        {"failure_code": "insufficient_funds", "amount": 499.00, "attempted_at": "2025-01-15"},
        {"failure_code": "expired_card", "amount": 199.00, "attempted_at": "2025-01-14"},
        {"failure_code": "expired_card", "amount": 799.00, "attempted_at": "2025-01-13"},
        {"failure_code": "processing_error", "amount": 149.00, "attempted_at": "2025-01-15"},
        {"failure_code": "authentication_required", "amount": 399.00, "attempted_at": "2025-01-12"},
        {"failure_code": "insufficient_funds", "amount": 599.00, "attempted_at": "2025-01-11"},
    ]


@pytest.fixture
def historical_mrr() -> List[Dict]:
    """Monthly MRR history for forecasting."""
    base = 45000
    data = []
    for i in range(12):
        month = datetime(2024, i + 1, 1, tzinfo=timezone.utc)
        # Steady growth with slight noise
        mrr = base + i * 2200 + (i % 3) * 500
        data.append({"date": month, "mrr": mrr})
    return data


@pytest.fixture
def webhook_customer_created_event() -> Dict:
    """Stripe customer.created webhook payload."""
    return {
        "id": "evt_test_123",
        "type": "customer.created",
        "data": {
            "object": {
                "id": "cus_test_456",
                "email": "new@customer.com",
                "name": "New Customer Inc",
                "metadata": {"company": "New Customer Inc"},
            }
        },
        "account": "acct_test_789",
    }


@pytest.fixture
def webhook_payment_failed_event() -> Dict:
    """Stripe invoice.payment_failed webhook payload."""
    return {
        "id": "evt_test_payment_fail",
        "type": "invoice.payment_failed",
        "data": {
            "object": {
                "id": "in_test_789",
                "customer": "cus_test_456",
                "amount_due": 29900,
                "currency": "usd",
                "payment_intent": "pi_test_123",
                "last_finalization_error": {
                    "code": "card_declined",
                    "message": "Your card was declined.",
                },
            }
        },
        "account": "acct_test_789",
    }
