# Data Flow Diagram (DFD) - Dashboard Module

## Overview

The Dashboard Module implements a comprehensive visualization and dashboard management system based on Domain-Driven Design (DDD) and CQRS (Command Query Responsibility Segregation) principles. It manages:

- **Dashboards**: Dashboard CRUD with widgets and variables
- **Widgets**: 12 widget types for data visualization
- **Templates**: 40+ pre-built dashboard templates
- **Variables**: Dynamic dashboard variables
- **Import/Export**: JSON import/export with secure tokens
- **Public Sharing**: Public dashboard sharing via tokens

The module uses a CQRS architecture where:

- **Commands**: Modify state (Create, Update, Delete, Clone, Share, Import)
- **Queries**: Read state (Get, List, Export)
- **Handlers**: Process commands and queries separately
- **Services**: Widget data transformation, template management, import/export

## Data Flow Diagram

```mermaid
flowchart TB
    subgraph External["External Systems"]
        Client["Client Application<br/>REST API Requests"]
        AuthSystem["Auth Module<br/>JWT Authentication"]
        DataSources["Data Sources<br/>Prometheus, Loki, Tempo"]
        PublicClient["Public Client<br/>Share Token Access"]
    end

    subgraph DashboardModule["Dashboard Module"]
        subgraph Presentation["Presentation Layer"]
            Controllers["Controllers<br/>- DashboardController<br/>- WidgetController<br/>- TemplateController<br/>- PublicDashboardController"]
            Guards["Authorization Guards<br/>- JwtAuthGuard<br/>- OrgGuard"]
            DTOs["DTOs<br/>- Request Validation<br/>- Response Formatting"]
        end

        subgraph Application["Application Layer (CQRS)"]
            subgraph Commands["Commands"]
                DashboardCommands["Dashboard Commands<br/>- CreateDashboard<br/>- UpdateDashboard<br/>- DeleteDashboard<br/>- CloneDashboard<br/>- ShareDashboard<br/>- ToggleFavorite"]
                WidgetCommands["Widget Commands<br/>- AddWidget<br/>- UpdateWidget<br/>- RemoveWidget"]
            end

            subgraph Handlers["Command & Query Handlers"]
                CommandHandlers["Command Handlers<br/>- Process State Changes<br/>- Validate Business Rules<br/>- Generate Tokens"]
                QueryHandlers["Query Handlers<br/>- Fetch Dashboards<br/>- Apply Filters<br/>- Format Responses"]
            end

            subgraph Queries["Queries"]
                DashboardQueries["Dashboard Queries<br/>- GetDashboard<br/>- ListDashboards<br/>- GetByPublicToken"]
            end

            subgraph Services["Application Services"]
                WidgetDataService["WidgetData Service<br/>- Transform Data<br/>- Apply Thresholds<br/>- Format Output"]
                TemplateService["Template Service<br/>- Get Templates<br/>- Search Templates<br/>- Group by Category"]
                ImportExportService["ImportExport Service<br/>- Export Dashboard<br/>- Import Dashboard<br/>- Generate Tokens<br/>- Validate Format"]
            end
        end

        subgraph Domain["Domain Layer"]
            Aggregates["Aggregates<br/>- Dashboard<br/>- WidgetConfig<br/>- DashboardVariable"]
            ValueObjects["Value Objects<br/>- DashboardId<br/>- WidgetPosition<br/>- TimeRange"]
            DomainServices["Domain Logic<br/>- Version Control<br/>- Token Generation"]
            Templates["Template Files<br/>- OTEL Templates<br/>- Monitoring Templates<br/>- Kubernetes Templates<br/>- ... 40+ templates"]
        end

        subgraph Infrastructure["Infrastructure Layer"]
            Repositories["Repositories<br/>- DashboardRepository"]
            Entities["TypeORM Entities<br/>- DashboardEntity"]
        end
    end

    subgraph DataStores["Data Stores"]
        subgraph PostgreSQL["PostgreSQL Database"]
            DashboardsTable[("dashboards<br/>- Dashboard Config<br/>- Widgets JSON<br/>- Variables JSON")]
            TemplatesTable[("dashboard_templates<br/>- Template Definitions")]
            PreferencesTable[("user_dashboard_preferences<br/>- User Favorites")]
        end
    end

    %% Request Flow
    Client -->|HTTP Request<br/>JWT Token| Guards
    Guards -->|Validate Token| AuthSystem
    AuthSystem -.->|User + Org Context| Guards
    Guards -->|Authorize| Controllers
    Controllers -->|Validate Request| DTOs

    %% Public Access Flow
    PublicClient -->|Share Token| Controllers
    Controllers -->|Validate Token| Repositories

    %% Command Flow (Write Operations)
    Controllers -->|Dispatch Command| DashboardCommands
    Controllers -->|Dispatch Command| WidgetCommands

    DashboardCommands -->|Handle| CommandHandlers
    WidgetCommands -->|Handle| CommandHandlers

    CommandHandlers -->|Validate Business Rules| DomainServices
    CommandHandlers -->|Create/Update Aggregates| Aggregates
    CommandHandlers -->|Use Services| ImportExportService
    CommandHandlers -->|Persist| Repositories

    Repositories -->|Write| DashboardsTable
    Repositories -->|Write| PreferencesTable

    %% Query Flow (Read Operations)
    Controllers -->|Dispatch Query| DashboardQueries
    Controllers -->|Use Service| TemplateService
    Controllers -->|Use Service| ImportExportService

    DashboardQueries -->|Handle| QueryHandlers
    QueryHandlers -->|Fetch Data| Repositories

    Repositories -->|Read| DashboardsTable
    Repositories -->|Read| TemplatesTable
    Repositories -->|Read| PreferencesTable

    TemplateService -->|Load| Templates

    %% Data Transformation
    WidgetDataService -->|Query| DataSources
    DataSources -.->|Time Series Data| WidgetDataService
    WidgetDataService -.->|Transformed Data| Controllers

    %% Response Flow
    Repositories -.->|Entities| QueryHandlers
    QueryHandlers -.->|DTOs| Controllers
    Controllers -.->|Response| Client
    Controllers -.->|Public Response| PublicClient

    style DashboardModule fill:#e1f5ff
    style Presentation fill:#fff4e1
    style Application fill:#ffe1f5
    style Commands fill:#ffebcd
    style Queries fill:#e0ffff
    style Domain fill:#f0e68c
    style Infrastructure fill:#e8f5e9
    style PostgreSQL fill:#e8f5e9
    style Services fill:#ffd6e7
```

## Key Components

### Data Sources

1. **PostgreSQL Dashboard Tables**
   - **dashboards**: Dashboard definitions with JSONB widgets and variables
   - **dashboard_templates**: Pre-built template definitions
   - **user_dashboard_preferences**: User favorites and settings

2. **Template Files**
   - Static TypeScript template definitions
   - 40+ pre-built templates organized by category
   - OTEL, Monitoring, Kubernetes mandatory templates

3. **External Data Sources**
   - **Prometheus**: Metrics data for widgets
   - **Loki**: Log data for log widgets
   - **Tempo/Jaeger**: Trace data for trace widgets

### Data Processors

#### Command Handlers (State Modification)

1. **Dashboard Command Handlers**
   - `CreateDashboardHandler`: Creates new dashboard with validation
   - `UpdateDashboardHandler`: Updates dashboard with version control
   - `DeleteDashboardHandler`: Deletes dashboard with event publishing
   - `CloneDashboardHandler`: Clones dashboard to new instance
   - `ShareDashboardHandler`: Generates public share token
   - `ToggleFavoriteHandler`: Toggles favorite status

2. **Widget Command Handlers**
   - `AddWidgetHandler`: Adds widget to dashboard
   - `UpdateWidgetHandler`: Updates widget configuration
   - `RemoveWidgetHandler`: Removes widget from dashboard

#### Query Handlers (State Retrieval)

1. **Dashboard Query Handlers**
   - `GetDashboardHandler`: Retrieves dashboard by ID or token
   - `ListDashboardsHandler`: Lists dashboards with filters and pagination

#### Application Services

1. **WidgetData Service**
   - Transforms raw data for widget display
   - Applies thresholds and color coding
   - Formats time series, tables, logs, traces

2. **Template Service**
   - Loads templates from static files
   - Searches templates by query
   - Groups templates by category
   - Returns mandatory, featured, category-specific templates

3. **ImportExport Service**
   - Exports dashboard to JSON format
   - Imports dashboard from JSON with validation
   - Generates/regenerates export tokens
   - Validates import data structure

### Data Sinks

1. **PostgreSQL Tables**
   - All dashboard data persisted to PostgreSQL
   - JSONB for flexible widget/variable storage
   - Organization-level data isolation

2. **API Responses**
   - Dashboard DTOs with widget data
   - Template listings by category
   - Export JSON format for portability

## Data Transformations

### Create Dashboard Command

**Input**: `CreateDashboardCommand`
- `organizationId`, `name`, `createdBy`
- `description`, `workspaceId`
- `layout`, `widgets[]`, `variables[]`
- `timeRange`, `refreshInterval`, `tags`

**Processing**:
1. Validate name uniqueness within organization
2. Create Dashboard aggregate
3. Create WidgetConfig value objects for each widget
4. Create DashboardVariable value objects
5. Persist via DashboardRepository
6. Emit DashboardCreatedEvent

**Output**: Created dashboard with ID

### Export Dashboard

**Input**: `dashboardId`, `organizationId`, `options`

**Processing**:
1. Fetch dashboard from repository
2. Validate organization ownership
3. Build export format with version
4. Include metadata if requested

**Output**: `DashboardExportFormat` JSON

### Import Dashboard

**Input**: `DashboardExportFormat`, `ImportOptions`

**Processing**:
1. Validate import data structure
2. Check version compatibility
3. Validate widgets (assign IDs if missing)
4. Validate variables
5. Check name uniqueness
6. Create Dashboard aggregate
7. Persist via DashboardRepository

**Output**: `DashboardImportResult` with success/warnings/errors

### Widget Data Transformation

**Input**: Widget queries, time range

**Processing**:
1. Execute queries against data sources
2. Transform based on widget type:
   - `timeseries`: Time-series formatting
   - `stat`: Single value extraction
   - `table`: Tabular formatting
   - `logs`: Log line formatting
   - `traces`: Trace span formatting
3. Apply thresholds and colors
4. Apply field transformations

**Output**: Formatted widget data for frontend

## External Integrations

### Auth Module

**Integration**: JWT authentication and authorization

**Data Flow**:
- Auth module validates JWT tokens
- Guards extract user and organization context
- Dashboard operations scoped to organization

### Data Source Integrations

**Prometheus**:
- Metrics queries for stat, gauge, timeseries widgets
- Label values for variable queries

**Loki**:
- Log queries for logs widgets
- Log volume for timeseries

**Tempo/Jaeger**:
- Trace queries for traces widgets
- Service map data for service_map widgets

## Security Considerations

### Multi-Tenancy Isolation

- All dashboards scoped by `organization_id`
- Queries filter by organization
- Public tokens provide read-only access

### Token-Based Access

- **Public Token**: Read-only public sharing
- **Export Token**: Export access without auth
- Tokens are 32-character random strings
- Tokens can be regenerated/revoked

### Data Validation

- DTOs validate input at presentation layer
- Domain aggregates enforce business rules
- Import validation prevents malformed data

## Performance Considerations

### JSONB Storage

- Widgets stored as JSONB for flexibility
- PostgreSQL GIN indexes for JSON queries
- No JOIN overhead for widget retrieval

### Template Caching

- Templates loaded from static files
- In-memory caching for template searches
- No database queries for templates

### Pagination

- List queries support limit/offset
- Default page size: 20
- Cursor-based pagination for large datasets

---

**License**: Apache-2.0
**Architecture**: Domain-Driven Design (DDD) + CQRS
**Module Status**: Production-ready
**Last Updated**: 2025-01
