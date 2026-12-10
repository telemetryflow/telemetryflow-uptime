# Subscription Module

**Version**: 1.0.0
**Type**: Business Module
**Status**: Production Ready

---

## Module Overview

The Subscription module manages subscription plans, billing cycles, usage tracking, and invoicing for the TelemetryFlow Uptime. It provides a complete SaaS billing solution with support for tiered plans, usage-based metering, and Stripe integration.

### Features

- **Plan Management**: Multiple subscription tiers (Free, Starter, Professional, Enterprise)
- **Subscription Lifecycle**: Create, upgrade, downgrade, pause, cancel, resume
- **Usage Tracking**: Real-time usage metering per billing period
- **Invoice Generation**: Automated invoice creation and management
- **Trial Support**: Configurable trial periods per plan
- **Stripe Integration**: Payment processing via Stripe (optional)

---

## Architecture

```
subscription/
├── docs/
│   ├── MODULE.md
│   ├── ERD.md
│   ├── DFD.md
│   └── api/
│       └── openapi.yaml
├── domain/
│   ├── aggregates/
│   │   ├── Plan.ts
│   │   ├── Subscription.ts
│   │   ├── Usage.ts
│   │   └── Invoice.ts
│   ├── events/
│   │   └── SubscriptionEvents.ts
│   └── repositories/
│       └── ISubscriptionRepository.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── Plan.entity.ts
│   │   │   ├── Subscription.entity.ts
│   │   │   ├── Usage.entity.ts
│   │   │   └── Invoice.entity.ts
│   │   ├── migrations/
│   │   │   └── postgresql/
│   │   │       └── 1718000000001-CreateSubscriptionTables.ts
│   │   └── seeds/
│   │       └── postgresql/
│   │           └── 1718000000001-SeedDefaultPlans.ts
│   └── services/
│       └── SubscriptionService.ts
├── presentation/
│   ├── controllers/
│   │   └── Subscription.controller.ts
│   └── dto/
│       └── Subscription.dto.ts
├── subscription.module.ts
└── index.ts
```

---

## Database Tables

### PostgreSQL Tables

| Table | Description |
|-------|-------------|
| `plans` | Subscription plan definitions |
| `subscriptions` | Organization subscriptions |
| `subscription_usage` | Current billing period usage |
| `subscription_usage_snapshots` | Historical usage records |
| `invoices` | Billing invoices |

---

## Subscription Plans

| Plan | Price/mo | Data Retention | Logs | Metrics | Traces | Users |
|------|----------|----------------|------|---------|--------|-------|
| Free | $0 | 7 days | 1 GB | 100K pts | 10K spans | 2 |
| Starter | $49 | 30 days | 10 GB | 1M pts | 100K spans | 5 |
| Professional | $199 | 90 days | 100 GB | 10M pts | 1M spans | 20 |
| Enterprise | Custom | 365 days | Unlimited | Unlimited | Unlimited | Unlimited |

---

## API Endpoints

### Plans

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v2/subscription/plans` | List all plans |
| GET | `/api/v2/subscription/plans/:id` | Get plan details |

### Subscription

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v2/subscription` | Get current subscription |
| POST | `/api/v2/subscription` | Create subscription |
| PUT | `/api/v2/subscription/plan` | Change plan |
| POST | `/api/v2/subscription/cancel` | Cancel subscription |
| POST | `/api/v2/subscription/reactivate` | Reactivate subscription |
| POST | `/api/v2/subscription/pause` | Pause subscription |
| POST | `/api/v2/subscription/resume` | Resume subscription |

### Usage

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v2/subscription/usage` | Get current usage |
| GET | `/api/v2/subscription/usage/check/:metric` | Check usage limit |
| POST | `/api/v2/subscription/usage/increment` | Increment usage |

### Invoices

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v2/subscription/invoices` | List invoices |
| GET | `/api/v2/subscription/invoices/:id` | Get invoice details |

---

## Usage Metrics

| Metric | Code | Description |
|--------|------|-------------|
| Log Ingestion | `log_ingestion_gb` | GB of logs ingested |
| Metric Data Points | `metric_data_points` | Number of metric data points |
| Trace Spans | `trace_spans` | Number of trace spans |
| API Calls | `api_calls` | Number of API calls |
| Users | `users` | Number of users |
| Dashboards | `dashboards` | Number of dashboards |
| Alert Rules | `alert_rules` | Number of alert rules |
| API Keys | `api_keys` | Number of API keys |

---

## Subscription Statuses

| Status | Description |
|--------|-------------|
| `active` | Subscription is active and in good standing |
| `trialing` | In trial period |
| `past_due` | Payment failed, grace period |
| `canceled` | Subscription has been canceled |
| `unpaid` | Payment failed, access restricted |
| `paused` | Subscription temporarily paused |

---

## Invoice Statuses

| Status | Description |
|--------|-------------|
| `draft` | Invoice being prepared |
| `open` | Invoice sent, awaiting payment |
| `paid` | Invoice has been paid |
| `void` | Invoice has been voided |
| `uncollectible` | Unable to collect payment |

---

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `STRIPE_SECRET_KEY` | Stripe API secret key | - |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | - |
| `DEFAULT_TRIAL_DAYS` | Default trial period | 14 |
| `INVOICE_DUE_DAYS` | Days until invoice due | 30 |

---

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
- [DFD.md](./DFD.md) - Data Flow Diagram
- [api/openapi.yaml](./api/openapi.yaml) - OpenAPI Specification
