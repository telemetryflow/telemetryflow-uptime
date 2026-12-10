<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../docs/assets/tfo-logo-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="../docs/assets/tfo-logo-light.svg">
    <img src="../docs/assets/tfo-logo-light.svg" alt="TelemetryFlow Logo" width="80%">
  </picture>

  <h3>AI-Powered Observability & Incident Response Management (IRM) Platform</h3>
</div>

---

# TelemetryFlow Backend

[![Version](https://img.shields.io/badge/version-3.10.0-blue.svg)](package.json)
[![Build](https://img.shields.io/badge/build-passing-brightgreen.svg)](ZERO_ERRORS_ACHIEVED.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.x-red.svg)](https://nestjs.com/)

## 📋 Overview

TelemetryFlow Backend is a high-performance, scalable observability platform that provides:

- **OTLP Ingestion**: Native OpenTelemetry Protocol support for metrics, logs, and traces
- **Real-time Processing**: Async processing with BullMQ and Redis
- **Multi-tenancy**: Workspace and tenant isolation
- **Alerts & Notifications**: Rule-based alerting with multi-channel notifications
- **Aggregations**: Time-series data rollups for fast querying
- **Audit Logging**: Comprehensive audit trail for compliance

## 🏗️ Architecture

### LEGO Builder Pattern

The codebase follows a decentralized modular architecture:

```
src/modules/
├── 100-core/          # Core IAM, users, organizations
├── 200-auth/          # Authentication & authorization
├── 300-api-keys/      # API key management
├── 400-telemetry/     # Telemetry ingestion & processing
├── 500-monitoring/    # Uptime monitoring & agents
├── 600-alerts/        # Alerting & notifications
├── 700-sso/           # Single sign-on
├── 800-audit/         # Audit logging
├── 900-dashboard/     # Dashboard & visualization
└── 1000-subscription/ # Subscription & billing
```

Each module is self-contained with:
- `domain/` - Business logic, entities, value objects
- `application/` - Use cases, handlers, services
- `infrastructure/` - Persistence, messaging, external services
- `presentation/` - Controllers, DTOs, validators

### Technology Stack

- **Framework**: NestJS 10.x
- **Language**: TypeScript 5.x
- **Databases**:
  - PostgreSQL - Relational data (users, orgs, configs)
  - ClickHouse - Time-series data (metrics, logs, traces)
  - Redis - Caching & message queuing
- **Messaging**:
  - BullMQ - Job queue processing
  - NATS (optional) - Real-time event streaming
- **Observability**:
  - OpenTelemetry - Instrumentation
  - Custom OTLP endpoints - Self-monitoring

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ (LTS recommended)
- pnpm 8+
- Docker & Docker Compose
- PostgreSQL 15+
- ClickHouse 23+
- Redis 7+

### Installation

```bash
# Install dependencies
pnpm install

# Copy environment file
cp .env.example .env

# Configure database connections in .env
```

### Development

```bash
# Start infrastructure (PostgreSQL, ClickHouse, Redis)
pnpm docker:up

# Run database migrations
pnpm migration:run

# Seed database with sample data
pnpm db:seed:all

# Start development server
pnpm dev

# Server runs on http://localhost:3000
```

### Build

```bash
# Build for production
pnpm build

# Output in dist/ directory
```

### Testing

```bash
# Run unit tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Generate coverage report
pnpm test:cov

# Run e2e tests
pnpm test:e2e
```

## 📁 Project Structure

```
backend/
├── src/
│   ├── modules/           # Feature modules (LEGO blocks)
│   ├── shared/            # Shared infrastructure
│   │   ├── clickhouse/    # ClickHouse service
│   │   ├── cors/          # CORS configuration
│   │   ├── messaging/     # Event messaging
│   │   ├── platform/      # Platform utilities
│   │   └── queue/         # Queue processors
│   ├── common/            # Common utilities
│   │   ├── decorators/    # Custom decorators
│   │   ├── interceptors/  # HTTP interceptors
│   │   ├── filters/       # Exception filters
│   │   └── guards/        # Auth guards
│   ├── logger/            # Logger service
│   ├── config/            # Configuration
│   └── main.ts            # Application entry point
├── scripts/               # Database seeds & utilities
├── test/                  # E2E tests
├── dist/                  # Build output
└── package.json
```

## 🔧 Configuration

### Environment Variables

Key environment variables (see `.env.example` for full list):

```env
# Server
PORT=3000
NODE_ENV=development

# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=telemetryflow
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

# ClickHouse
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=8123
CLICKHOUSE_DB=telemetryflow

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d

# NATS (optional)
NATS_URL=nats://localhost:4222
```

## 📊 API Endpoints

### Health & Status

```http
GET /health           # Health check
GET /api/platform/stats  # Platform statistics
```

### Authentication

```http
POST /api/auth/login     # User login
POST /api/auth/logout    # User logout
POST /api/auth/refresh   # Refresh token
```

### OTLP Ingestion

```http
POST /v1/metrics         # Ingest metrics (OTLP)
POST /v1/logs            # Ingest logs (OTLP)
POST /v1/traces          # Ingest traces (OTLP)
```

### API Documentation

Full API documentation available at:
- Swagger UI: http://localhost:3000/api/docs
- OpenAPI JSON: http://localhost:3000/api/docs-json

## 🗄️ Database Schema

### PostgreSQL

Core entities:
- Users, Organizations, Workspaces
- API Keys, Roles, Permissions
- Alert Rules, Notification Channels
- Uptime Checks, Agents

### ClickHouse

Time-series tables:
- `metrics` - Metric data points
- `histogram_metrics` - Histogram buckets
- `logs` - Log entries
- `traces` - Trace spans
- `*_aggregations_*` - Pre-aggregated data
- `uptime_checks` - Uptime monitoring results
- `alert_history` - Alert trigger history
- `audit_logs` - Audit trail

## 🔄 Event Processing

### Queue Architecture

```
OTLP Endpoint → BullMQ Queue → Async Processor → ClickHouse
                    ↓
              NATS Events → Event Processors
```

### Processors

- **OtlpIngestionProcessor**: Process metrics, logs, traces
- **AlertEvaluationProcessor**: Evaluate alert rules
- **NotificationProcessor**: Send notifications
- **AggregationProcessor**: Calculate rollups

## 🎯 Current Status (v3.10.0)

### ✅ Completed

- [x] Zero build errors achieved
- [x] LEGO Builder modular architecture
- [x] Core authentication & authorization
- [x] OTLP endpoint stubs
- [x] Queue processing infrastructure
- [x] Event messaging system
- [x] Service layer stubs for all modules
- [x] Database schemas (PostgreSQL & ClickHouse)
- [x] Logger integration
- [x] OpenTelemetry instrumentation

### 🚧 In Progress (Stubs)

The following services have stub implementations with TODOs:

- [ ] Telemetry ingestion (metrics, logs, traces)
- [ ] Alert evaluation engine
- [ ] Notification delivery (email, Slack, webhook)
- [ ] Aggregation calculations
- [ ] Audit event processing
- [ ] Dashboard real-time updates

See [ZERO_ERRORS_ACHIEVED.md](ZERO_ERRORS_ACHIEVED.md) for implementation roadmap.

## 📝 Scripts

### Database Management

```bash
# Initialize ClickHouse tables
pnpm db:init-clickhouse

# Run PostgreSQL migrations
pnpm migration:run

# Generate new migration
pnpm migration:generate MigrationName

# Revert last migration
pnpm migration:revert

# Seed all data
pnpm db:seed:all

# Seed specific modules
pnpm db:seed:core
pnpm db:seed:iam
pnpm db:seed:monitoring
pnpm db:seed:alerts
pnpm db:seed:telemetry
```

### Code Quality

```bash
# Lint TypeScript files
pnpm lint

# Check naming conventions
pnpm lint:naming

# Fix naming issues
pnpm fix:naming

# Audit naming conventions
pnpm audit:naming
```

### Docker

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Restart specific service
docker-compose restart postgres
```

## 🔐 Security

- JWT-based authentication
- Role-based access control (RBAC)
- API key authentication for OTLP
- Tenant isolation
- Audit logging for all operations
- Rate limiting (TODO)
- Input validation with class-validator
- SQL injection prevention with TypeORM
- XSS protection with helmet

## 🧪 Testing Strategy

```
test/
├── unit/              # Unit tests (services, utilities)
├── integration/       # Integration tests (database, APIs)
└── e2e/              # End-to-end tests (full workflows)
```

Coverage goals:
- Unit tests: 80%+
- Integration tests: Critical paths
- E2E tests: User workflows

## 📚 Documentation

- [ZERO_ERRORS_ACHIEVED.md](ZERO_ERRORS_ACHIEVED.md) - Build status & roadmap
- [CHANGELOG.md](CHANGELOG.md) - Version history
- [COMPREHENSIVE_LEGO_MIGRATION_PLAN.md](COMPREHENSIVE_LEGO_MIGRATION_PLAN.md) - Migration guide
- [MIGRATION_STATUS.md](MIGRATION_STATUS.md) - Migration progress

## 🤝 Contributing

1. Create feature branch from `develop`
2. Make changes following LEGO Builder patterns
3. Add tests for new functionality
4. Ensure build passes: `pnpm build`
5. Run tests: `pnpm test`
6. Submit pull request

### Code Style

- Follow existing patterns in each module
- Use TypeScript strict mode
- Add JSDoc comments for public APIs
- Keep functions small and focused
- Use dependency injection

## 📄 License

Apache-2.0

## 🆘 Support

- Documentation: See `docs/` directory
- Issues: GitHub Issues
- Discussions: GitHub Discussions

## 🏆 Acknowledgments

Built with:
- [NestJS](https://nestjs.com/) - Progressive Node.js framework
- [TypeORM](https://typeorm.io/) - ORM for TypeScript
- [BullMQ](https://docs.bullmq.io/) - Job queue
- [ClickHouse](https://clickhouse.com/) - OLAP database
- [OpenTelemetry](https://opentelemetry.io/) - Observability framework

---

**Version**: 3.10.0
**Last Updated**: 2025-12-11
**Status**: ✅ Zero Build Errors
