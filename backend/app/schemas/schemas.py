from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from uuid import UUID
from enum import Enum


# enums

class UserRoleEnum(str, Enum):
    ADMIN = "admin"
    MEMBER = "member"
    VIEWER = "viewer"

class RiskLevelEnum(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class PlaybookStatusEnum(str, Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


# auth schemas

class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    org_name: str = Field(..., min_length=1, max_length=255)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: "UserResponse"

class RefreshRequest(BaseModel):
    refresh_token: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    password: str = Field(..., min_length=8)


# user schemas

class UserResponse(BaseModel):
    id: UUID
    email: str
    first_name: str
    last_name: str
    avatar_url: Optional[str] = None
    is_active: bool
    is_superadmin: bool
    created_at: datetime

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    first_name: Optional[str] = Field(None, max_length=100)
    last_name: Optional[str] = Field(None, max_length=100)
    avatar_url: Optional[str] = None


# organization schemas

class OrgCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    website: Optional[str] = None
    industry: Optional[str] = None
    size: Optional[str] = None

class OrgResponse(BaseModel):
    id: UUID
    name: str
    slug: str
    logo_url: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    size: Optional[str] = None
    plan: str
    trial_ends_at: Optional[datetime] = None
    onboarding_completed: bool
    onboarding_step: int
    settings: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True

class OrgUpdate(BaseModel):
    name: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    size: Optional[str] = None
    settings: Optional[dict] = None


# membership schemas

class InviteRequest(BaseModel):
    email: EmailStr
    role: UserRoleEnum = UserRoleEnum.MEMBER

class MembershipResponse(BaseModel):
    id: UUID
    user_id: UUID
    organization_id: UUID
    role: str
    is_default: bool
    joined_at: Optional[datetime] = None
    user: Optional[UserResponse] = None

    class Config:
        from_attributes = True


# customer schemas

class CustomerResponse(BaseModel):
    id: UUID
    stripe_customer_id: str
    email: Optional[str] = None
    name: Optional[str] = None
    company: Optional[str] = None
    mrr: float
    arr: float
    currency: str
    plan_name: Optional[str] = None
    plan_tier: Optional[str] = None
    discount_percent: float
    tenure_months: int
    support_tickets: int
    login_count_30d: int
    usage_percent: float
    team_size: int
    is_active: bool
    created_at: datetime
    churn_score: Optional["ChurnScoreResponse"] = None
    expansion_score: Optional["ExpansionScoreResponse"] = None

    class Config:
        from_attributes = True

class CustomerListResponse(BaseModel):
    customers: List[CustomerResponse]
    total: int
    page: int
    per_page: int


# churn score schemas

class ChurnScoreResponse(BaseModel):
    id: UUID
    score: float
    risk_level: str
    factors: dict
    model_version: str
    scored_at: datetime

    class Config:
        from_attributes = True


# expansion score schemas

class ExpansionScoreResponse(BaseModel):
    id: UUID
    upsell_probability: float
    suggested_plan: Optional[str] = None
    revenue_delta: float
    factors: dict
    scored_at: datetime

    class Config:
        from_attributes = True


# revenue forecast schemas

class RevenueForecastResponse(BaseModel):
    id: UUID
    forecast_date: datetime
    predicted_mrr: float
    lower_bound: float
    upper_bound: float
    confidence: float
    model_type: str
    generated_at: datetime

    class Config:
        from_attributes = True


# dashboard schemas

class ExecutiveOverviewResponse(BaseModel):
    total_mrr: float
    total_arr: float
    revenue_at_risk: float
    expansion_potential: float
    recovery_gap: float
    health_score: float
    health_grade: str
    total_customers: int
    active_customers: int
    churned_customers_30d: int
    new_customers_30d: int
    net_revenue_retention: float
    mrr_trend: List[Dict[str, Any]]
    risk_distribution: Dict[str, int]
    top_alerts: List[Dict[str, Any]]

class CohortDataResponse(BaseModel):
    cohorts: List[Dict[str, Any]]
    retention_curves: List[Dict[str, Any]]

class ConcentrationRiskResponse(BaseModel):
    top_5_revenue_percent: float
    top_10_revenue_percent: float
    fragility_index: float
    herfindahl_index: float
    revenue_distribution: List[Dict[str, Any]]
    dependency_warnings: List[str]

class PaymentAnalyticsResponse(BaseModel):
    total_failed: int
    total_recovered: int
    recovery_rate: float
    failure_reasons: List[Dict[str, Any]]
    retry_timeline: List[Dict[str, Any]]
    recovery_gap_amount: float


# alert schemas

class AlertResponse(BaseModel):
    id: UUID
    alert_type: str
    severity: str
    title: str
    message: str
    customer_id: Optional[UUID] = None
    channels: list
    is_read: bool
    is_resolved: bool
    resolved_at: Optional[datetime] = None
    metadata: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True

class AlertUpdate(BaseModel):
    is_read: Optional[bool] = None
    is_resolved: Optional[bool] = None


# playbook schemas

class PlaybookCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    trigger_type: str
    trigger_conditions: dict = {}
    actions: list = []

class PlaybookResponse(BaseModel):
    id: UUID
    name: str
    description: Optional[str] = None
    trigger_type: str
    trigger_conditions: dict
    actions: list
    status: str
    created_by: UUID
    runs_count: int
    success_count: int
    last_run_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True

class PlaybookUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    trigger_conditions: Optional[dict] = None
    actions: Optional[list] = None
    status: Optional[PlaybookStatusEnum] = None


# notification schemas

class NotificationResponse(BaseModel):
    id: UUID
    title: str
    message: str
    type: str
    link: Optional[str] = None
    is_read: bool
    read_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


# audit log schemas

class AuditLogResponse(BaseModel):
    id: UUID
    user_id: Optional[UUID] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    details: Optional[dict] = None
    ip_address: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# feature flag schemas

class FeatureFlagResponse(BaseModel):
    id: UUID
    key: str
    name: str
    description: Optional[str] = None
    is_enabled: bool
    rules: Optional[dict] = None
    percentage: int

    class Config:
        from_attributes = True

class FeatureFlagUpdate(BaseModel):
    is_enabled: Optional[bool] = None
    rules: Optional[dict] = None
    percentage: Optional[int] = None


# billing schemas

class BillingPlanResponse(BaseModel):
    id: UUID
    name: str
    slug: str
    price_monthly: float
    price_yearly: float
    max_customers: int
    max_users: int
    features: dict
    is_active: bool

    class Config:
        from_attributes = True

class CreateCheckoutRequest(BaseModel):
    plan_slug: str
    billing_interval: str = "monthly"

class BillingPortalRequest(BaseModel):
    return_url: Optional[str] = None


# onboarding schemas

class OnboardingStepUpdate(BaseModel):
    step: int
    completed: bool = True

class StripeConnectRequest(BaseModel):
    authorization_code: str


# settings schemas

class NotificationSettingsUpdate(BaseModel):
    email_alerts: bool = True
    slack_alerts: bool = False
    slack_webhook_url: Optional[str] = None
    alert_types: List[str] = []
    churn_risk_threshold: int = 70

class ModelWeightsUpdate(BaseModel):
    login_frequency_weight: float = 0.15
    usage_drop_weight: float = 0.25
    payment_failure_weight: float = 0.20
    tenure_weight: float = 0.10
    plan_tier_weight: float = 0.10
    discount_weight: float = 0.10
    support_ticket_weight: float = 0.10


# generic schemas

class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    per_page: int
    pages: int

class MessageResponse(BaseModel):
    message: str
    success: bool = True

class ErrorResponse(BaseModel):
    detail: str
    error_code: Optional[str] = None
