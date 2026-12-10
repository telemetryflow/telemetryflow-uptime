# Subscription Module - Entity Relationship Diagram

## Overview

This ERD represents the Subscription module entities for managing SaaS subscriptions, billing, and usage tracking.

## Entity Relationship Diagram

```mermaid
erDiagram
    Organization ||--o| Subscription : "has"
    Plan ||--o{ Subscription : "has many"
    Subscription ||--o{ Usage : "tracks"
    Subscription ||--o{ UsageSnapshot : "archives"
    Subscription ||--o{ Invoice : "generates"

    Plan {
        uuid id PK
        varchar name
        plan_type type UK "free|starter|professional|enterprise|custom"
        text description
        jsonb features
        jsonb pricing
        boolean is_active
        boolean is_default
        integer sort_order
        integer trial_days
        jsonb metadata
        timestamp created_at
        timestamp updated_at
    }

    Subscription {
        uuid id PK
        uuid organization_id UK FK
        uuid plan_id FK
        plan_type plan_type
        subscription_status status "active|trialing|past_due|canceled|unpaid|paused"
        billing_cycle billing_cycle "monthly|yearly"
        timestamp current_period_start
        timestamp current_period_end
        timestamp trial_start
        timestamp trial_end
        timestamp canceled_at
        boolean cancel_at_period_end
        timestamp paused_at
        timestamp resume_at
        integer quantity
        varchar stripe_subscription_id
        varchar stripe_customer_id
        jsonb metadata
        timestamp created_at
        timestamp updated_at
    }

    Usage {
        uuid id PK
        uuid organization_id FK
        uuid subscription_id FK
        timestamp period_start
        timestamp period_end
        jsonb metrics
        timestamp last_updated
        timestamp created_at
    }

    UsageSnapshot {
        uuid id PK
        uuid organization_id FK
        uuid subscription_id FK
        timestamp period_start
        timestamp period_end
        jsonb metrics
        timestamp snapshot_at
        timestamp created_at
    }

    Invoice {
        uuid id PK
        uuid organization_id FK
        uuid subscription_id FK
        varchar invoice_number UK
        invoice_status status "draft|open|paid|void|uncollectible"
        varchar currency
        integer subtotal
        integer tax
        decimal tax_rate
        integer discount
        integer total
        integer amount_paid
        integer amount_due
        jsonb line_items
        timestamp period_start
        timestamp period_end
        timestamp due_date
        timestamp paid_at
        timestamp voided_at
        varchar stripe_invoice_id
        varchar stripe_payment_intent_id
        text hosted_invoice_url
        text pdf_url
        text notes
        jsonb metadata
        timestamp created_at
        timestamp updated_at
    }
```

## Detailed Schema

### plans Table

```sql
CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    type plan_type NOT NULL UNIQUE,
    description TEXT,
    features JSONB DEFAULT '[]',
    pricing JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0,
    trial_days INTEGER DEFAULT 0,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### subscriptions Table

```sql
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL UNIQUE,
    plan_id UUID NOT NULL REFERENCES plans(id),
    plan_type plan_type NOT NULL,
    status subscription_status DEFAULT 'active',
    billing_cycle billing_cycle NOT NULL,
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    trial_start TIMESTAMP WITH TIME ZONE,
    trial_end TIMESTAMP WITH TIME ZONE,
    canceled_at TIMESTAMP WITH TIME ZONE,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    paused_at TIMESTAMP WITH TIME ZONE,
    resume_at TIMESTAMP WITH TIME ZONE,
    quantity INTEGER DEFAULT 1,
    stripe_subscription_id VARCHAR(255),
    stripe_customer_id VARCHAR(255),
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

## Enums

### Plan Type

```mermaid
classDiagram
    class PlanType {
        <<enumeration>>
        FREE
        STARTER
        PROFESSIONAL
        ENTERPRISE
        CUSTOM
    }
```

### Subscription Status

```mermaid
classDiagram
    class SubscriptionStatus {
        <<enumeration>>
        ACTIVE
        TRIALING
        PAST_DUE
        CANCELED
        UNPAID
        PAUSED
    }
```

### Billing Cycle

```mermaid
classDiagram
    class BillingCycle {
        <<enumeration>>
        MONTHLY
        YEARLY
    }
```

## Plan Features Structure

```mermaid
classDiagram
    class PlanFeature {
        +string name
        +string code
        +number|null limit
        +string unit
    }

    class PlanPricing {
        +BillingCycle billingCycle
        +number amount
        +string currency
        +number discountPercent
    }

    class Plan {
        +PlanFeature[] features
        +PlanPricing[] pricing
    }

    Plan *-- PlanFeature
    Plan *-- PlanPricing
```

## Subscription Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Trialing: Create with trial
    [*] --> Active: Create without trial

    Trialing --> Active: Trial ends + Payment success
    Trialing --> Canceled: Trial ends + No payment

    Active --> PastDue: Payment fails
    Active --> Paused: User pauses
    Active --> Canceled: User cancels (immediate)
    Active --> CancelScheduled: User cancels (at period end)

    CancelScheduled --> Canceled: Period ends
    CancelScheduled --> Active: Reactivate

    PastDue --> Active: Payment success
    PastDue --> Unpaid: Multiple failures
    PastDue --> Canceled: Give up

    Unpaid --> Active: Payment success
    Unpaid --> Canceled: Give up

    Paused --> Active: Resume
    Paused --> Canceled: Cancel while paused

    Canceled --> [*]
```

## Invoice Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: Create invoice

    Draft --> Open: Finalize
    Draft --> Void: Cancel before sending

    Open --> Paid: Payment received
    Open --> Void: Cancel
    Open --> Uncollectible: Give up

    Paid --> [*]
    Void --> [*]
    Uncollectible --> [*]
```

## Cardinality Summary

| Relationship | Cardinality | Description |
|--------------|-------------|-------------|
| Organization → Subscription | 1:1 | One org has one active subscription |
| Plan → Subscription | 1:N | One plan can have many subscriptions |
| Subscription → Usage | 1:N | One subscription has many usage records |
| Subscription → UsageSnapshot | 1:N | One subscription has many snapshots |
| Subscription → Invoice | 1:N | One subscription has many invoices |
