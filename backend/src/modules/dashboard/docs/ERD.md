# Dashboard Module - Entity Relationship Diagram

## Overview

This ERD represents the Dashboard & Visualization module entities and their relationships in the TelemetryFlow Uptime.

## Entities

- **Dashboard**: Dashboard definitions with layout, widgets, variables
- **DashboardTemplate**: Pre-built dashboard templates
- **UserDashboardPreference**: User preferences for dashboards (favorites)
- **Organization**: Parent organization (from IAM module)
- **Workspace**: Parent workspace (from IAM module)
- **User**: Dashboard creator (from IAM module)

## Entity Relationship Diagram

```mermaid
erDiagram
    Dashboard ||--o{ Widget : "contains"
    Dashboard ||--o{ Variable : "has"
    Dashboard }o--|| Organization : "belongs to"
    Dashboard }o--o| Workspace : "optionally belongs to"
    Dashboard }o--|| User : "created by"
    Dashboard ||--o| UserDashboardPreference : "has preferences"

    DashboardTemplate ||--o{ TemplateWidget : "contains"
    DashboardTemplate ||--o{ TemplateVariable : "has"

    Dashboard {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK "nullable"
        varchar name
        text description
        jsonb layout
        jsonb widgets "array of WidgetConfig"
        jsonb variables "array of Variable"
        jsonb time_range
        integer refresh_interval
        text[] tags
        boolean is_public
        varchar public_token UK "nullable"
        varchar export_token UK "nullable"
        boolean is_favorite
        integer version
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
    }

    Widget {
        string id PK
        string title
        enum type "timeseries|gauge|stat|table|pie|bar|heatmap|logs|traces|text|alert_list|service_map"
        jsonb position "x, y, w, h"
        jsonb queries "array of WidgetQuery"
        jsonb options
        jsonb thresholds
        jsonb transformations
        jsonb overrides
    }

    Variable {
        string name PK
        enum type "QUERY|CUSTOM|CONSTANT|INTERVAL|DATASOURCE|TEXTBOX"
        string label
        string query
        string[] options
        string default_value
        boolean multi
        boolean include_all
        integer refresh
        boolean hide
    }

    WidgetQuery {
        string dataSource "prometheus|loki|tempo|influxdb|clickhouse"
        string query
        string refId
        string legend
        boolean hidden
        jsonb options
    }

    DashboardTemplate {
        string id PK
        varchar name
        text description
        enum category "infrastructure|kubernetes|database|messaging|network|cloud|application|business|custom"
        text[] tags
        jsonb layout
        jsonb widgets
        jsonb variables
        jsonb time_range
        integer refresh_interval
    }

    UserDashboardPreference {
        uuid id PK
        uuid user_id FK
        uuid dashboard_id FK
        boolean is_favorite
        jsonb settings
        timestamp created_at
        timestamp updated_at
    }

    Organization {
        uuid organization_id PK
        varchar name
        varchar code UK
    }

    Workspace {
        uuid workspace_id PK
        varchar name
        varchar code UK
        uuid organization_id FK
    }

    User {
        uuid id PK
        varchar email UK
        varchar firstName
        varchar lastName
    }
```

## Cardinality Summary

### One-to-Many Relationships

- **Organization → Dashboard**: One organization has many dashboards (1:N)
- **Workspace → Dashboard**: One workspace has many dashboards (1:N, optional)
- **User → Dashboard**: One user creates many dashboards (1:N)
- **Dashboard → Widget**: One dashboard contains many widgets (1:N, embedded)
- **Dashboard → Variable**: One dashboard has many variables (1:N, embedded)
- **DashboardTemplate → Widget**: One template contains many widgets (1:N, embedded)

### One-to-One Relationships

- **Dashboard → UserDashboardPreference**: One dashboard has one preference per user

## Key Constraints

- **Dashboard**: Unique on (organization_id, name)
- **Dashboard.public_token**: Unique where not null
- **Dashboard.export_token**: Unique where not null
- **DashboardTemplate.id**: Unique template identifier

## Indexes

- Dashboard: (organization_id, name) - unique
- Dashboard: (organization_id, is_favorite)
- Dashboard: (public_token) - unique where not null
- Dashboard: (export_token) - unique where not null
- Dashboard: (workspace_id)
- Dashboard: (created_by)
- UserDashboardPreference: (user_id, dashboard_id) - unique

## JSONB Structures

### Widget Position
```json
{
  "x": 0,
  "y": 0,
  "w": 12,
  "h": 6
}
```

### Widget Query
```json
{
  "dataSource": "prometheus",
  "query": "rate(http_requests_total[5m])",
  "refId": "A",
  "legend": "{{method}} {{status}}"
}
```

### Dashboard Layout
```json
{
  "type": "grid",
  "columns": 24
}
```

### Time Range
```json
{
  "from": "now-1h",
  "to": "now"
}
```

## Entity Counts

- **Total Tables**: 3 (dashboards, dashboard_templates, user_dashboard_preferences)
- **Embedded Entities**: 3 (Widget, Variable, WidgetQuery)
- **Template Count**: 40+ pre-built templates

## Data Types

| Column | Type | Description |
|--------|------|-------------|
| widgets | JSONB Array | Array of WidgetConfig objects |
| variables | JSONB Array | Array of Variable objects |
| layout | JSONB Object | Layout configuration |
| time_range | JSONB Object | Time range settings |
| tags | TEXT[] | PostgreSQL text array |
| thresholds | JSONB Array | Alert thresholds |
