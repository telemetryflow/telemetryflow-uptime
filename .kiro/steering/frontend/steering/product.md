# TelemetryFlow-Viz — Frontend Product Overview

TelemetryFlow-Viz is the Vue 3 frontend for **TelemetryFlow Uptime v2.6.0** — the UI for uptime monitoring, public status pages, alerting, notifications, an AI assistant, and 5-tier RBAC IAM / multi-tenant management. It talks to the TelemetryFlow Uptime backend REST API (`/api/v2/`); it does **not** connect to an OTLP collector and has no metrics/logs/traces explorers.

## Core Features

- **Uptime Monitoring**: monitor list + detail with uptime %, latency trends, check history and incident timelines
- **Status Pages**: build and manage branded public status pages, incidents, maintenance windows and subscribers
- **Alerting**: alert rules, reusable rule templates, and alert history scoped to uptime & status-page signals
- **Notifications**: notification channels (email/Slack/PagerDuty/webhook) and per-recipient settings
- **AI Assistant (BYOLLM)**: "Ask TFO-Assistant" chat + AI-Agents backed by your own LLM providers
- **IAM Management**: users, roles, permissions, groups with permission-gated UI
- **Tenancy**: organizations, regions, tenants and workspaces
- **Audit Logs**: searchable audit trail views
- **Account & Settings**: profile / security / account management and first-run Setup
- **Dark/Light mode**: full theme support with automatic system detection

## Chart Features

- **Multiple chart types**: toggle between Line, Area, and Bar charts
- **Interactive data points**: hover and click interactions
- **Zoom / time-brush**: drag-to-select a global absolute time window; expand any chart to a full-screen modal
- **Chart synchronization**: linked zooming across related charts in a group

## Technology Stack

- **Framework**: Vue 3.5+ with Composition API (`<script setup>`)
- **Language**: TypeScript 5.x with strict type checking
- **Build Tool**: Vite with fast HMR
- **State Management**: Pinia for reactive stores
- **UI Library**: Naive UI (always wrapped by `Tfo*` design-system components)
- **Styling**: UnoCSS for atomic CSS + SCSS for custom styles
- **Charts**: ECharts with vue-echarts wrapper
- **HTTP client**: Axios (JWT bearer interceptor)
- **Package Manager**: pnpm 9.x

## Architecture

The application follows a modular Vue 3 architecture:

- **Views**: page-level components organized by feature (account, ai, alerts, audit, auth, error, iam, monitoring, settings, tenancy)
- **Components**: reusable `Tfo*` design-system components (charts, tables, panels, inputs, …)
- **Composables**: Vue composition hooks for shared logic
- **Store**: Pinia stores for state management
- **API**: Axios-based clients for the TelemetryFlow Uptime backend (`/api/v2/`)
- **Mocks**: mock data generators for development (`TELEMETRYFLOW_USE_MOCK=true`)

## Data Source Integration

TelemetryFlow-Viz connects to the **TelemetryFlow Uptime backend** (NestJS):

- REST/JSON API under `/api/v2/` for IAM, monitors, status pages, alerts, notifications and AI
- JWT bearer authentication via an Axios interceptor

> There is no TFO-Collector, gRPC endpoint, or OTLP ingestion in this edition — the
> backend actively probes monitored endpoints and the UI reads the stored results.

## Default Access

The backend seed creates one user per RBAC tier (`superadmin`, `administrator`, `developer`, `viewer`, `demo` `@telemetryflow.id`). All share the password set in the backend **`SEED_DEFAULT_PASSWORD`** env var (minimum 12 characters). There are **no hardcoded default credentials**; if `SEED_DEFAULT_PASSWORD` is unset or too short, the default-users seed is skipped.

## Deployment Options

- **Development**: Vite dev server (`http://localhost:3100`) with hot reload
- **Docker**: containerized Nginx build (`telemetryflow/telemetryflow-uptime-viz`)
- **Mock Mode**: standalone mode with mock data (no backend required)
