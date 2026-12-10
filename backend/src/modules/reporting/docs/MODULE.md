# Reporting Module

**Version**: 1.0.0
**Type**: Self-Contained DDD Module
**Status**: Production Ready

---

## Module Overview

The Reporting module provides automated scheduled report generation for TelemetryFlow. It produces daily, weekly, and monthly reports covering infrastructure utilization, service reliability, alerting activity, and user management. Reports are assembled by the `ReportEngineService`, which orchestrates four dedicated section services to produce structured output containing metrics, charts, and tables. Reports can be delivered to configurable recipients via email or accessed through the REST API.

### Key Capabilities

- **Scheduled Report Generation**: Daily (6:00 AM), Weekly (Monday 6:00 AM), Monthly (1st of month 6:00 AM)
- **Five Report Types**: Utilization, Reliability, Alerting, User Management, Comprehensive (all sections combined)
- **CQRS Architecture**: Separated command and query paths via CommandBus/QueryBus
- **Async Processing**: Report generation jobs dispatched to BullMQ `REPORTS` queue
- **Multi-Tenant**: Reports scoped to organization with workspace-level filtering
- **Configurable Sections**: Each report definition specifies which sections to include
- **Recipient Management**: Email delivery to configured recipients on completion

---

## Architecture

### Component Diagram

```mermaid
graph TB
    subgraph Presentation[Presentation Layer]
        ReportController[ReportController<br/>REST API - /api/v2/reports]
    end

    subgraph Application[Application Layer]
        subgraph CQRS[CQRS Bus]
            CommandBus[CommandBus]
            QueryBus[QueryBus]
        end

        subgraph CommandHandlers[Command Handlers]
            CreateReportHandler[CreateReportDefinitionHandler]
            UpdateReportHandler[UpdateReportDefinitionHandler]
            DeleteReportHandler[DeleteReportDefinitionHandler]
            TriggerReportHandler[TriggerReportExecutionHandler]
            CancelReportHandler[CancelReportExecutionHandler]
        end

        subgraph QueryHandlers[Query Handlers]
            ListReportsHandler[ListReportDefinitionsHandler]
            GetReportHandler[GetReportDefinitionHandler]
            ListExecutionsHandler[ListReportExecutionsHandler]
            GetExecutionHandler[GetReportExecutionHandler]
        end

        subgraph Services[Application Services]
            ReportEngine[ReportEngineService<br/>Orchestrator]
            Scheduler[ReportSchedulerService<br/>@Cron Decorators]
        end
    end

    subgraph Domain[Domain Layer]
        subgraph Aggregates
            ReportDefinition[ReportDefinition<br/>Aggregate Root]
            ReportExecution[ReportExecution]
        end

        subgraph ValueObjects[Value Objects]
            ReportType[ReportType]
            ScheduleConfig[ScheduleConfig]
            ReportSection[ReportSection]
            ExecutionStatus[ExecutionStatus]
        end

        subgraph DomainEvents[Domain Events]
            ReportCreated[ReportDefinitionCreatedEvent]
            ExecutionStarted[ReportExecutionStartedEvent]
            ExecutionCompleted[ReportExecutionCompletedEvent]
            ExecutionFailed[ReportExecutionFailedEvent]
        end
    end

    subgraph Infrastructure[Infrastructure Layer]
        subgraph Persistence
            ReportDefEntity[ReportDefinition Entity<br/>TypeORM]
            ReportExecEntity[ReportExecution Entity<br/>TypeORM]
            ReportDefRepo[ReportDefinitionRepository]
            ReportExecRepo[ReportExecutionRepository]
        end

        subgraph Queue[Queue Integration]
            BullMQ[BullMQ<br/>REPORTS Queue]
            ReportProcessor[ReportProcessor<br/>Worker]
        end

        subgraph SectionServices[Section Services]
            UtilizationSection[UtilizationSectionService<br/>CPU, Memory, Disk, Network]
            ReliabilitySection[ReliabilitySectionService<br/>Uptime, SLA, MTTR, MTBF]
            AlertingSection[AlertingSectionService<br/>Alerts, Incidents, Trends]
            UserMgmtSection[UserManagementSectionService<br/>Activity, Sessions, Roles]
        end
    end

    subgraph Storage[Data Storage]
        PostgreSQL[(PostgreSQL<br/>Definitions & Executions)]
        ClickHouse[(ClickHouse<br/>Metrics & Telemetry)]
        Redis[(Redis<br/>Cache & Queue)]
    end

    ReportController --> CommandBus
    ReportController --> QueryBus
    CommandBus --> CommandHandlers
    QueryBus --> QueryHandlers
    CommandHandlers --> ReportDefRepo
    CommandHandlers --> ReportExecRepo
    QueryHandlers --> ReportDefRepo
    QueryHandlers --> ReportExecRepo
    TriggerReportHandler --> BullMQ
    ReportProcessor --> ReportEngine
    ReportEngine --> UtilizationSection
    ReportEngine --> ReliabilitySection
    ReportEngine --> AlertingSection
    ReportEngine --> UserMgmtSection
    Scheduler --> BullMQ
    ReportDefRepo --> PostgreSQL
    ReportExecRepo --> PostgreSQL
    UtilizationSection --> ClickHouse
    ReliabilitySection --> ClickHouse
    AlertingSection --> PostgreSQL
    UserMgmtSection --> PostgreSQL
    BullMQ --> Redis

    style Presentation fill:#e1f5ff
    style Application fill:#fff4e1
    style Domain fill:#ffe1f5
    style Infrastructure fill:#e0ffff
    style Storage fill:#f0fff0
```

### Report Generation Sequence

```mermaid
sequenceDiagram
    participant Scheduler as ReportSchedulerService
    participant Queue as BullMQ (REPORTS)
    participant Processor as ReportProcessor
    participant Engine as ReportEngineService
    participant Utilization as UtilizationSectionService
    participant Reliability as ReliabilitySectionService
    participant Alerting as AlertingSectionService
    participant UserMgmt as UserManagementSectionService
    participant PG as PostgreSQL
    participant CH as ClickHouse
    participant Notification as Notification Module

    Note over Scheduler,Notification: Scheduled Report Trigger (e.g., Daily at 6:00 AM)
    Scheduler->>PG: Query active report definitions due for execution
    PG-->>Scheduler: List of ReportDefinitions
    loop For each due ReportDefinition
        Scheduler->>Queue: Enqueue report generation job
    end

    Note over Queue,Notification: Async Report Processing
    Queue->>Processor: Dequeue job
    Processor->>PG: Create ReportExecution (status: pending)
    Processor->>PG: Update ReportExecution (status: running)
    Processor->>Engine: Generate report (definition, execution)

    Engine->>Engine: Resolve sections from definition

    alt Utilization section requested
        Engine->>Utilization: Generate utilization data
        Utilization->>CH: Query CPU, Memory, Disk, Network metrics
        CH-->>Utilization: Aggregated metrics
        Utilization-->>Engine: Section result (metrics, charts, tables)
    end

    alt Reliability section requested
        Engine->>Reliability: Generate reliability data
        Reliability->>CH: Query uptime checks, response times
        Reliability->>PG: Query SLA configurations
        CH-->>Reliability: Time-series data
        PG-->>Reliability: SLA targets
        Reliability-->>Engine: Section result (metrics, charts, tables)
    end

    alt Alerting section requested
        Engine->>Alerting: Generate alerting data
        Alerting->>PG: Query alerts, incidents, escalations
        PG-->>Alerting: Alert history and incident data
        Alerting-->>Engine: Section result (metrics, charts, tables)
    end

    alt User Management section requested
        Engine->>UserMgmt: Generate user management data
        UserMgmt->>PG: Query user activity, sessions, role changes
        PG-->>UserMgmt: User management data
        UserMgmt-->>Engine: Section result (metrics, charts, tables)
    end

    Engine->>Engine: Assemble final report (merge sections, compute summary)
    Engine-->>Processor: Completed report result

    Processor->>PG: Update ReportExecution (status: completed, result JSONB)

    alt Recipients configured
        Processor->>Notification: Send report email to recipients
    end
```

### Execution Status State Diagram

```mermaid
stateDiagram-v2
    [*] --> pending: Job enqueued
    pending --> running: Worker picks up job
    running --> completed: All sections generated successfully
    running --> failed: Unrecoverable error
    running --> partially_completed: Some sections failed
    pending --> cancelled: User cancels before start
    running --> cancelled: User cancels during execution

    completed --> [*]
    failed --> [*]
    partially_completed --> [*]
    cancelled --> [*]

    note right of pending
        Job is in the BullMQ
        REPORTS queue waiting
        for a worker
    end note

    note right of running
        ReportEngineService is
        actively generating
        report sections
    end note

    note right of completed
        All requested sections
        generated; result stored
        in JSONB column
    end note

    note right of failed
        Error details stored
        in error_message column;
        retries exhausted
    end note
```

---

## Report Types

| Type              | Sections Included                                            | Description                                          |
| ----------------- | ------------------------------------------------------------ | ---------------------------------------------------- |
| `utilization`     | Utilization                                                  | Infrastructure resource usage (CPU, Memory, Disk, Network) |
| `reliability`     | Reliability                                                  | Service uptime, SLA compliance, MTTR, MTBF           |
| `alerting`        | Alerting                                                     | Alert volumes, incident trends, escalation metrics   |
| `user_management` | User Management                                              | User activity, session analytics, role distributions |
| `comprehensive`   | Utilization + Reliability + Alerting + User Management       | Full platform report combining all four sections     |

---

## Section Data Model

Each section service produces a standardized output structure:

```typescript
interface SectionResult {
  sectionType: 'utilization' | 'reliability' | 'alerting' | 'user_management';
  generatedAt: string;       // ISO 8601 timestamp
  periodStart: string;       // Report period start
  periodEnd: string;         // Report period end
  metrics: MetricItem[];     // Key-value numeric metrics
  charts: ChartData[];       // Chart definitions for frontend rendering
  tables: TableData[];       // Tabular data with headers and rows
  summary: string;           // Human-readable section summary
}

interface MetricItem {
  label: string;             // e.g., "Average CPU Usage"
  value: number;             // e.g., 72.4
  unit: string;              // e.g., "%"
  trend: 'up' | 'down' | 'stable';
  changePercent: number;     // Period-over-period change
}

interface ChartData {
  chartType: 'line' | 'bar' | 'pie' | 'area' | 'stacked_bar';
  title: string;
  labels: string[];
  datasets: DatasetItem[];
}

interface TableData {
  title: string;
  headers: string[];
  rows: (string | number)[][];
  sortColumn?: number;
  sortDirection?: 'asc' | 'desc';
}
```

### Section Details

#### Utilization Section

| Metric             | Source      | Description                                  |
| ------------------ | ----------- | -------------------------------------------- |
| Average CPU %      | ClickHouse  | Mean CPU utilization across all hosts         |
| Peak CPU %         | ClickHouse  | Maximum observed CPU utilization              |
| Average Memory %   | ClickHouse  | Mean memory utilization across all hosts      |
| Disk Usage %       | ClickHouse  | Average disk capacity consumed                |
| Network In (GB)    | ClickHouse  | Total inbound network traffic                 |
| Network Out (GB)   | ClickHouse  | Total outbound network traffic                |
| Top 10 Hosts       | ClickHouse  | Hosts ranked by resource consumption          |

#### Reliability Section

| Metric              | Source             | Description                                  |
| ------------------- | ------------------ | -------------------------------------------- |
| Overall Uptime %    | ClickHouse         | Aggregate uptime across all monitors         |
| SLA Compliance      | PostgreSQL + CH    | Percentage of monitors meeting SLA target    |
| MTTR (minutes)      | ClickHouse         | Mean time to recovery                        |
| MTBF (hours)        | ClickHouse         | Mean time between failures                   |
| P95 Response (ms)   | ClickHouse         | 95th percentile response time                |
| Incidents Count     | PostgreSQL         | Total incidents in reporting period          |
| Monitors by Status  | PostgreSQL         | Breakdown of up/down/degraded monitors       |

#### Alerting Section

| Metric                  | Source     | Description                                  |
| ----------------------- | ---------- | -------------------------------------------- |
| Total Alerts Fired      | PostgreSQL | Count of alerts triggered                    |
| Critical Alerts         | PostgreSQL | Count of critical-severity alerts            |
| Avg Acknowledgement (m) | PostgreSQL | Mean time to acknowledge alerts              |
| Avg Resolution (m)      | PostgreSQL | Mean time to resolve alerts                  |
| Top Alert Rules         | PostgreSQL | Most frequently triggered alert rules        |
| Alert Trend             | PostgreSQL | Period-over-period alert volume comparison   |
| Escalation Rate %       | PostgreSQL | Percentage of alerts escalated               |

#### User Management Section

| Metric                | Source     | Description                                  |
| --------------------- | ---------- | -------------------------------------------- |
| Active Users          | PostgreSQL | Distinct users with activity in period       |
| New Users             | PostgreSQL | Users created in reporting period             |
| Avg Sessions / User   | PostgreSQL | Mean session count per active user           |
| Role Distribution     | PostgreSQL | Breakdown of users by role                   |
| Failed Logins         | PostgreSQL | Count of failed authentication attempts      |
| API Key Usage         | PostgreSQL | API key activity metrics                     |
| Top Active Users      | PostgreSQL | Users ranked by activity volume              |

---

## Schedules

Report definitions include a `schedule_config` JSONB column that controls automated generation.

| Schedule  | Cron Expression | Trigger Time                    | Default Period Covered    |
| --------- | --------------- | ------------------------------- | ------------------------- |
| `daily`   | `0 6 * * *`     | Every day at 6:00 AM            | Previous 24 hours         |
| `weekly`  | `0 6 * * 1`     | Every Monday at 6:00 AM         | Previous 7 days           |
| `monthly` | `0 6 1 * *`     | 1st of each month at 6:00 AM   | Previous calendar month   |

### Scheduler Configuration

The report scheduler is controlled by the `REPORT_SCHEDULER_ENABLED` environment variable. When disabled, scheduled reports will not fire, but manual triggers via the API remain available.

```typescript
@Injectable()
export class ReportSchedulerService {
  constructor(
    private readonly reportDefinitionRepo: IReportDefinitionRepository,
    private readonly queue: Queue,
    @Inject('REPORT_SCHEDULER_ENABLED')
    private readonly schedulerEnabled: boolean,
  ) {}

  @Cron('0 6 * * *')
  async triggerDailyReports(): Promise<void> {
    if (!this.schedulerEnabled) return;
    const definitions = await this.reportDefinitionRepo.findBySchedule('daily');
    for (const def of definitions) {
      await this.queue.add('generate-report', { definitionId: def.id, schedule: 'daily' });
    }
  }

  @Cron('0 6 * * 1')
  async triggerWeeklyReports(): Promise<void> {
    if (!this.schedulerEnabled) return;
    const definitions = await this.reportDefinitionRepo.findBySchedule('weekly');
    for (const def of definitions) {
      await this.queue.add('generate-report', { definitionId: def.id, schedule: 'weekly' });
    }
  }

  @Cron('0 6 1 * *')
  async triggerMonthlyReports(): Promise<void> {
    if (!this.schedulerEnabled) return;
    const definitions = await this.reportDefinitionRepo.findBySchedule('monthly');
    for (const def of definitions) {
      await this.queue.add('generate-report', { definitionId: def.id, schedule: 'monthly' });
    }
  }
}
```

---

## Queue Integration

Report generation uses BullMQ with a dedicated `REPORTS` queue backed by Redis.

| Property          | Value                              |
| ----------------- | ---------------------------------- |
| Queue Name        | `REPORTS`                          |
| Concurrency       | 3 (configurable)                   |
| Max Retries       | 2                                  |
| Retry Backoff     | Exponential (1s, 4s)               |
| Job Timeout       | 300,000 ms (5 minutes)             |
| Remove on Complete| After 7 days                       |
| Remove on Fail    | After 30 days                      |

### Job Payload

```typescript
interface ReportJobPayload {
  definitionId: string;   // UUID of the report definition
  schedule: 'daily' | 'weekly' | 'monthly' | 'manual';
  triggeredBy?: string;   // User ID if manually triggered
  filters?: Record<string, any>;  // Optional override filters
}
```

---

## API Endpoints

All endpoints are prefixed with `/api/v2/reports` and require authentication with organization-scoped access.

### Report Definitions

| Method | Endpoint                  | Description                       |
| ------ | ------------------------- | --------------------------------- |
| GET    | `/`                       | List report definitions           |
| POST   | `/`                       | Create a report definition        |
| GET    | `/:id`                    | Get report definition by ID       |
| PUT    | `/:id`                    | Update a report definition        |
| DELETE | `/:id`                    | Delete a report definition        |

### Report Executions

| Method | Endpoint                         | Description                            |
| ------ | -------------------------------- | -------------------------------------- |
| POST   | `/:id/trigger`                   | Manually trigger report generation     |
| GET    | `/:id/executions`                | List executions for a definition       |
| GET    | `/:id/executions/:executionId`   | Get execution details and result       |
| POST   | `/:id/executions/:executionId/cancel` | Cancel a pending or running execution |

---

## Module Structure

```mermaid
graph TB
    subgraph reporting[reporting/]
        subgraph domain[domain/]
            subgraph aggregates[aggregates/]
                ReportDefinition[ReportDefinition.ts<br/>Report configuration<br/>and schedule]
                ReportExecution[ReportExecution.ts<br/>Individual execution<br/>and result]
            end

            subgraph repositories[repositories/]
                IReportDefinitionRepo[IReportDefinitionRepository.ts]
                IReportExecutionRepo[IReportExecutionRepository.ts]
            end

            subgraph valueObjects[value-objects/]
                ReportType[ReportType.ts]
                ExecutionStatus[ExecutionStatus.ts]
                ScheduleConfig[ScheduleConfig.ts]
            end

            subgraph events[events/]
                ReportDefinitionCreated[ReportDefinitionCreatedEvent.ts]
                ExecutionStarted[ReportExecutionStartedEvent.ts]
                ExecutionCompleted[ReportExecutionCompletedEvent.ts]
                ExecutionFailed[ReportExecutionFailedEvent.ts]
            end
        end

        subgraph application[application/]
            subgraph commands[commands/]
                CreateReportCmd[CreateReportDefinitionCommand.ts]
                UpdateReportCmd[UpdateReportDefinitionCommand.ts]
                DeleteReportCmd[DeleteReportDefinitionCommand.ts]
                TriggerReportCmd[TriggerReportExecutionCommand.ts]
                CancelReportCmd[CancelReportExecutionCommand.ts]
            end

            subgraph queries[queries/]
                ListReportsQuery[ListReportDefinitionsQuery.ts]
                GetReportQuery[GetReportDefinitionQuery.ts]
                ListExecutionsQuery[ListReportExecutionsQuery.ts]
                GetExecutionQuery[GetReportExecutionQuery.ts]
            end

            subgraph handlers[handlers/]
                CmdHandlers[Command Handlers]
                QryHandlers[Query Handlers]
            end

            subgraph dto[dto/]
                CreateReportDto[CreateReportDefinitionDto.ts]
                UpdateReportDto[UpdateReportDefinitionDto.ts]
                ReportDefinitionResponseDto[ReportDefinitionResponseDto.ts]
                ReportExecutionResponseDto[ReportExecutionResponseDto.ts]
            end
        end

        subgraph infrastructure[infrastructure/]
            subgraph persistence[persistence/]
                subgraph entities[entities/]
                    ReportDefEntity[ReportDefinition.entity.ts]
                    ReportExecEntity[ReportExecution.entity.ts]
                end

                subgraph repos[repositories/]
                    ReportDefRepoImpl[ReportDefinitionRepository.ts]
                    ReportExecRepoImpl[ReportExecutionRepository.ts]
                end

                subgraph migrations[migrations/]
                    Migration[CreateReportingTables.ts]
                end
            end

            subgraph queue[queue/]
                ReportProcessor[ReportProcessor.ts<br/>BullMQ Worker]
            end

            subgraph services[services/]
                ReportEngineService[ReportEngineService.ts]
                ReportSchedulerService[ReportSchedulerService.ts]
                UtilizationSectionService[UtilizationSectionService.ts]
                ReliabilitySectionService[ReliabilitySectionService.ts]
                AlertingSectionService[AlertingSectionService.ts]
                UserMgmtSectionService[UserManagementSectionService.ts]
            end
        end

        subgraph presentation[presentation/]
            subgraph controllers[controllers/]
                ReportController[Report.controller.ts]
            end
        end

        subgraph docs[docs/]
            MODULE[MODULE.md]
            ERD[ERD.md]
        end

        ReportingModule[reporting.module.ts]
        Index[index.ts]
    end
```

---

## Configuration

| Environment Variable        | Type    | Default | Description                                   |
| --------------------------- | ------- | ------- | --------------------------------------------- |
| `REPORT_SCHEDULER_ENABLED`  | boolean | `true`  | Enable/disable automated scheduled reports    |
| `REPORT_QUEUE_CONCURRENCY`  | number  | `3`     | Max concurrent report generation workers      |
| `REPORT_JOB_TIMEOUT_MS`    | number  | `300000`| Maximum time for a single report job (ms)     |
| `REPORT_MAX_RETRIES`        | number  | `2`     | Maximum retry attempts for failed jobs        |
| `REPORT_RETENTION_DAYS`     | number  | `90`    | Days to retain completed execution results    |

---

## Integration Points

```mermaid
graph TB
    subgraph ReportingModule[Reporting Module]
        Engine[ReportEngineService]
        Scheduler[ReportSchedulerService]
        Processor[ReportProcessor]
    end

    subgraph MonitoringModule[Monitoring Module]
        Uptime[Uptime Monitors]
        VM[VM Metrics]
    end

    subgraph TelemetryModule[Telemetry Module]
        Metrics[Metrics Store]
    end

    subgraph AlertingModule[Alerting Module]
        Alerts[Alert History]
        Incidents[Incident Records]
    end

    subgraph IAMModule[IAM Module]
        Users[User Activity]
        Sessions[Session Data]
        Roles[Role Assignments]
    end

    subgraph NotificationModule[Notification Module]
        Email[Email Service]
    end

    subgraph SubscriptionModule[Subscription Module]
        Usage[Usage Tracker]
    end

    Engine -->|Query uptime & SLA| Uptime
    Engine -->|Query CPU, Memory, Disk, Network| VM
    Engine -->|Query aggregated metrics| Metrics
    Engine -->|Query alerts & incidents| Alerts
    Engine -->|Query alerts & incidents| Incidents
    Engine -->|Query user activity| Users
    Engine -->|Query sessions| Sessions
    Engine -->|Query roles| Roles
    Processor -->|Send report emails| Email
    Scheduler -->|Track report count| Usage

    style ReportingModule fill:#e1f5ff
    style MonitoringModule fill:#ffe1f5
    style TelemetryModule fill:#fff4e1
    style AlertingModule fill:#fce4ec
    style IAMModule fill:#e8f5e9
    style NotificationModule fill:#f3e5f5
    style SubscriptionModule fill:#e0ffff
```

---

## Database Tables

- `report_definitions` - Report configurations, schedule, sections, recipients
- `report_executions` - Individual execution records with status and results

See [ERD.md](./ERD.md) for detailed entity relationships.

---

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
