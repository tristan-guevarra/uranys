# uranys

**revenue leakage intelligence for saas companies**

predict it. prevent it. capture it.

---

## why i built this

i kept seeing the same problem at subscription companies: revenue silently leaking out the door. customers churning with zero warning, failed payments sitting unretried, accounts on legacy pricing paying way below what they should, and expansion opportunities going completely unnoticed.

the typical response is reactive — you find out a big customer churned when finance asks why arr dropped. by then it's too late.

uranys is my answer to that. it connects to stripe, ingests your billing data, runs ml models against it in real time, and surfaces the revenue you're about to lose before it's gone. churn risk scores, payment recovery strategies, underpricing detection, expansion signals — all in one place with automated playbooks to act on it.

the goal was to build something that a revenue team could plug in and immediately start preventing losses, not just measuring them after the fact.

---

## what it does

### ml scoring engine
- **churn risk model** — weighted logistic scoring across 7 features (login frequency, usage drop, payment failures, tenure, plan tier, discount level, support tickets). outputs a 0-100 score with contributing factors
- **expansion scorer** — identifies accounts ready for upsell based on usage capacity, team growth, and engagement patterns
- **payment recovery analyzer** — clusters failed payments by failure code, estimates recovery probability, suggests retry strategies
- **underpricing detector** — statistical peer comparison to find accounts paying below their cohort median
- **concentration risk** — herfindahl-hirschman index calculation with portfolio fragility analysis
- **revenue forecaster** — linear regression with confidence bands and scenario modeling
- **discount abuse detector** — flags excessive discounts and long-running promotions
- **renewal risk scorer** — pre-renewal scoring combining churn risk, usage trends, and payment history
- **downgrade drift detector** — catches accounts heading toward downgrades via usage and feature adoption signals
- **composite health score** — weighted 5-component score covering risk, growth, retention, diversification, and payment health

### dashboards
- executive overview with mrr, revenue at risk, health score gauge, and trend charts
- sortable customer risk table with click-through detail views
- cohort analysis with heatmap, retention curves, and segment comparison
- concentration risk with pie chart, treemap, and customer revenue distribution
- expansion candidates with scatter plot and probability bars
- payment failure analytics with breakdown, recovery rates, and strategy cards
- revenue forecasting with configurable horizon and scenario toggles

### operational features
- automated playbooks — create, activate, and track response workflows
- real-time alert system with severity levels and bulk actions
- customer detail view with risk gauge, usage charts, invoices, and expansion scoring
- settings for profile, billing, integrations, and notification preferences
- admin panel with org management, feature flags, and audit logs
- 4-step onboarding wizard (org setup, stripe connect, team invite, risk audit)

---

## tech stack

| layer | tech |
|-------|------|
| frontend | next.js 14 (app router), typescript, tailwind css, recharts |
| backend | fastapi (python 3.11), sqlalchemy, alembic |
| database | postgresql 16 |
| cache/queue | redis 7 |
| workers | celery |
| ml | numpy, scikit-learn patterns |
| auth | jwt + bcrypt |
| infra | docker compose |

---

## getting started

### prerequisites
- docker & docker compose

### 1. clone and configure

```bash
git clone https://github.com/tristan-guevarra/uranys.git
cd uranys
cp .env.example .env
```

### 2. start everything

```bash
docker compose up -d --build
```

this starts postgres, redis, the fastapi backend (runs migrations + seeds automatically), celery workers, and the next.js frontend.

### 3. open it up

| service | url |
|---------|-----|
| frontend | http://localhost:3000 |
| api | http://localhost:8000 |
| api docs | http://localhost:8000/docs |

**demo login:** `demo@uranys.io` / `demo1234`

---

## project structure

```
uranys/
├── frontend/                   # next.js app
│   └── src/
│       ├── app/                # pages (app router)
│       │   ├── auth/           # login, signup
│       │   ├── dashboard/      # all dashboard views
│       │   ├── customers/      # customer detail
│       │   ├── playbooks/      # automated playbooks
│       │   ├── alerts/         # alert management
│       │   ├── settings/       # profile, billing, integrations
│       │   ├── admin/          # admin panel
│       │   └── onboarding/     # onboarding wizard
│       ├── components/         # shared layout components
│       ├── hooks/              # react query hooks
│       ├── lib/                # api client, auth context
│       └── types/              # typescript definitions
│
├── backend/                    # fastapi app
│   ├── app/
│   │   ├── api/v1/endpoints/   # route handlers
│   │   ├── core/               # config, security
│   │   ├── db/                 # database session
│   │   ├── ml/                 # scoring engine (10 models)
│   │   ├── models/             # sqlalchemy orm models
│   │   ├── schemas/            # pydantic schemas
│   │   ├── seeds/              # demo data generator
│   │   ├── services/           # email, slack services
│   │   ├── templates/          # jinja2 email templates
│   │   └── workers/            # celery tasks
│   ├── alembic/                # database migrations
│   └── tests/                  # unit + integration tests
│
├── docker-compose.yml
├── Makefile
└── .env.example
```

---

## useful commands

```bash
make up          # start all services
make down        # stop all services
make logs        # tail logs
make migrate     # run database migrations
make seed        # generate demo data
make test        # run test suite
make shell       # backend shell
make status      # check container status
```

---

## api overview

### auth
| method | path | what it does |
|--------|------|-------------|
| POST | `/api/v1/auth/login` | login with email/password |
| POST | `/api/v1/auth/signup` | create account + org |
| POST | `/api/v1/auth/refresh` | refresh jwt token |
| GET | `/api/v1/auth/me` | current user profile |

### dashboard
| method | path | what it does |
|--------|------|-------------|
| GET | `/api/v1/dashboard/overview` | executive summary metrics |
| GET | `/api/v1/dashboard/risk-table` | customer risk rankings |
| GET | `/api/v1/dashboard/cohorts` | cohort retention data |
| GET | `/api/v1/dashboard/concentration` | revenue concentration |
| GET | `/api/v1/dashboard/expansion` | expansion candidates |
| GET | `/api/v1/dashboard/payments` | payment failure analytics |
| GET | `/api/v1/dashboard/forecasting` | revenue forecast |

### customers
| method | path | what it does |
|--------|------|-------------|
| GET | `/api/v1/customers` | list with risk scores |
| GET | `/api/v1/customers/{id}` | detail + analytics |

### alerts & playbooks
| method | path | what it does |
|--------|------|-------------|
| GET | `/api/v1/alerts` | list alerts (filterable) |
| PATCH | `/api/v1/alerts/{id}` | update alert |
| POST | `/api/v1/alerts/mark-all-read` | mark all read |
| GET | `/api/v1/playbooks` | list playbooks |
| POST | `/api/v1/playbooks` | create playbook |
| PATCH | `/api/v1/playbooks/{id}` | update playbook |

full swagger docs at `/docs` when the backend is running.

---

## how the ml works

### churn risk model
weighted feature scoring with logistic sigmoid transformation:

| feature | weight | what it measures |
|---------|--------|-----------------|
| login frequency | -0.25 | 30-day login count (inverted — more logins = lower risk) |
| usage drop | 0.30 | % decline in usage metrics |
| payment failures | 0.20 | failed payment rate |
| tenure | -0.10 | months as customer (inverted) |
| plan tier | -0.05 | plan level (higher = lower risk) |
| discount level | 0.08 | active discount % |
| support tickets | 0.12 | monthly ticket rate |

outputs a 0-100 risk score, risk level (low/medium/high/critical), confidence value, and contributing factors with percentage weights.

### health score
five-component composite score:

| component | weight | source |
|-----------|--------|--------|
| risk ratio | 30% | % of customers at high risk |
| growth | 25% | mrr month-over-month growth |
| retention | 20% | net revenue retention rate |
| diversification | 15% | revenue concentration (hhi) |
| payment health | 10% | failed payment percentage |

grading: A+ (90+), A (80+), B (70+), C (60+), D (50+), F (<50)

---

## architecture

```
┌─────────────┐    ┌──────────────┐    ┌───────────┐
│   next.js    │───>│   fastapi     │───>│ postgresql │
│   frontend   │    │   backend     │    │           │
└─────────────┘    └──────┬───────┘    └───────────┘
                          │
                   ┌──────┴───────┐
                   │    redis      │
                   │  (cache +     │
                   │   queue)      │
                   └──────┬───────┘
                          │
                   ┌──────┴───────┐
                   │   celery      │
                   │   workers     │
                   │  (ml + sync)  │
                   └──────────────┘
```

---

## running tests

```bash
# all tests
make test

# unit tests only
docker compose exec backend python -m pytest tests/unit/ -v

# integration tests
docker compose exec backend python -m pytest tests/integration/ -v

# with coverage
docker compose exec backend python -m pytest --cov=app --cov-report=term-missing
```

---

## environment variables

see `.env.example` for the full list. the important ones:

| variable | what it's for |
|----------|--------------|
| `DATABASE_URL` | postgresql connection string |
| `REDIS_URL` | redis connection string |
| `SECRET_KEY` | jwt signing key |
| `STRIPE_CLIENT_ID` | stripe oauth client id |
| `STRIPE_SECRET_KEY` | stripe api secret key |
| `STRIPE_WEBHOOK_SECRET` | stripe webhook signing secret |
| `SMTP_HOST` | email smtp server |
| `FRONTEND_URL` | frontend base url |
| `SLACK_WEBHOOK_URL` | slack incoming webhook |

---

## license

proprietary. all rights reserved.
