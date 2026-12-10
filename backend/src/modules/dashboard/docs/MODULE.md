# Dashboard Module

**Version**: 1.0.0
**Type**: Self-Contained DDD Module
**Status**: Production Ready

---

## Module Overview

Complete Dashboard & Visualization module with:
- Dashboard CRUD operations
- 12 Widget types (timeseries, gauge, stat, table, pie, bar, heatmap, logs, traces, text, alert_list, service_map)
- Dashboard variables (6 types)
- 40+ Pre-built templates
- JSON import/export with unique tokens
- Public sharing via secure tokens

---

## Database Schema

### Tables (3)
- `dashboards` - Dashboard definitions with widgets, variables, layout
- `dashboard_templates` - Pre-built dashboard templates
- `user_dashboard_preferences` - User favorites and preferences

---

## API Endpoints

### Dashboard Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/dashboards` | Create dashboard |
| GET | `/dashboards` | List dashboards |
| GET | `/dashboards/:id` | Get dashboard by ID |
| PUT | `/dashboards/:id` | Update dashboard |
| DELETE | `/dashboards/:id` | Delete dashboard |
| POST | `/dashboards/:id/clone` | Clone dashboard |
| POST | `/dashboards/:id/share` | Share/unshare dashboard |
| POST | `/dashboards/:id/favorite` | Toggle favorite |

### Import/Export

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/dashboards/:id/export-token` | Generate export token |
| POST | `/dashboards/:id/export-token/regenerate` | Regenerate token |
| GET | `/dashboards/export/:token` | Export by token (public) |
| GET | `/dashboards/export/:token/download` | Download JSON by token |
| POST | `/dashboards/import` | Import dashboard from JSON |
| POST | `/dashboards/import/batch` | Batch import dashboards |

### Widgets

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/dashboards/:id/widgets` | Add widget |
| PUT | `/dashboards/:id/widgets/:widgetId` | Update widget |
| DELETE | `/dashboards/:id/widgets/:widgetId` | Remove widget |

### Templates

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/dashboard-templates` | List all templates |
| GET | `/dashboard-templates/categories` | List categories |
| GET | `/dashboard-templates/mandatory` | Get mandatory templates |
| GET | `/dashboard-templates/featured` | Get featured templates |
| GET | `/dashboard-templates/otel` | Get OTEL templates |
| GET | `/dashboard-templates/monitoring` | Get monitoring templates |
| GET | `/dashboard-templates/kubernetes` | Get Kubernetes templates |
| GET | `/dashboard-templates/:id` | Get template by ID |

### Public Access

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/public/dashboards/:token` | View public dashboard |

---

## Widget Types

| Type | Description | Data Source |
|------|-------------|-------------|
| `timeseries` | Time-based line/area charts | Prometheus, InfluxDB |
| `gauge` | Gauge/speedometer visualization | Prometheus |
| `stat` | Single stat display | Prometheus |
| `table` | Tabular data display | Any |
| `pie` | Pie/donut charts | Prometheus |
| `bar` | Bar charts | Prometheus |
| `heatmap` | Heatmap visualization | Prometheus |
| `logs` | Log viewer | Loki |
| `traces` | Trace viewer | Tempo, Jaeger |
| `text` | Markdown/HTML text | Static |
| `alert_list` | Alert list display | Alertmanager |
| `service_map` | Service dependency map | Traces |

---

## Template Categories

| Category | Templates | Description |
|----------|-----------|-------------|
| OTEL | 5 | OpenTelemetry dashboards (Metrics, Logs, Traces, Exemplars, Correlations) |
| Monitoring | 6 | Infrastructure monitoring (Overview, Agent, CPU, Memory, Storage, Network) |
| Kubernetes | 8 | Kubernetes dashboards (Cluster, Namespace, Nodes, Pods, Deployments, PV, Services) |
| Infrastructure | 3 | General infrastructure |
| Database | 5 | Database monitoring (PostgreSQL, Redis, MongoDB, MySQL, ClickHouse) |
| Messaging | 3 | Message queue dashboards (RabbitMQ, Kafka, NATS) |
| Network | 3 | Network monitoring (NGINX, HAProxy, Traffic) |
| Cloud | 4 | Cloud provider dashboards (AWS EC2, RDS, Lambda, GCP) |
| Application | 7 | Application dashboards (HTTP API, gRPC, JVM, Go, Node.js, Tracing, Logs) |
| Business | 4 | Business dashboards (SLO, Alerts, Cost, Executive) |
| Custom | 1 | Blank template |

---

## Module Commands

```bash
# Run migrations
pnpm migration:run

# Seed templates
pnpm seed:dashboard

# Run tests
pnpm test:dashboard
```

---

## Multi-Tenancy

Dashboards are scoped by:
```
Organization → Workspace → Dashboard
```

- `organization_id`: Required for all dashboards
- `workspace_id`: Optional workspace scoping
- `created_by`: User who created the dashboard

---

**Documentation**: See `docs/api/openapi.yaml`
