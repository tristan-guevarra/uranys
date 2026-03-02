"""
URANYS Seed Data Generator
Creates realistic SaaS customer data for demo purposes.
"""
import random
import uuid
from datetime import datetime, timedelta, timezone
from app.db.session import sync_engine, SyncSessionLocal
from app.models.models import *
from app.core.security import hash_password
from app.ml.engine import ChurnRiskModel, ExpansionScorer
import logging

logger = logging.getLogger(__name__)

# constants

COMPANY_NAMES = [
    "Acme Corp", "TechVault", "CloudSphere", "DataPulse", "NexGen Solutions",
    "ByteForge", "Quantum Labs", "Pinnacle SaaS", "Velocity IO", "ScaleGrid",
    "FlowStack", "CipherWorks", "Meridian Tech", "Apex Digital", "NovaCloud",
    "TrueMetrics", "PivotPoint AI", "StackHarbor", "LuminAI", "ZenithOps",
    "Cobalt Systems", "IronPeak", "Prism Analytics", "SkyBridge", "CoreStream",
    "Helios Data", "Atlas Engineering", "Forge & Co", "Redwood Labs", "OmniPath",
    "Stratos Inc", "PulseOps", "Catalyst HQ", "ArcPoint", "BrightEdge AI",
    "Summit Cloud", "Echo Systems", "Frontier Tech", "Vertex Solutions", "BluePrint SaaS",
    "Harbr Analytics", "Keystone Digital", "MintOps", "Nexis Platform", "Orbit Labs",
    "Paragon AI", "Quasar Tech", "Relay Systems", "Sentry Cloud", "Tidal Wave Tech",
]

FIRST_NAMES = [
    "James", "Sarah", "Michael", "Emily", "David", "Jessica", "Robert", "Ashley",
    "William", "Amanda", "Richard", "Stephanie", "Joseph", "Nicole", "Thomas", "Rachel",
    "Daniel", "Lauren", "Matthew", "Megan", "Andrew", "Samantha", "Kevin", "Brittany",
]

LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
    "Rodriguez", "Martinez", "Anderson", "Taylor", "Thomas", "Hernandez", "Moore",
    "Martin", "Jackson", "Thompson", "White", "Lopez", "Lee", "Clark", "Hall", "Allen",
]

PLAN_TIERS = [
    {"name": "Starter", "tier": "starter", "base_price": 49, "weight": 0.3},
    {"name": "Growth", "tier": "growth", "base_price": 199, "weight": 0.35},
    {"name": "Pro", "tier": "pro", "base_price": 399, "weight": 0.2},
    {"name": "Scale", "tier": "scale", "base_price": 799, "weight": 0.1},
    {"name": "Enterprise", "tier": "enterprise", "base_price": 1499, "weight": 0.05},
]

FAILURE_CODES = [
    "card_declined", "insufficient_funds", "expired_card",
    "processing_error", "authentication_required",
]


def generate_seed_data():
    """Generate comprehensive seed data."""
    session = SyncSessionLocal()
    try:
        # check if data already exists
        existing = session.query(User).first()
        if existing:
            logger.info("Seed data already exists, skipping...")
            return

        logger.info("🌱 Generating URANYS seed data...")
        now = datetime.now(timezone.utc)

        # create billing plans
        plans = []
        plan_configs = [
            {
                "name": "Starter", "slug": "starter", "price_monthly": 99,
                "price_yearly": 948, "max_customers": 100, "max_users": 3,
                "sort_order": 1, "features": {
                    "risk_scoring": True, "basic_alerts": True,
                    "dashboard": True, "api_access": False,
                    "custom_models": False, "playbooks": False,
                    "slack_integration": False,
                },
            },
            {
                "name": "Growth", "slug": "growth", "price_monthly": 299,
                "price_yearly": 2868, "max_customers": 500, "max_users": 10,
                "sort_order": 2, "features": {
                    "risk_scoring": True, "basic_alerts": True,
                    "dashboard": True, "api_access": True,
                    "custom_models": True, "playbooks": True,
                    "slack_integration": True, "cohort_analysis": True,
                    "concentration_risk": True,
                },
            },
            {
                "name": "Scale", "slug": "scale", "price_monthly": 799,
                "price_yearly": 7668, "max_customers": 5000, "max_users": 50,
                "sort_order": 3, "features": {
                    "risk_scoring": True, "basic_alerts": True,
                    "dashboard": True, "api_access": True,
                    "custom_models": True, "playbooks": True,
                    "slack_integration": True, "cohort_analysis": True,
                    "concentration_risk": True, "revenue_forecasting": True,
                    "white_label": True, "dedicated_support": True,
                    "sla": True,
                },
            },
        ]

        for pc in plan_configs:
            plan = BillingPlan(**pc)
            session.add(plan)
            plans.append(plan)

        # create feature flags
        flags = [
            {"key": "revenue_forecasting", "name": "Revenue Forecasting", "is_enabled": True, "percentage": 100},
            {"key": "ai_playbooks", "name": "AI-Powered Playbooks", "is_enabled": True, "percentage": 80},
            {"key": "slack_alerts", "name": "Slack Alert Integration", "is_enabled": True, "percentage": 100},
            {"key": "cohort_analysis_v2", "name": "Cohort Analysis v2", "is_enabled": False, "percentage": 0},
            {"key": "custom_ml_models", "name": "Custom ML Models", "is_enabled": True, "percentage": 50},
            {"key": "dark_mode", "name": "Dark Mode", "is_enabled": True, "percentage": 100},
            {"key": "export_pdf", "name": "Export to PDF", "is_enabled": True, "percentage": 100},
            {"key": "api_v2", "name": "API v2 Beta", "is_enabled": False, "percentage": 0},
        ]
        for f in flags:
            session.add(FeatureFlag(**f))

        # create demo user and org
        demo_user = User(
            email="demo@uranys.io",
            password_hash=hash_password("demo1234"),
            first_name="Alex",
            last_name="Morgan",
            is_active=True,
            is_superadmin=True,
            email_verified=True,
            email_verified_at=now,
            last_login_at=now,
        )
        session.add(demo_user)
        session.flush()

        demo_org = Organization(
            name="Acme SaaS Inc.",
            slug="acme-saas-inc",
            website="https://acmesaas.io",
            industry="B2B SaaS",
            size="50-200",
            plan=OrgPlan.GROWTH,
            trial_ends_at=now + timedelta(days=14),
            onboarding_completed=True,
            onboarding_step=4,
            settings={
                "email_alerts": True,
                "slack_alerts": False,
                "churn_risk_threshold": 70,
                "alert_types": ["churn_risk", "payment_failure", "concentration_risk"],
            },
        )
        session.add(demo_org)
        session.flush()

        # membership
        membership = Membership(
            user_id=demo_user.id,
            organization_id=demo_org.id,
            role=UserRole.ADMIN,
            is_default=True,
            joined_at=now - timedelta(days=90),
        )
        session.add(membership)

        # add team members
        for i in range(4):
            fn = random.choice(FIRST_NAMES)
            ln = random.choice(LAST_NAMES)
            team_user = User(
                email=f"{fn.lower()}.{ln.lower()}@acmesaas.io",
                password_hash=hash_password("team1234"),
                first_name=fn,
                last_name=ln,
                is_active=True,
                email_verified=True,
            )
            session.add(team_user)
            session.flush()
            session.add(Membership(
                user_id=team_user.id,
                organization_id=demo_org.id,
                role=UserRole.MEMBER if i > 0 else UserRole.ADMIN,
                invited_by=demo_user.id,
                joined_at=now - timedelta(days=random.randint(10, 80)),
            ))

        # stripe account (mock)
        stripe_account = StripeAccount(
            organization_id=demo_org.id,
            stripe_account_id="acct_demo_1234567890",
            access_token="sk_test_demo_token",
            livemode=False,
            scope="read_only",
            last_sync_at=now - timedelta(hours=2),
            sync_status=SyncStatus.COMPLETED,
            is_active=True,
        )
        session.add(stripe_account)
        session.flush()

        # add sync log
        session.add(StripeSyncLog(
            stripe_account_id=stripe_account.id,
            sync_type="full",
            status=SyncStatus.COMPLETED,
            records_synced=150,
            started_at=now - timedelta(hours=2),
            completed_at=now - timedelta(hours=1, minutes=45),
        ))

        # generate customers
        churn_model = ChurnRiskModel()
        expansion_scorer = ExpansionScorer()
        customers_created = []

        for i in range(50):
            company = COMPANY_NAMES[i] if i < len(COMPANY_NAMES) else f"Company {i+1}"
            plan = random.choices(PLAN_TIERS, weights=[p["weight"] for p in PLAN_TIERS])[0]

            # vary customer health profiles
            profile = random.choice(["healthy", "healthy", "at_risk", "healthy", "declining", "expanding", "healthy"])

            tenure = random.randint(1, 36)
            base_mrr = plan["base_price"] * random.uniform(0.8, 1.5)
            discount = random.choice([0, 0, 0, 10, 15, 20, 25, 30, 50]) if profile != "healthy" else random.choice([0, 0, 0, 5, 10])
            mrr = base_mrr * (1 - discount / 100)

            if profile == "at_risk":
                login_count = random.randint(0, 5)
                usage = random.uniform(10, 35)
                support_tickets = random.randint(3, 12)
            elif profile == "declining":
                login_count = random.randint(2, 10)
                usage = random.uniform(20, 50)
                support_tickets = random.randint(2, 8)
            elif profile == "expanding":
                login_count = random.randint(15, 30)
                usage = random.uniform(75, 98)
                support_tickets = random.randint(0, 2)
            else:
                login_count = random.randint(8, 25)
                usage = random.uniform(40, 80)
                support_tickets = random.randint(0, 4)

            first_payment = now - timedelta(days=tenure * 30 + random.randint(0, 15))

            customer = Customer(
                organization_id=demo_org.id,
                stripe_customer_id=f"cus_demo_{uuid.uuid4().hex[:12]}",
                email=f"billing@{company.lower().replace(' ', '').replace('&', '')}.io",
                name=f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}",
                company=company,
                mrr=round(mrr, 2),
                arr=round(mrr * 12, 2),
                currency="usd",
                plan_name=plan["name"],
                plan_tier=plan["tier"],
                discount_percent=discount,
                first_payment_at=first_payment,
                tenure_months=tenure,
                support_tickets=support_tickets,
                login_count_30d=login_count,
                usage_percent=round(usage, 1),
                team_size=random.randint(1, 50),
                is_active=profile != "at_risk" or random.random() > 0.3,
            )
            session.add(customer)
            session.flush()
            customers_created.append(customer)

            # create subscription
            sub_status = SubscriptionStatus.ACTIVE
            if profile == "at_risk":
                sub_status = random.choice([SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE])

            subscription = Subscription(
                customer_id=customer.id,
                organization_id=demo_org.id,
                stripe_subscription_id=f"sub_demo_{uuid.uuid4().hex[:12]}",
                status=sub_status,
                plan_id=f"plan_{plan['tier']}",
                plan_name=plan["name"],
                plan_amount=plan["base_price"],
                plan_interval="month",
                quantity=max(1, customer.team_size // 5),
                discount_percent=discount,
                current_period_start=now - timedelta(days=random.randint(0, 28)),
                current_period_end=now + timedelta(days=random.randint(1, 30)),
                cancel_at_period_end=profile == "at_risk" and random.random() > 0.7,
            )
            session.add(subscription)

            # generate invoices (last 6 months)
            for m in range(min(tenure, 6)):
                inv_date = now - timedelta(days=30 * m)
                invoice = Invoice(
                    customer_id=customer.id,
                    organization_id=demo_org.id,
                    stripe_invoice_id=f"in_demo_{uuid.uuid4().hex[:12]}",
                    amount_due=round(mrr, 2),
                    amount_paid=round(mrr, 2) if random.random() > 0.05 else 0,
                    currency="usd",
                    status="paid" if random.random() > 0.08 else "open",
                    period_start=inv_date - timedelta(days=30),
                    period_end=inv_date,
                    paid_at=inv_date if random.random() > 0.08 else None,
                )
                session.add(invoice)

            # generate payment attempts
            num_payments = random.randint(3, 12)
            failed_count = 0
            for p in range(num_payments):
                pay_date = now - timedelta(days=random.randint(0, 180))
                is_failed = (profile in ["at_risk", "declining"] and random.random() > 0.5) or random.random() > 0.9
                if is_failed:
                    failed_count += 1

                payment = PaymentAttempt(
                    customer_id=customer.id,
                    organization_id=demo_org.id,
                    stripe_payment_intent_id=f"pi_demo_{uuid.uuid4().hex[:12]}",
                    amount=round(mrr, 2),
                    currency="usd",
                    status=PaymentStatus.FAILED if is_failed else PaymentStatus.SUCCEEDED,
                    failure_code=random.choice(FAILURE_CODES) if is_failed else None,
                    failure_message="Payment could not be processed" if is_failed else None,
                    attempt_number=random.randint(1, 3) if is_failed else 1,
                    attempted_at=pay_date,
                )
                session.add(payment)

            # generate usage metrics
            for d in range(30):
                metric_date = now - timedelta(days=d)
                session.add(UsageMetric(
                    customer_id=customer.id,
                    organization_id=demo_org.id,
                    metric_name="api_calls",
                    metric_value=random.randint(100, 10000) * (usage / 100),
                    recorded_at=metric_date,
                ))

            # score customer
            customer_data = {
                "login_count_30d": login_count,
                "usage_percent": usage,
                "failed_payments": failed_count,
                "total_payments": num_payments,
                "tenure_months": tenure,
                "plan_tier": plan["tier"],
                "discount_percent": discount,
                "support_tickets": support_tickets,
                "mrr": float(customer.mrr),
                "team_size": customer.team_size,
            }

            churn_result = churn_model.predict(customer_data)
            session.add(ChurnScore(
                customer_id=customer.id,
                organization_id=demo_org.id,
                score=churn_result.score,
                risk_level=RiskLevel(churn_result.risk_level),
                factors=churn_result.factors,
                model_version=churn_result.model_version,
                scored_at=now,
            ))

            exp_result = expansion_scorer.score(customer_data)
            session.add(ExpansionScore(
                customer_id=customer.id,
                organization_id=demo_org.id,
                upsell_probability=exp_result.upsell_probability,
                suggested_plan=exp_result.suggested_plan,
                revenue_delta=exp_result.revenue_delta,
                factors=exp_result.factors,
                scored_at=now,
            ))

        # generate revenue forecasts
        total_mrr = sum(float(c.mrr) for c in customers_created if c.is_active)
        for i in range(1, 4):
            forecast_date = now + timedelta(days=30 * i)
            growth_factor = 1 + (random.uniform(0.02, 0.06) * i)
            predicted = total_mrr * growth_factor
            session.add(RevenueForecast(
                organization_id=demo_org.id,
                forecast_date=forecast_date,
                predicted_mrr=round(predicted, 2),
                lower_bound=round(predicted * 0.88, 2),
                upper_bound=round(predicted * 1.12, 2),
                confidence=0.95,
                model_type="linear_trend",
            ))

        # generate alerts
        alert_configs = [
            {
                "alert_type": AlertType.CHURN_RISK,
                "severity": RiskLevel.CRITICAL,
                "title": "Critical churn risk: TechVault",
                "message": "TechVault (ARR $47,880) has 92/100 risk score. Usage dropped 68% in 30 days. No logins in 14 days.",
            },
            {
                "alert_type": AlertType.PAYMENT_FAILURE,
                "severity": RiskLevel.HIGH,
                "title": "Payment failure cluster detected",
                "message": "7 failed payments in the last 48 hours across 4 accounts. Total at-risk MRR: $4,250.",
            },
            {
                "alert_type": AlertType.CONCENTRATION_RISK,
                "severity": RiskLevel.HIGH,
                "title": "Revenue concentration threshold crossed",
                "message": "Top 5 customers now represent 52% of total MRR. Fragility index increased to 73.",
            },
            {
                "alert_type": AlertType.EXPANSION_OPPORTUNITY,
                "severity": RiskLevel.LOW,
                "title": "Expansion opportunity: ScaleGrid",
                "message": "ScaleGrid is at 94% usage capacity with 15 active users. High probability (87%) of upgrading to Enterprise.",
            },
            {
                "alert_type": AlertType.CHURN_RISK,
                "severity": RiskLevel.HIGH,
                "title": "Renewal risk: CloudSphere",
                "message": "CloudSphere contract renews in 45 days. Risk score 78/100. Champion left the company.",
            },
            {
                "alert_type": AlertType.DOWNGRADE_DRIFT,
                "severity": RiskLevel.MEDIUM,
                "title": "Downgrade pattern detected",
                "message": "3 accounts downgraded from Growth to Starter in the past 2 weeks. Combined MRR impact: -$450.",
            },
        ]

        for ac in alert_configs:
            alert = Alert(
                organization_id=demo_org.id,
                channels=["in_app", "email"],
                is_read=random.random() > 0.6,
                **ac,
            )
            session.add(alert)

        # generate playbooks
        playbook_configs = [
            {
                "name": "High-Risk Churn Prevention",
                "description": "Automated sequence for customers with risk score > 70",
                "trigger_type": "churn_risk",
                "trigger_conditions": {"min_risk_score": 70, "min_arr": 5000},
                "actions": [
                    {"type": "email", "delay_days": 0, "template": "executive_outreach"},
                    {"type": "task", "delay_days": 1, "template": "schedule_review_call"},
                    {"type": "email", "delay_days": 3, "template": "value_proposition"},
                    {"type": "slack", "delay_days": 5, "template": "escalation_notice"},
                ],
                "status": PlaybookStatus.ACTIVE,
                "runs_count": 23,
                "success_count": 14,
            },
            {
                "name": "Failed Payment Recovery",
                "description": "Smart retry sequence for failed payments",
                "trigger_type": "payment_failure",
                "trigger_conditions": {"min_amount": 100},
                "actions": [
                    {"type": "retry", "delay_days": 0, "strategy": "immediate"},
                    {"type": "email", "delay_days": 1, "template": "payment_failed_notice"},
                    {"type": "retry", "delay_days": 3, "strategy": "retry_with_notification"},
                    {"type": "email", "delay_days": 5, "template": "update_payment_method"},
                    {"type": "retry", "delay_days": 7, "strategy": "final_attempt"},
                ],
                "status": PlaybookStatus.ACTIVE,
                "runs_count": 45,
                "success_count": 31,
            },
            {
                "name": "Expansion Nurture",
                "description": "Nurture high-usage customers toward upgrades",
                "trigger_type": "expansion_opportunity",
                "trigger_conditions": {"min_upsell_probability": 0.6, "min_usage_percent": 75},
                "actions": [
                    {"type": "email", "delay_days": 0, "template": "usage_insights"},
                    {"type": "task", "delay_days": 3, "template": "personalized_demo"},
                    {"type": "email", "delay_days": 7, "template": "upgrade_offer"},
                ],
                "status": PlaybookStatus.ACTIVE,
                "runs_count": 12,
                "success_count": 5,
            },
            {
                "name": "New Customer Onboarding",
                "description": "Welcome sequence for new customers",
                "trigger_type": "new_customer",
                "trigger_conditions": {"tenure_days_max": 7},
                "actions": [
                    {"type": "email", "delay_days": 0, "template": "welcome"},
                    {"type": "email", "delay_days": 2, "template": "getting_started"},
                    {"type": "task", "delay_days": 5, "template": "check_in_call"},
                    {"type": "email", "delay_days": 14, "template": "tips_and_tricks"},
                ],
                "status": PlaybookStatus.DRAFT,
                "runs_count": 0,
                "success_count": 0,
            },
        ]

        for pc in playbook_configs:
            session.add(Playbook(
                organization_id=demo_org.id,
                created_by=demo_user.id,
                **pc,
            ))

        # generate notifications
        notif_configs = [
            {"title": "Risk score updated", "message": "12 customers scored. 3 new high-risk accounts.", "type": "risk_update"},
            {"title": "Playbook completed", "message": "High-Risk Churn Prevention ran for TechVault.", "type": "playbook"},
            {"title": "Stripe sync complete", "message": "150 records synced from your Stripe account.", "type": "sync"},
            {"title": "Weekly digest", "message": "Your weekly revenue health report is ready.", "type": "digest"},
            {"title": "New expansion opportunity", "message": "ScaleGrid identified as expansion candidate.", "type": "expansion"},
        ]

        for nc in notif_configs:
            session.add(Notification(
                organization_id=demo_org.id,
                user_id=demo_user.id,
                is_read=random.random() > 0.5,
                link="/dashboard/overview",
                **nc,
            ))

        # audit logs
        audit_actions = [
            ("user.login", "user", "Login from 192.168.1.1"),
            ("stripe.sync", "integration", "Full sync completed"),
            ("playbook.executed", "playbook", "Churn prevention playbook ran"),
            ("settings.updated", "organization", "Notification settings changed"),
            ("member.invited", "membership", "Invited sarah@acmesaas.io"),
            ("risk.scored", "customer", "Batch scoring: 50 customers"),
        ]

        for action, resource_type, detail in audit_actions:
            session.add(AuditLog(
                organization_id=demo_org.id,
                user_id=demo_user.id,
                action=action,
                resource_type=resource_type,
                details={"description": detail},
                ip_address="192.168.1.1",
            ))

        session.commit()
        logger.info(f"✅ Seed data created: 50 customers, 6 alerts, 4 playbooks")
        print("✅ URANYS seed data generated successfully!")
        print(f"   Demo login: demo@uranys.io / demo1234")
        print(f"   Customers: {len(customers_created)}")
        print(f"   Organization: {demo_org.name}")

    except Exception as e:
        session.rollback()
        logger.error(f"❌ Error generating seed data: {e}")
        raise
    finally:
        session.close()


if __name__ == "__main__":
    generate_seed_data()
