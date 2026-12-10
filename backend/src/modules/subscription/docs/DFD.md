# Subscription Module - Data Flow Diagram

## Level 0: Context Diagram

```mermaid
flowchart TB
    subgraph External
        User[User/Admin]
        Org[Organization]
        Stripe[Stripe Payment]
    end

    subgraph SubscriptionSystem[Subscription System]
        SS[Subscription Module]
    end

    subgraph Storage
        PG[(PostgreSQL)]
    end

    User -->|Manage subscription| SS
    Org -->|Track usage| SS
    SS <-->|Process payments| Stripe
    SS -->|Store data| PG
    PG -->|Query data| SS
    SS -->|Subscription info| User
    SS -->|Usage limits| Org
```

## Level 1: Main Processes

```mermaid
flowchart TB
    subgraph Inputs
        I1[Create Subscription]
        I2[Change Plan]
        I3[Usage Event]
        I4[Payment Event]
    end

    subgraph "Subscription Module"
        P1[Plan Service]
        P2[Subscription Service]
        P3[Usage Tracker]
        P4[Invoice Generator]
        P5[Billing Service]
    end

    subgraph Storage
        D1[(plans)]
        D2[(subscriptions)]
        D3[(usage)]
        D4[(invoices)]
    end

    subgraph Outputs
        O1[Subscription Status]
        O2[Usage Report]
        O3[Invoice]
        O4[Limit Check]
    end

    I1 --> P2
    I2 --> P2
    I3 --> P3
    I4 --> P5

    P1 --> D1
    P2 --> D2
    P3 --> D3
    P4 --> D4

    P2 --> O1
    P3 --> O2
    P4 --> O3
    P3 --> O4

    P2 --> P3
    P2 --> P4
    P5 --> P2
```

## Level 2: Detailed Process Flows

### 2.1 Subscription Creation Flow

```mermaid
sequenceDiagram
    participant User
    participant Controller
    participant SubscriptionService
    participant PlanRepository
    participant SubscriptionRepo
    participant UsageRepo
    participant Stripe

    User->>Controller: POST /subscription
    Controller->>SubscriptionService: createSubscription(orgId, planType)
    SubscriptionService->>PlanRepository: findByType(planType)
    PlanRepository-->>SubscriptionService: Plan

    alt Has Trial Days
        SubscriptionService->>SubscriptionService: Calculate trial period
    end

    SubscriptionService->>SubscriptionRepo: save(Subscription)

    opt Paid Plan
        SubscriptionService->>Stripe: createCustomer()
        Stripe-->>SubscriptionService: customerId
        SubscriptionService->>Stripe: createSubscription()
        Stripe-->>SubscriptionService: stripeSubscriptionId
    end

    SubscriptionService->>UsageRepo: createUsageRecord()
    SubscriptionService-->>Controller: Subscription
    Controller-->>User: SubscriptionResponse
```

### 2.2 Plan Change Flow

```mermaid
sequenceDiagram
    participant User
    participant Controller
    participant SubscriptionService
    participant PlanRepository
    participant SubscriptionRepo
    participant Stripe

    User->>Controller: PUT /subscription/plan
    Controller->>SubscriptionService: changePlan(subscriptionId, newPlanType)
    SubscriptionService->>SubscriptionRepo: findById(subscriptionId)
    SubscriptionRepo-->>SubscriptionService: Current Subscription

    SubscriptionService->>PlanRepository: findByType(newPlanType)
    PlanRepository-->>SubscriptionService: New Plan

    SubscriptionService->>SubscriptionService: Determine upgrade/downgrade

    alt Upgrade
        SubscriptionService->>SubscriptionService: Prorate charges
    else Downgrade
        SubscriptionService->>SubscriptionService: Schedule for period end
    end

    opt Has Stripe
        SubscriptionService->>Stripe: updateSubscription()
    end

    SubscriptionService->>SubscriptionRepo: save(Subscription)
    SubscriptionService-->>Controller: Updated Subscription
    Controller-->>User: SubscriptionResponse
```

### 2.3 Usage Tracking Flow

```mermaid
sequenceDiagram
    participant Service
    participant SubscriptionService
    participant UsageRepo
    participant PlanRepository
    participant EventBus

    Service->>SubscriptionService: incrementUsage(orgId, metric, amount)
    SubscriptionService->>UsageRepo: findCurrentByOrganization(orgId)
    UsageRepo-->>SubscriptionService: Current Usage

    SubscriptionService->>SubscriptionService: Increment metric
    SubscriptionService->>UsageRepo: update(usage)

    SubscriptionService->>PlanRepository: getFeatureLimit(metric)
    PlanRepository-->>SubscriptionService: Limit

    alt Usage > 80% of Limit
        SubscriptionService->>EventBus: UsageLimitApproachingEvent
    end

    alt Usage > Limit
        SubscriptionService->>EventBus: UsageLimitExceededEvent
    end
```

### 2.4 Usage Limit Check Flow

```mermaid
sequenceDiagram
    participant Service
    participant SubscriptionService
    participant SubscriptionRepo
    participant PlanRepository
    participant UsageRepo

    Service->>SubscriptionService: checkUsageLimit(orgId, metric)
    SubscriptionService->>SubscriptionRepo: findByOrganization(orgId)
    SubscriptionRepo-->>SubscriptionService: Subscription

    SubscriptionService->>PlanRepository: findById(planId)
    PlanRepository-->>SubscriptionService: Plan

    SubscriptionService->>UsageRepo: findCurrentByOrganization(orgId)
    UsageRepo-->>SubscriptionService: Usage

    SubscriptionService->>SubscriptionService: Calculate percentage

    alt Limit is null (unlimited)
        SubscriptionService-->>Service: {allowed: true, limit: null}
    else Within Limit
        SubscriptionService-->>Service: {allowed: true, percentUsed: X}
    else Over Limit
        SubscriptionService-->>Service: {allowed: false, percentUsed: 100+}
    end
```

### 2.5 Invoice Generation Flow

```mermaid
sequenceDiagram
    participant Scheduler
    participant InvoiceService
    participant SubscriptionRepo
    participant PlanRepository
    participant InvoiceRepo
    participant Stripe
    participant EmailService

    Scheduler->>InvoiceService: generateMonthlyInvoices()

    loop For each active subscription
        InvoiceService->>SubscriptionRepo: findDueForRenewal()
        SubscriptionRepo-->>InvoiceService: Subscriptions

        InvoiceService->>PlanRepository: findById(planId)
        PlanRepository-->>InvoiceService: Plan pricing

        InvoiceService->>InvoiceService: Calculate line items
        InvoiceService->>InvoiceService: Apply taxes/discounts

        InvoiceService->>InvoiceRepo: save(Invoice)

        opt Stripe Enabled
            InvoiceService->>Stripe: createInvoice()
            Stripe-->>InvoiceService: stripeInvoiceId
        end

        InvoiceService->>EmailService: sendInvoiceEmail()
    end
```

### 2.6 Payment Webhook Flow

```mermaid
sequenceDiagram
    participant Stripe
    participant WebhookController
    participant SubscriptionService
    participant InvoiceRepo
    participant SubscriptionRepo
    participant EventBus

    Stripe->>WebhookController: POST /webhooks/stripe

    alt invoice.paid
        WebhookController->>InvoiceRepo: findByStripeId()
        WebhookController->>InvoiceRepo: markPaid()
        WebhookController->>SubscriptionService: activateSubscription()
        WebhookController->>EventBus: InvoicePaidEvent
    else invoice.payment_failed
        WebhookController->>SubscriptionService: markPastDue()
        WebhookController->>EventBus: PaymentFailedEvent
    else customer.subscription.deleted
        WebhookController->>SubscriptionService: cancelSubscription()
        WebhookController->>EventBus: SubscriptionCanceledEvent
    end

    WebhookController-->>Stripe: 200 OK
```

## Usage Enforcement Flow

```mermaid
flowchart TB
    subgraph Request
        R[API Request]
    end

    subgraph Check
        C1{Get Subscription}
        C2{Get Plan Limits}
        C3{Get Current Usage}
        C4{Within Limit?}
    end

    subgraph Response
        ALLOW[Allow Request]
        DENY[Deny Request]
        WARN[Allow with Warning]
    end

    R --> C1
    C1 --> C2
    C2 --> C3
    C3 --> C4

    C4 -->|< 80%| ALLOW
    C4 -->|80-100%| WARN
    C4 -->|> 100%| DENY
```

## Billing Cycle Flow

```mermaid
flowchart LR
    subgraph Monthly
        M1[Period Start] --> M2[Usage Tracking]
        M2 --> M3[Period End]
        M3 --> M4[Generate Invoice]
        M4 --> M5[Process Payment]
        M5 --> M6[Renew Period]
        M6 --> M1
    end

    subgraph Events
        E1[UsageLimitApproaching]
        E2[InvoiceCreated]
        E3[PaymentProcessed]
        E4[SubscriptionRenewed]
    end

    M2 -.-> E1
    M4 -.-> E2
    M5 -.-> E3
    M6 -.-> E4
```

## Data Store Details

| Store | Type | Purpose |
|-------|------|---------|
| plans | PostgreSQL | Plan definitions and pricing |
| subscriptions | PostgreSQL | Organization subscription state |
| subscription_usage | PostgreSQL | Current period usage tracking |
| subscription_usage_snapshots | PostgreSQL | Historical usage data |
| invoices | PostgreSQL | Billing invoices |
