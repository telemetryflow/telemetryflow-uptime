# AI Intelligence Module

The `ai-intelligence` module is TelemetryFlow's machine-learning and AI operations center. It provides four capability pillars that work together to detect problems, explain them, fix them, predict them, and optimize the cost of the underlying infrastructure.

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Sub-Modules](#sub-modules)
  - [Anomaly Detection](#anomaly-detection)
  - [Corrective Maintenance](#corrective-maintenance)
  - [Cost Optimization](#cost-optimization)
  - [Predictive Maintenance](#predictive-maintenance)
- [Domain Model](#domain-model)
- [Data Flow](#data-flow)
- [Detection Algorithms](#detection-algorithms)
- [Baseline Computation](#baseline-computation)
- [AnomalyDetectedEvent Integration](#anomalydetectedevent-integration)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [ClickHouse Analytics Tables](#clickhouse-analytics-tables)
- [Configuration](#configuration)
- [Scheduling](#scheduling)
- [Permissions (RBAC)](#permissions-rbac)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Deployment Considerations](#deployment-considerations)

---

## Architecture Overview

The AI Intelligence module follows the DDD (Domain-Driven Design) pattern with CQRS (Command Query Responsibility Segregation) for all write and read operations. It is composed of four NestJS sub-modules, each independently encapsulated.

```mermaid
graph TB
    subgraph AIIntelligenceModule
        AD[AnomalyDetectionModule]
        CM[CorrectiveMaintenanceModule]
        CO[CostOptimizationModule]
        PM[PredictiveMaintenanceModule]
    end

    CH[(ClickHouse)]
    PG[(PostgreSQL)]
    NATS[NATS Messaging]
    LLM[LLM Module]
    ALR[Alerting Module]
    SCH[NestJS Scheduler]

    AD -->|reads metrics| CH
    AD -->|stores rules, events| PG
    AD -->|AnomalyDetectedEvent| NATS
    AD -->|AI analysis| LLM

    CM -->|listens AnomalyDetectedEvent| NATS
    CM -->|generates plans| LLM
    CM -->|stores plans| PG
    CM -->|fires alerts| ALR

    CO -->|reads cost data| CH
    CO -->|stores accounts, budgets| PG
    CO -->|AI recommendations| LLM

    PM -->|reads metrics| CH
    PM -->|stores models, predictions| PG
    PM -->|HighRiskPredictedEvent| NATS

    SCH -->|periodic evaluation| AD
    SCH -->|baseline refresh| AD
    SCH -->|cost sync| CO
    SCH -->|prediction runs| PM
```

---

## Sub-Modules

### Anomaly Detection

Statistical anomaly detection over metrics and logs using configurable detection rules with z-score, IQR, and threshold-based algorithms.

**Key components:**
- `DetectionRule` aggregate — configuration for a single metric's detection policy
- `AnomalyEvent` entity — immutable record of a detected anomaly stored in ClickHouse
- `BaselineComputationService` — computes temporal baselines grouped by day/hour from historical data
- `StatisticalAnalysisService` — evaluates metric values against baselines using z-score, IQR, or static thresholds
- `AnomalyEvaluationScheduler` — runs every 2 minutes to evaluate all active rules
- `BaselineRefreshScheduler` — runs every 6 hours to refresh stale baselines

**Detection state machine:**

```mermaid
stateDiagram-v2
    [*] --> initializing : Rule created
    initializing --> active : Baseline computed
    active --> baseline_stale : disable() called
    baseline_stale --> active : enable() called
    active --> error : Evaluation fails
    error --> active : markEvaluated() after fix
```

### Corrective Maintenance

LLM-assisted runbook generation and execution planning triggered by anomalies and high-risk predictions.

**Key components:**
- `RemediationPlan` aggregate — lifecycle-managed plan with approve/reject/execute/complete/fail states
- `RemediationAction` entity — individual step within a plan (runbook command, notification, escalation)
- `LLMRemediationService` — prompts the LLM module to generate step-by-step remediation plans
- `RunbookEngineService` — executes approved plan steps in sequence

**Plan state machine:**

```mermaid
stateDiagram-v2
    [*] --> pending : Plan generated
    pending --> approved : approve()
    pending --> rejected : reject()
    approved --> executing : execute()
    executing --> completed : complete()
    executing --> failed : fail()
    rejected --> [*]
    completed --> [*]
    failed --> [*]
```

### Cost Optimization

Multi-cloud cost ingestion, budget alerting, and AI-generated savings recommendations.

**Key components:**
- `CloudAccount` aggregate — credential store + sync scheduler for AWS, Azure, GCP, Alibaba, Huawei, DigitalOcean
- `CostBudget` aggregate — amount, period, scope, and percentage thresholds for alert
- `CostRecommendation` entity — AI-generated savings recommendation with estimated impact
- Cloud adapter per provider: `AwsCostAdapter`, `AzureCostAdapter`, `GcpCostAdapter`, etc.
- `BudgetTrackingService` — evaluates current spend vs. budget thresholds in real time
- `CostAggregationService` — rolls up line-item data for breakdown and trend queries

### Predictive Maintenance

Time-series forecasting of resource health and failure probability using linear regression and Holt-Winters exponential smoothing.

**Key components:**
- `PredictionModel` aggregate — configuration for a predictive model per resource type
- `Prediction` entity — stored forecast with health score and failure probability
- `HealthScoringService` — maps raw metric forecasts to 0–1 health scores
- `TrendForecastingService` — implements linear regression and Holt-Winters smoothing
- `PredictionEvaluationScheduler` — runs enabled models on a configurable interval

---

## Domain Model

```mermaid
classDiagram
    class DetectionRule {
        +id: string
        +organizationId: string
        +metricName: string
        +signalType: metric|log
        +detectionMethod: z-score|iqr|threshold
        +baselineConfig: BaselineConfig
        +state: initializing|active|error
        +enable()
        +disable()
        +updateBaseline(status)
        +markEvaluated()
        +markError(msg)
    }

    class AnomalyEvent {
        +id: string
        +detectionRuleId: string
        +observedValue: number
        +expectedValue: number
        +zScore: number
        +sigmaLevel: number
        +severity: warning|critical
        +timestamp: Date
        +create(props)
        +toPlainObject()
    }

    class RemediationPlan {
        +id: string
        +triggerType: anomaly|prediction|manual
        +status: pending|approved|rejected|executing|completed|failed
        +riskLevel: low|medium|high|critical
        +actions: RemediationAction[]
        +generate(context)
        +approve(userId)
        +reject(userId, comment)
        +execute()
        +complete()
        +fail(reason)
    }

    class CloudAccount {
        +id: string
        +provider: aws|azure|gcp|alibaba|huawei|do
        +syncConfig: SyncConfig
        +isEnabled: boolean
        +testConnection()
        +triggerSync()
    }

    class CostBudget {
        +amount: number
        +currency: string
        +period: monthly|quarterly|annual
        +thresholds: BudgetThreshold[]
        +evaluateSpend(current)
    }

    class PredictionModel {
        +algorithm: linear-regression|holt-winters
        +horizons: 1h|6h|24h[]
        +alertThreshold: number
        +isEnabled: boolean
        +enable()
        +disable()
        +markEvaluated()
        +notifyHighRisk(resourceId, horizon, probability)
    }

    DetectionRule "1" --> "many" AnomalyEvent : generates
    AnomalyEvent "1" --> "0..1" RemediationPlan : triggers
    PredictionModel "1" --> "0..1" RemediationPlan : triggers
    CloudAccount "1" --> "many" CostBudget : scoped by
```

---

## Data Flow

### Anomaly Detection Pipeline

```mermaid
sequenceDiagram
    participant SCH as AnomalyEvaluationScheduler
    participant CH as ClickHouse
    participant SVC as StatisticalAnalysisService
    participant REPO as AnomalyEventCHRepository
    participant NATS as NATS
    participant ALR as AlertingModule

    SCH->>CH: queryCurrentMetricValues(orgId, metricName)
    CH-->>SCH: [{metric, value, labels}]
    SCH->>CH: queryBaselineSegment(rule, dayOfWeek, hourOfDay)
    CH-->>SCH: BaselineStats {mean, stddev, p05, p95, iqr}
    SCH->>SVC: evaluateMetric(value, baseline, config)
    SVC-->>SCH: EvaluationResult {isAnomaly, severity, zScore}
    alt isAnomaly
        SCH->>REPO: save(AnomalyEvent)
        SCH->>NATS: publish(AnomalyDetectedEvent)
        NATS-->>ALR: onAnomalyDetected → create alert
    end
```

### Corrective Maintenance Flow

```mermaid
sequenceDiagram
    participant NATS as NATS
    participant HANDLER as OnAnomalyDetectedHandler
    participant LLM as LLMModule
    participant REPO as RemediationPlanRepository

    NATS->>HANDLER: AnomalyDetectedEvent
    HANDLER->>LLM: generateRemediationPlan(context)
    LLM-->>HANDLER: RemediationPlan{actions[]}
    HANDLER->>REPO: save(plan)
    Note over HANDLER: Plan status = pending
    Note over HANDLER: Awaits human approval
```

### Cost Sync Flow

```mermaid
sequenceDiagram
    participant SCH as CostSyncScheduler
    participant ADAPTER as CloudCostAdapter(AWS/Azure/GCP)
    participant CH as ClickHouse cost_data
    participant SVC as BudgetTrackingService

    SCH->>ADAPTER: fetchCostLineItems(from, to)
    ADAPTER-->>SCH: CostLineItem[]
    SCH->>CH: INSERT INTO cost_data
    SCH->>SVC: evaluateBudgets(orgId)
    SVC-->>SCH: BudgetThresholdCrossed events
```

---

## Detection Algorithms

### Z-Score (Default)

The primary algorithm. Computes a z-score against a temporally segmented baseline (grouped by day-of-week + hour-of-day).

```
z = (observed - mean) / max(stddev, stddevFloor)
```

- `warningSigma` (default: 3.0) — warning threshold
- `criticalSigma` (default: 5.0) — critical threshold
- `stddevFloor` (default: 0.001) — prevents division by zero for constant metrics

**Severity rules:**
| Condition | Severity |
|-----------|----------|
| `|z| >= criticalSigma` | critical |
| `|z| >= warningSigma` | warning |
| `|z| < warningSigma` | none |

### IQR (Interquartile Range)

Outlier detection resistant to long-tail distributions.

```
upperFence = p95 + 1.5 * IQR
criticalUpperFence = p95 + 3.0 * IQR
lowerFence = p05 - 1.5 * IQR
```

### Static Threshold (Cold Start)

Used when insufficient baseline data exists. Flags values more than 1.5× the historical p95.

---

## Baseline Computation

Baselines are computed in ClickHouse via `BaselineComputationService`:

1. Queries the last `lookbackWeeks` weeks of raw metrics from `metrics` table
2. Groups samples by `(day_of_week, hour_of_day)` to capture temporal patterns
3. For each segment, computes: `mean`, `stddev`, `median`, `p05`, `p95`, `iqr`, `sampleCount`
4. Persists segments to `anomaly_baselines` ClickHouse table

Baseline refresh runs automatically every 6 hours via `BaselineRefreshScheduler`. Rules with `baselineStatus = stale` are prioritized.

**Minimum data requirement:** `minDataPoints` (default: 30). Rules with fewer samples remain in `initializing` state.

---

## AnomalyDetectedEvent Integration

When a metric crosses a detection threshold, `AnomalyDetectedEvent` is published to NATS. This event is consumed by:

| Consumer | Action |
|----------|--------|
| `AlertingModule` | Creates a platform alert via `OnAnomalyDetected.handler.ts` |
| `CorrectiveMaintenanceModule` | Optionally generates a `RemediationPlan` |

**Event payload:**

```typescript
class AnomalyDetectedEvent {
  anomalyEventId: string;
  organizationId: string;
  detectionRuleId: string;
  metricName: string;
  signalType: string;
  severity: 'warning' | 'critical';
  observedValue: number;
  expectedValue: number;
  zScore: number;
  sigmaLevel: number;
  anomalyScore: number;
  labels: Record<string, string>;
  notificationChannelIds: string[];
  createAlertOnAnomaly: boolean;
  timestamp: Date;
}
```

---

## API Endpoints

All endpoints require JWT authentication (`Authorization: Bearer <token>`) and are prefixed with `/api/v2/`.

### Anomaly Events

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/anomaly-events` | `ai-intelligence:read` | List anomaly events (paginated) |
| GET | `/api/v2/anomaly-events/timeline` | `ai-intelligence:read` | Time-bucketed anomaly counts |
| GET | `/api/v2/anomaly-events/stats` | `ai-intelligence:read` | Aggregate counts by severity |
| GET | `/api/v2/anomaly-events/:id` | `ai-intelligence:read` | Get single event |
| POST | `/api/v2/anomaly-events/:id/analyze` | `ai-intelligence:write` | LLM root-cause analysis |

### Detection Rules

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/detection-rules` | `ai-intelligence:read` | List rules (paginated) |
| GET | `/api/v2/detection-rules/:id` | `ai-intelligence:read` | Get rule |
| POST | `/api/v2/detection-rules` | `ai-intelligence:write` | Create rule |
| PATCH | `/api/v2/detection-rules/:id` | `ai-intelligence:write` | Update rule |
| DELETE | `/api/v2/detection-rules/:id` | `ai-intelligence:delete` | Delete rule |
| POST | `/api/v2/detection-rules/:id/toggle` | `ai-intelligence:write` | Enable/disable rule |
| POST | `/api/v2/detection-rules/:id/recompute-baseline` | `ai-intelligence:write` | Trigger baseline recompute |

### Remediation Plans

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/remediation-plans` | `ai-intelligence:read` | List plans |
| GET | `/api/v2/remediation-plans/stats` | `ai-intelligence:read` | Plan statistics |
| GET | `/api/v2/remediation-plans/:id` | `ai-intelligence:read` | Get plan |
| POST | `/api/v2/remediation-plans/generate` | `ai-intelligence:write` | Generate plan |
| POST | `/api/v2/remediation-plans/:id/approve` | `ai-intelligence:write` | Approve plan |
| POST | `/api/v2/remediation-plans/:id/reject` | `ai-intelligence:write` | Reject plan |
| POST | `/api/v2/remediation-plans/:id/execute` | `ai-intelligence:write` | Execute plan |
| POST | `/api/v2/remediation-plans/:id/complete` | `ai-intelligence:write` | Mark completed |
| POST | `/api/v2/remediation-plans/:id/fail` | `ai-intelligence:write` | Mark failed |
| PATCH | `/api/v2/remediation-plans/:planId/actions/:actionId` | `ai-intelligence:write` | Update action status |

### Cloud Accounts

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/cloud-accounts` | `ai-intelligence:read` | List accounts |
| GET | `/api/v2/cloud-accounts/:id` | `ai-intelligence:read` | Get account |
| POST | `/api/v2/cloud-accounts` | `ai-intelligence:write` | Register account |
| PATCH | `/api/v2/cloud-accounts/:id` | `ai-intelligence:write` | Update account |
| DELETE | `/api/v2/cloud-accounts/:id` | `ai-intelligence:delete` | Delete account |
| POST | `/api/v2/cloud-accounts/:id/test-connection` | `ai-intelligence:write` | Test credentials |
| POST | `/api/v2/cloud-accounts/:id/sync` | `ai-intelligence:write` | Trigger cost sync |

### Cost Analysis

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/cost-analysis/breakdown` | `ai-intelligence:read` | Cost breakdown by provider/service |
| GET | `/api/v2/cost-analysis/trend` | `ai-intelligence:read` | Daily cost trend |
| GET | `/api/v2/cost-analysis/by-provider` | `ai-intelligence:read` | Cost per cloud provider |
| GET | `/api/v2/cost-analysis/top-services` | `ai-intelligence:read` | Top spending services |

### Cost Budgets

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/cost-budgets` | `ai-intelligence:read` | List budgets |
| GET | `/api/v2/cost-budgets/:id` | `ai-intelligence:read` | Get budget |
| GET | `/api/v2/cost-budgets/:id/status` | `ai-intelligence:read` | Budget utilization |
| POST | `/api/v2/cost-budgets` | `ai-intelligence:write` | Create budget |
| PATCH | `/api/v2/cost-budgets/:id` | `ai-intelligence:write` | Update budget |
| DELETE | `/api/v2/cost-budgets/:id` | `ai-intelligence:delete` | Delete budget |

### Cost Recommendations

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/cost-recommendations` | `ai-intelligence:read` | List recommendations |
| GET | `/api/v2/cost-recommendations/:id` | `ai-intelligence:read` | Get recommendation |
| POST | `/api/v2/cost-recommendations/generate` | `ai-intelligence:write` | Generate recommendations |
| PATCH | `/api/v2/cost-recommendations/:id/status` | `ai-intelligence:write` | Update status |

### Prediction Models

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/prediction-models` | `ai-intelligence:read` | List models |
| GET | `/api/v2/prediction-models/:id` | `ai-intelligence:read` | Get model |
| POST | `/api/v2/prediction-models` | `ai-intelligence:write` | Create model |
| PATCH | `/api/v2/prediction-models/:id` | `ai-intelligence:write` | Update model |
| DELETE | `/api/v2/prediction-models/:id` | `ai-intelligence:delete` | Delete model |
| POST | `/api/v2/prediction-models/:id/toggle` | `ai-intelligence:write` | Enable/disable |
| POST | `/api/v2/prediction-models/:id/run` | `ai-intelligence:write` | Trigger run |

### Predictions

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| GET | `/api/v2/predictions` | `ai-intelligence:read` | List predictions |
| GET | `/api/v2/predictions/timeline` | `ai-intelligence:read` | Prediction time series |
| GET | `/api/v2/predictions/health-scores` | `ai-intelligence:read` | Health scores per resource |
| POST | `/api/v2/predictions/:id/summarize` | `ai-intelligence:write` | Summarize via model run |

---

## Database Schema

### PostgreSQL Tables

**`detection_rules`** (managed by migration `1723000000001`)

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| organization_id | uuid | FK → organizations |
| workspace_id | uuid | nullable |
| name | varchar(255) | |
| metric_name | varchar(500) | |
| signal_type | varchar(50) | metric \| log |
| detection_method | varchar(50) | z-score \| iqr \| threshold |
| baseline_config | jsonb | BaselineConfig object |
| create_alert_on_anomaly | boolean | |
| notification_channel_ids | text[] | |
| state | varchar(50) | initializing \| active \| error |
| baseline_status | varchar(50) | pending \| computing \| ready \| stale |
| last_evaluated_at | timestamptz | |
| last_error_message | text | |
| created_at | timestamptz | |
| updated_at | timestamptz | |
| deleted_at | timestamptz | soft delete |

**`remediation_plans`** — stores plan metadata, trigger info, lifecycle status

**`remediation_actions`** — FK to remediation_plans, stores step type, command, status

**`cloud_accounts`** — provider, credentials (encrypted), sync config

**`cost_budgets`** — budget amount, period, scope, threshold config

**`cost_recommendations`** — AI-generated savings with estimated amount and status

**`prediction_models`** — model config, algorithm, horizons, thresholds

---

## ClickHouse Analytics Tables

**`anomaly_baselines`**

Stores per-rule, per-temporal-segment baseline statistics.

| Column | Type | Notes |
|--------|------|-------|
| organization_id | String | |
| detection_rule_id | String | |
| metric_name | String | |
| day_of_week | UInt8 | 0=Sunday |
| hour_of_day | UInt8 | 0–23 |
| mean | Float64 | |
| stddev | Float64 | |
| median | Float64 | |
| p05 | Float64 | |
| p95 | Float64 | |
| iqr | Float64 | |
| sample_count | UInt32 | |
| computed_at | DateTime64(3) | |

**`anomaly_events`** (MergeTree, partitioned by month)

Stores every detected anomaly. Materialized views provide hourly and daily rollups.

**`cost_data`** (MergeTree)

Raw cost line items from cloud providers. Materialized views provide daily and monthly aggregates.

**`predictions`** (MergeTree)

Stored forecast outputs per model and resource identifier.

---

## Configuration

```bash
# Database
CLICKHOUSE_DB=telemetryflow_db
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=8123
POSTGRES_URL=postgresql://user:pass@localhost:5432/telemetryflow

# Scheduling intervals (cron syntax)
ANOMALY_EVAL_CRON="*/2 * * * *"      # every 2 minutes
BASELINE_REFRESH_CRON="0 */6 * * *"  # every 6 hours
COST_SYNC_CRON="0 1 * * *"           # daily at 1am
PREDICTION_EVAL_CRON="*/15 * * * *"  # every 15 minutes

# LLM integration
LLM_MODULE_ENABLED=true
```

---

## Scheduling

| Scheduler | Cron | Module | Purpose |
|-----------|------|--------|---------|
| `AnomalyEvaluationScheduler` | `*/2 * * * *` | anomaly-detection | Evaluate all active rules |
| `BaselineRefreshScheduler` | `0 */6 * * *` | anomaly-detection | Recompute stale baselines |
| `CostSyncScheduler` | `0 1 * * *` | cost-optimization | Sync cost data from cloud providers |
| `BudgetEvaluationScheduler` | `*/30 * * * *` | cost-optimization | Evaluate budgets vs. spend |
| `PredictionEvaluationScheduler` | `*/15 * * * *` | predictive-maintenance | Run enabled prediction models |

---

## Permissions (RBAC)

All AI Intelligence endpoints use the `ai-intelligence` resource prefix.

| Permission | Tier Access | Description |
|------------|-------------|-------------|
| `ai-intelligence:read` | Viewer+ | Read all AI data |
| `ai-intelligence:write` | Developer+ | Create/update rules, plans, budgets |
| `ai-intelligence:delete` | Administrator+ | Delete resources |

Permissions are seeded in migration `1723000000099-SeedAIIntelligencePermissions.ts`.

---

## Error Handling

- `DomainError` subclasses used for business rule violations (invalid state transitions)
- `InvalidStateTransitionError` on `RemediationPlan` — caught at controller level and surfaced as HTTP 409
- LLM failures are isolated: fallback to empty analysis rather than blocking event storage
- ClickHouse query failures are logged and metric evaluation skips the failing rule rather than crashing the scheduler

---

## Testing

```bash
# Run all AI Intelligence tests
pnpm test --testPathPattern="ai-intelligence"

# Run with coverage
pnpm test:cov --testPathPattern="ai-intelligence"
```

**Test files:**
- `__tests__/DetectionRule.spec.ts` — aggregate state machine
- `__tests__/AnomalyEvent.spec.ts` — entity immutability and getters
- `__tests__/StatisticalAnalysis.spec.ts` — z-score, IQR, static threshold algorithms
- `__tests__/CreateDetectionRule.handler.spec.ts` — CQRS command handler
- `__tests__/PredictionModel.spec.ts` — predictive maintenance aggregate

**Coverage targets:**
- Domain layer: ≥ 95%
- Application layer: ≥ 90%
- Infrastructure layer: ≥ 85%
- Presentation layer: ≥ 85%

---

## Deployment Considerations

1. **ClickHouse baseline table** must be created before the first scheduler run. Run migrations: `pnpm db:migrate:clickhouse:ai` (or the unified `pnpm db:migrate`).

2. **Minimum data requirement**: Detection rules require `minDataPoints` (default 30) samples before baselines can be computed. New environments need at least 30 minutes of metric ingestion before rules become `active`.

3. **LLM integration**: The `LLMAnomalyService`, `LLMRemediationService`, and `LLMCostAnalysisService` delegate to the `LLM` module. Ensure at least one LLM provider is configured per organization before enabling LLM-backed analysis.

4. **Cost adapters**: Each cloud provider requires valid credentials registered as a `CloudAccount`. Credentials are AES-256-GCM encrypted at rest using the `ENCRYPTION_KEY` environment variable.

5. **NATS**: The `AnomalyDetectedEvent` and `HighRiskPredictedEvent` require NATS to be running. Without NATS, events are dropped silently — configure `NATS_URL` and ensure the `domain-events` queue is active.
