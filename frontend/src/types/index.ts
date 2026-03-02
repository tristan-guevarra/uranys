// auth
export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  is_superadmin: boolean;
  email_verified: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

// organization
export interface Organization {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  industry: string | null;
  size: string | null;
  plan: string;
  is_active: boolean;
  onboarding_completed: boolean;
  onboarding_step: number;
  settings: Record<string, any>;
  created_at: string;
}

export interface Membership {
  id: string;
  user_id: string;
  organization_id: string;
  role: 'admin' | 'member' | 'viewer';
  is_default: boolean;
  joined_at: string;
  user?: User;
}

// customers
export interface Customer {
  id: string;
  email: string;
  name: string | null;
  company: string | null;
  mrr: number;
  arr: number;
  currency: string;
  plan_name: string | null;
  plan_tier: string | null;
  discount_percent: number;
  tenure_months: number;
  support_tickets: number;
  login_count_30d: number;
  usage_percent: number;
  team_size: number;
  is_active: boolean;
  first_payment_at: string | null;
  created_at: string;
  latest_churn_score?: ChurnScore;
  latest_expansion_score?: ExpansionScore;
}

export interface ChurnScore {
  id: string;
  score: number;
  risk_level: RiskLevel;
  factors: Record<string, number>;
  model_version: string;
  scored_at: string;
}

export interface ExpansionScore {
  id: string;
  upsell_probability: number;
  suggested_plan: string | null;
  revenue_delta: number;
  factors: Record<string, number>;
  scored_at: string;
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

// dashboard
export interface ExecutiveOverview {
  mrr: number;
  arr: number;
  revenue_at_risk: number;
  expansion_potential: number;
  recovery_gap: number;
  health_score: number;
  health_grade: string;
  total_customers: number;
  at_risk_customers: number;
  healthy_customers: number;
  net_revenue_retention: number;
  mrr_trend: Array<{ month: string; mrr: number }>;
  risk_distribution: Record<string, number>;
  top_alerts: Alert[];
  health_breakdown: Record<string, number>;
}

export interface CohortData {
  cohort_month: string;
  total_customers: number;
  retention_curve: number[];
  avg_mrr: number;
}

export interface ConcentrationRisk {
  top_5_percent: number;
  top_10_percent: number;
  herfindahl_index: number;
  fragility_index: number;
  top_customers: Array<{
    name: string;
    company: string;
    mrr: number;
    percent_of_total: number;
  }>;
  dependency_warnings: string[];
}

export interface PaymentAnalytics {
  total_failed: number;
  total_amount_at_risk: number;
  recovery_rate: number;
  failure_reasons: Array<{ reason: string; count: number; amount: number }>;
  retry_timeline: Array<{ date: string; failed: number; recovered: number }>;
}

export interface RevenueForecast {
  forecast_date: string;
  predicted_mrr: number;
  lower_bound: number;
  upper_bound: number;
  confidence: number;
}

// alerts
export interface Alert {
  id: string;
  alert_type: string;
  severity: RiskLevel;
  title: string;
  message: string;
  is_read: boolean;
  is_resolved: boolean;
  customer_id: string | null;
  channels: string[];
  created_at: string;
}

// playbooks
export interface Playbook {
  id: string;
  name: string;
  description: string | null;
  trigger_type: string;
  trigger_conditions: Record<string, any>;
  actions: PlaybookAction[];
  status: 'draft' | 'active' | 'paused' | 'archived';
  runs_count: number;
  success_count: number;
  last_run_at: string | null;
  created_at: string;
}

export interface PlaybookAction {
  type: string;
  delay_days: number;
  template?: string;
  strategy?: string;
}

// notifications
export interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  link: string | null;
  created_at: string;
}

// billing
export interface BillingPlan {
  id: string;
  name: string;
  slug: string;
  price_monthly: number;
  price_yearly: number;
  max_customers: number;
  max_users: number;
  features: Record<string, boolean>;
}

// admin
export interface FeatureFlag {
  id: string;
  key: string;
  name: string;
  is_enabled: boolean;
  percentage: number;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  resource_type: string;
  details: Record<string, any>;
  ip_address: string | null;
  created_at: string;
  user?: User;
}

// api
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export interface ApiError {
  detail: string;
}
