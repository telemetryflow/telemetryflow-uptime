# Subscription Module

The Subscription module manages multi-tier commercial subscriptions for TelemetryFlow organizations. It handles plan definitions, subscription lifecycle (create, upgrade, downgrade, cancel, pause, resume), usage tracking against plan limits, and invoice generation.

---

## Table of Contents

1. [Overview](#overview)
2. [Subscription Tiers](#subscription-tiers)
3. [Architecture](#architecture)
4. [Domain Model](#domain-model)
5. [Feature Flags & Limits](#feature-flags--limits)
6. [Billing Cycles](#billing-cycles)
7. [Subscription Lifecycle](#subscription-lifecycle)
8. [Upgrade and Downgrade Flows](#upgrade-and-downgrade-flows)
9. [Usage Tracking](#usage-tracking)
10. [Invoice System](#invoice-system)
11. [API Endpoints](#api-endpoints)
12. [Module Structure (DDD Layers)](#module-structure-ddd-layers)
13. [Database Schema](#database-schema)
14. [Configuration](#configuration)
15. [Testing](#testing)
16. [Sequence Diagrams](#sequence-diagrams)
17. [Error Reference](#error-reference)

---

## Overview

Every TelemetryFlow organization operates under exactly one subscription plan at a time. The subscription determines:

- Which features are enabled (feature flags).
- Hard limits on telemetry ingestion (metrics data points, log storage GB, trace spans, etc.).
- Pricing and billing cycle.
- Trial eligibility.

Plans are defined by the platform and seeded via migration. Organizations cannot create custom plans but can upgrade, downgrade, or cancel at any time.

---

## Subscription Tiers

| Tier | `PlanType` | Description | Monthly price (USD) |
|---|---|---|---|
| Free | `free` | Entry-level, no credit card required | $0 |
| Starter | `starter` | Small teams, limited data volumes | $49 |
| Professional | `professional` | Growing teams, higher limits, alerting | $199 |
| Enterprise | `enterprise` | Unlimited seats, custom limits, SLA | contact sales |
| Custom | `custom` | Negotiated contract | varies |

### Free Tier Limits

| Resource | Limit |
|---|---|
| Metrics data points | 1,000,000 / month |
| Log storage | 1 GB / month |
| Trace spans | 500,000 / month |
| Hosts monitored | 5 |
| Dashboard count | 3 |
| Alert rules | 5 |
| Retention (metrics) | 7 days |
| Retention (logs) | 3 days |
| Retention (traces) | 3 days |

### Professional Tier Limits

| Resource | Limit |
|---|---|
| Metrics data points | 100,000,000 / month |
| Log storage | 100 GB / month |
| Trace spans | 50,000,000 / month |
| Hosts monitored | 100 |
| Dashboard count | 50 |
| Alert rules | 100 |
| Retention (metrics) | 90 days |
| Retention (logs) | 30 days |
| Retention (traces) | 14 days |

### Enterprise Tier

Enterprise plan has `null` limits for all features (unlimited). Feature codes with `null` limits render as "Unlimited" in the UI.

---

## Architecture

```
Presentation   ←  REST controllers (Subscription.controller.ts)
     │
     ▼
Application    ←  Commands / Queries / Handlers
     │              CreateSubscriptionCommand
     │              UpgradeSubscriptionCommand
     │              CancelSubscriptionCommand
     │              GetSubscriptionQuery
     │              ListPlansQuery
     ▼
Domain         ←  Aggregates: Plan, Subscription, Usage, Invoice
     │              Repositories: IPlanRepository, ISubscriptionRepository, ...
     │              Events: SubscriptionCreated, SubscriptionUpgraded, ...
     ▼
Infrastructure ←  SubscriptionService (orchestration)
                   TypeORM entities (Plan, Subscription, Usage, Invoice)
                   PostgreSQL migrations (1718*)
                   Seeds (DefaultPlansSeed, DemoSubscriptionSeed)
```

---

## Domain Model

### Plan Aggregate

```
Plan
├── id: UUID
├── name: string                ← "Free", "Professional", etc.
├── type: PlanType              ← free | starter | professional | enterprise | custom
├── description: string
├── features: PlanFeature[]    ← array of { name, code, limit, unit }
├── pricing: PlanPricing[]     ← array of { billingCycle, amount (cents), currency }
├── isActive: boolean
├── isDefault: boolean         ← assigned to new orgs if they don't pick a plan
├── trialDays: number
└── sortOrder: number
```

Key methods:
- `getMonthlyPrice()` → amount in cents for `BillingCycle.MONTHLY`
- `getYearlyPrice()` → amount in cents for `BillingCycle.YEARLY`
- `hasFeature(code)` → boolean

### Subscription Aggregate

```
Subscription
├── id: UUID
├── organizationId: UUID        ← unique per organization
├── planId: UUID
├── planType: PlanType
├── status: SubscriptionStatus  ← active | trialing | past_due | canceled | unpaid | paused
├── billingCycle: BillingCycle  ← monthly | yearly
├── currentPeriodStart: Date
├── currentPeriodEnd: Date
├── trialStart?: Date
├── trialEnd?: Date
├── canceledAt?: Date
├── cancelAtPeriodEnd: boolean
├── pausedAt?: Date
├── resumeAt?: Date
├── quantity: number
├── stripeSubscriptionId?: string
└── stripeCustomerId?: string
```

Key methods:
- `isActive()` → true when status is active or trialing
- `isTrialing()` → true when trialEnd is in the future
- `getDaysRemainingInPeriod()` → integer
- `getDaysRemainingInTrial()` → integer

### Usage Aggregate

```
Usage
├── id: UUID
├── organizationId: UUID
├── subscriptionId: UUID
├── periodStart: Date
├── periodEnd: Date
├── metrics: Map<UsageMetricType, number>
└── lastUpdated: Date
```

Key methods:
- `getMetricValue(type)` → current count
- `getAllMetrics()` → `Record<string, number>`
- `incrementMetric(type, amount?)` → mutates in-place
- `setMetric(type, value)` → set absolute value
- `getUsagePercentage(type, limit)` → 0–100 or 0 when unlimited
- `getDaysRemaining()` → days left in billing period

### Invoice Aggregate

```
Invoice
├── id: UUID
├── organizationId: UUID
├── subscriptionId: UUID
├── invoiceNumber: string       ← e.g. TF-2026-001
├── status: InvoiceStatus       ← draft | open | paid | void | uncollectible
├── currency: string            ← ISO 4217, default USD
├── subtotal: number            ← cents
├── tax: number                 ← cents
├── taxRate: number             ← percentage
├── discount: number            ← cents
├── total: number               ← subtotal + tax - discount
├── amountPaid: number
├── amountDue: number
├── lineItems: InvoiceLineItem[]
├── periodStart: Date
├── periodEnd: Date
├── dueDate: Date
└── paidAt?: Date
```

Key methods:
- `isOverdue()` → dueDate < now && status !== paid
- `getDaysUntilDue()` → integer (negative = overdue)
- `getFormattedTotal()` → localized currency string
- `getFormattedAmountDue()` → localized currency string

### Domain Events

| Event | Triggered when |
|---|---|
| `SubscriptionCreatedEvent` | A new subscription is activated |
| `SubscriptionUpgradedEvent` | Plan changes to higher tier |
| `SubscriptionDowngradedEvent` | Plan changes to lower tier |
| `SubscriptionCanceledEvent` | Subscription is canceled |
| `SubscriptionPausedEvent` | Subscription enters paused state |
| `SubscriptionResumedEvent` | Paused subscription resumes |
| `PlanCreatedEvent` | A new plan definition is seeded |
| `PlanUpdatedEvent` | Plan features or pricing change |

---

## Feature Flags & Limits

Each feature on a plan is represented as a `PlanFeature`:

```typescript
interface PlanFeature {
  name: string;   // human-readable: "Metrics Ingestion"
  code: string;   // machine key:   "METRIC_DATA_POINTS"
  limit: number | null;  // null = unlimited
  unit: string;   // "data points/month", "GB/month", etc.
}
```

Feature codes map directly to `UsageMetricType` enum values, allowing the usage tracker to cross-check limits at ingestion time.

---

## Billing Cycles

| `BillingCycle` | Period | Discount |
|---|---|---|
| `monthly` | 1 calendar month | — |
| `yearly` | 12 months | typically 20% off monthly rate |

Yearly pricing is stored as the total annual amount in cents (not a monthly equivalent). The UI divides by 12 to show the effective monthly rate.

---

## Subscription Lifecycle

```mermaid
stateDiagram-v2
    [*] --> trialing : create() with trial
    [*] --> active : create() without trial
    trialing --> active : trial expires
    trialing --> canceled : cancel during trial
    active --> past_due : payment fails
    active --> canceled : cancel()
    active --> paused : pause()
    past_due --> active : payment succeeds
    past_due --> canceled : non-payment
    paused --> active : resume()
    canceled --> active : reactivate()
    canceled --> [*] : cleanup after grace period
```

---

## Upgrade and Downgrade Flows

### Immediate Upgrade

```
PUT /api/v2/subscription/plan  { planType: "professional", immediate: true }
```

1. Find the current subscription for the requesting organization.
2. Load the target plan by `planType`.
3. Update `planType` and `planId` on the subscription aggregate.
4. Compute prorated credit if mid-cycle (handled by Stripe if integrated).
5. Persist and publish `SubscriptionUpgradedEvent`.

### Deferred Downgrade

```
PUT /api/v2/subscription/plan  { planType: "free", immediate: false }
```

1. Record the new plan change request but do not apply immediately.
2. At `currentPeriodEnd`, the scheduler applies the plan change.
3. Publish `SubscriptionDowngradedEvent`.

### Cancel at Period End vs Immediate

- `immediate: true` → status = `canceled`, `canceledAt = now`.
- `immediate: false` → `cancelAtPeriodEnd = true`, subscription stays `active` until period ends.

---

## Usage Tracking

Usage is tracked per billing period in the `subscription_usage` table. Snapshots are written to `subscription_usage_snapshots` at the end of each period for historical analysis.

Usage update sources:

| Source | How |
|---|---|
| OTLP ingestion pipeline | Increments metrics via `POST /api/v2/subscription/usage/increment` |
| Retention statistics API | `getDataVolumeStats()` pulls real ClickHouse counts |
| Kubernetes, VM, uptime collectors | Tracked via telemetry-processing BullMQ queue |

**Limit enforcement** is soft by default (warn at 80%, hard-stop optional per plan). Hard limits can be enabled per feature code in the plan definition.

---

## Invoice System

Invoices are generated at the end of each billing period. The invoice flow:

1. At period end, `SubscriptionService.generateInvoice()` creates an `Invoice` with status `draft`.
2. Line items are computed from the plan pricing (base + any overages).
3. Invoice is set to `open` and payment is attempted via Stripe.
4. On successful payment: status → `paid`, `paidAt` set.
5. On failure: status → `open`, Stripe retries per dunning schedule; subscription enters `past_due`.

---

## API Endpoints

All endpoints require a valid JWT. Mounted at `/api/v2/subscription`.

### Plans

```
GET  /api/v2/subscription/plans          # list all active plans
GET  /api/v2/subscription/plans/:id      # get plan by ID
```

### Subscription

```
GET  /api/v2/subscription                # get current org subscription
POST /api/v2/subscription                # create subscription for org
PUT  /api/v2/subscription/plan           # change plan (upgrade/downgrade)
POST /api/v2/subscription/cancel         # cancel
POST /api/v2/subscription/reactivate     # reactivate canceled subscription
POST /api/v2/subscription/pause          # pause { resumeAt }
POST /api/v2/subscription/resume         # resume paused subscription
```

### Usage

```
GET  /api/v2/subscription/usage                      # current period usage
GET  /api/v2/subscription/usage/check/:metricType    # check single metric limit
POST /api/v2/subscription/usage/increment            # increment usage { metricType, amount }
```

### Invoices

```
GET  /api/v2/subscription/invoices       # list invoices (status, limit, offset)
GET  /api/v2/subscription/invoices/:id   # get invoice by ID
```

---

## Module Structure (DDD Layers)

```
subscription/
├── index.ts
├── subscription.module.ts
├── domain/
│   ├── aggregates/
│   │   ├── Plan.ts
│   │   ├── Subscription.ts
│   │   ├── Usage.ts
│   │   ├── Invoice.ts
│   │   └── index.ts
│   ├── events/
│   │   ├── SubscriptionEvents.ts
│   │   └── index.ts
│   ├── repositories/
│   │   ├── ISubscriptionRepository.ts   ← IPlanRepository, ISubscriptionRepository, ...
│   │   └── index.ts
│   ├── value-objects/                   ← (planned: SubscriptionTier, BillingPeriod)
│   └── index.ts
├── application/
│   ├── commands/
│   │   ├── CreateSubscription.command.ts
│   │   ├── UpgradeSubscription.command.ts
│   │   ├── CancelSubscription.command.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetSubscription.query.ts
│   │   ├── ListPlans.query.ts
│   │   └── index.ts
│   ├── handlers/
│   │   ├── CreateSubscription.handler.ts
│   │   ├── UpgradeSubscription.handler.ts
│   │   ├── GetSubscription.handler.ts
│   │   └── index.ts
│   ├── dto/
│   │   ├── SubscriptionApplication.dto.ts
│   │   └── index.ts
│   └── index.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── Plan.entity.ts
│   │   │   ├── Subscription.entity.ts
│   │   │   ├── Usage.entity.ts
│   │   │   ├── Invoice.entity.ts
│   │   │   └── index.ts
│   │   ├── migrations/postgresql/
│   │   │   ├── 1718000000001-CreateSubscriptionTables.ts
│   │   │   └── index.ts
│   │   ├── seeds/
│   │   │   ├── 01-DefaultPlansSeed.ts
│   │   │   ├── 02-DemoSubscriptionSeed.ts
│   │   │   └── index.ts
│   │   └── index.ts
│   ├── services/
│   │   ├── SubscriptionService.ts       ← orchestration (CRUD + business ops)
│   │   └── index.ts
│   └── index.ts
└── presentation/
    ├── controllers/
    │   ├── Subscription.controller.ts
    │   └── index.ts
    ├── dto/
    │   ├── Subscription.dto.ts
    │   └── index.ts
    └── index.ts
```

---

## Database Schema

Migration ID range: `1718*`

### `plans`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | varchar(100) | |
| `type` | plan_type enum | UNIQUE |
| `description` | text | |
| `features` | jsonb | `PlanFeature[]` |
| `pricing` | jsonb | `PlanPricing[]` |
| `is_active` | boolean | |
| `is_default` | boolean | |
| `sort_order` | integer | |
| `trial_days` | integer | |
| `metadata` | jsonb | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | trigger-managed |

### `subscriptions`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid UNIQUE | |
| `plan_id` | uuid FK→plans | |
| `plan_type` | plan_type enum | |
| `status` | subscription_status | |
| `billing_cycle` | billing_cycle | |
| `current_period_start` | timestamptz | |
| `current_period_end` | timestamptz | |
| `trial_start` | timestamptz nullable | |
| `trial_end` | timestamptz nullable | |
| `canceled_at` | timestamptz nullable | |
| `cancel_at_period_end` | boolean | |
| `paused_at` | timestamptz nullable | |
| `resume_at` | timestamptz nullable | |
| `stripe_subscription_id` | varchar(255) nullable | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | trigger-managed |

### `subscription_usage`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid | |
| `subscription_id` | uuid FK→subscriptions | |
| `period_start` | timestamptz | |
| `period_end` | timestamptz | |
| `metrics` | jsonb | `Record<UsageMetricType, number>` |
| `last_updated` | timestamptz | |
| `created_at` | timestamptz | |

### `subscription_usage_snapshots`

Immutable point-in-time copies of usage written at period end. Same columns as `subscription_usage` plus `snapshot_at`.

### `invoices`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid | |
| `subscription_id` | uuid FK→subscriptions | |
| `invoice_number` | varchar(50) UNIQUE | e.g. TF-2026-001 |
| `status` | invoice_status enum | |
| `currency` | varchar(3) | default USD |
| `subtotal` | integer | cents |
| `tax` | integer | cents |
| `tax_rate` | decimal(5,2) | |
| `discount` | integer | cents |
| `total` | integer | computed |
| `line_items` | jsonb | |
| `period_start` | timestamptz | |
| `period_end` | timestamptz | |
| `due_date` | timestamptz | |
| `paid_at` | timestamptz nullable | |
| `stripe_invoice_id` | varchar(255) nullable | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | trigger-managed |

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `STRIPE_SECRET_KEY` | — | Optional. Required for payment processing |
| `STRIPE_WEBHOOK_SECRET` | — | Optional. Required for Stripe webhook validation |
| `SUBSCRIPTION_TRIAL_DEFAULT_DAYS` | `14` | Trial length when `withTrial=true` |
| `SUBSCRIPTION_GRACE_PERIOD_DAYS` | `3` | Days before `past_due` → `canceled` |

---

## Testing

### Unit Tests (Jest)

```bash
pnpm test -- --testPathPattern=subscription
```

Coverage targets: domain layer >= 95%, application layer >= 90%.

Spec files:

| File | What it tests |
|---|---|
| `Plan.spec.ts` | `getMonthlyPrice`, `hasFeature`, `create`, `reconstitute` |
| `Subscription.spec.ts` | `isActive`, `isTrialing`, `getDaysRemainingInPeriod` |
| `Usage.spec.ts` | `incrementMetric`, `getUsagePercentage`, `getDaysRemaining` |
| `Invoice.spec.ts` | `isOverdue`, `getDaysUntilDue`, `getFormattedTotal` |
| `CreateSubscription.spec.ts` | Handler: conflict on duplicate, not found plan |

### BDD / API Tests (Newman)

```bash
pnpm test:bdd:subscription
```

Collections cover:
- Full lifecycle: list plans → create subscription → change plan → cancel → reactivate.
- Usage increment and limit check.
- Invoice retrieval.

---

## Sequence Diagrams

### Create Subscription

```mermaid
sequenceDiagram
    participant Client as API Client
    participant Ctrl as SubscriptionController
    participant Svc as SubscriptionService
    participant DB as PostgreSQL

    Client->>Ctrl: POST /api/v2/subscription { planType, billingCycle, withTrial }
    Ctrl->>Svc: createSubscription({ organizationId, planType, billingCycle, withTrial })
    Svc->>DB: SELECT plan WHERE type = planType
    DB-->>Svc: Plan
    Svc->>Svc: Subscription.create(props)
    Svc->>DB: INSERT INTO subscriptions
    Svc->>DB: INSERT INTO subscription_usage (empty period)
    Svc-->>Ctrl: Subscription
    Ctrl-->>Client: 201 { status: "success", data: SubscriptionResponseDto }
```

### Upgrade Plan

```mermaid
sequenceDiagram
    participant Client as API Client
    participant Ctrl as SubscriptionController
    participant Svc as SubscriptionService
    participant DB as PostgreSQL

    Client->>Ctrl: PUT /api/v2/subscription/plan { planType: "enterprise", immediate: true }
    Ctrl->>Svc: getSubscription(orgId)
    Svc->>DB: SELECT subscription WHERE organization_id = orgId
    DB-->>Svc: currentSubscription
    Ctrl->>Svc: changePlan({ subscriptionId, newPlanType, billingCycle, immediate })
    Svc->>DB: SELECT plan WHERE type = newPlanType
    DB-->>Svc: newPlan
    Svc->>DB: UPDATE subscriptions SET plan_id, plan_type, updated_at
    Svc-->>Ctrl: updatedSubscription
    Ctrl-->>Client: 200 { status: "success", data: SubscriptionResponseDto }
```

### Usage Check

```mermaid
sequenceDiagram
    participant Collector as TFO-Agent / Collector
    participant API as SubscriptionController
    participant Svc as SubscriptionService
    participant DB as PostgreSQL

    Collector->>API: GET /api/v2/subscription/usage/check/METRIC_DATA_POINTS
    API->>Svc: checkUsageLimit(orgId, METRIC_DATA_POINTS)
    Svc->>DB: SELECT subscription + usage WHERE organization_id = orgId
    DB-->>Svc: subscription, usage, plan features
    Svc->>Svc: compare usage vs plan limit
    Svc-->>API: { allowed: true, current: 450000, limit: 1000000, percentage: 45 }
    API-->>Collector: 200 { status: "success", data: UsageLimitCheckResponseDto }
```

---

## Error Reference

| HTTP status | When it occurs |
|---|---|
| `400 Bad Request` | Invalid `planType`, `billingCycle`, or `metricType` |
| `403 Forbidden` | Cross-org invoice access attempt |
| `404 Not Found` | Subscription, plan, or invoice not found |
| `409 Conflict` | Organization already has a subscription |
| `500 Internal Server Error` | Database error or Stripe API failure |
