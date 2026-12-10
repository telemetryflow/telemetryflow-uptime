# Project Structure & Organization

## Root Directory Structure

```
telemetryflow-viz/
├── src/                    # Source code (TypeScript + Vue)
├── public/                 # Static assets (favicons, images)
├── config/                 # Nginx and SSL configurations
├── docker/                 # Docker-specific configurations
├── docs/                   # Documentation and API specs
├── scripts/                # Utility scripts
├── dist/                   # Production build output
├── build/                  # Build artifacts
└── node_modules/           # Dependencies (managed by pnpm)
```

## Source Code Architecture (src/)

The codebase follows a modular Vue 3 architecture with feature-based organization:

```
src/
├── main.ts                 # Application entry point
├── App.vue                 # Root Vue component
│
├── api/                    # Axios API clients for the TelemetryFlow Uptime backend (/api/v2/)
│   ├── auth.ts             # Auth (login/refresh/logout) + sso.ts
│   ├── uptime.ts           # Uptime monitors + check history
│   ├── statuspage.ts       # Status pages, incidents, maintenance, subscribers
│   ├── alerting.ts         # Alert rules + rule templates
│   ├── notification-channels.ts # Notification channels + settings
│   ├── iam.ts, users.ts, roles.ts, permissions.ts  # IAM
│   ├── organizations.ts, tenants.ts, regions.ts, workspaces.ts # Tenancy
│   ├── audit.ts            # Audit logs
│   └── llm*.ts             # AI assistant / BYOLLM (account, config, uptime, status-page, …)
│
├── components/             # Reusable Vue components
│   ├── charts/             # Chart components
│   │   ├── TimeSeriesChart.vue
│   │   ├── BarChart.vue
│   │   ├── ScatterChart.vue
│   │   ├── HeatmapChart.vue
│   │   ├── GaugeChart.vue
│   │   ├── ChartCard.vue
│   │   ├── MiniChartCard.vue
│   │   ├── ChartTypeToggle.vue
│   │   ├── ChartZoomModal.vue
│   │   ├── StatPanel.vue
│   │   └── index.ts
│   ├── common/             # Common UI components
│   │   ├── DataTable.vue
│   │   ├── DataTableCard.vue
│   │   ├── EmptyState.vue
│   │   ├── LoadingSpinner.vue
│   │   ├── StatCard.vue
│   │   ├── StatsBar.vue
│   │   └── index.ts
│   ├── llm/                # AI assistant components
│   └── monitoring/         # Uptime / status-page components
│
├── platform/               # Tfo* design-system components (charts, tables, panels, inputs)
│
├── composables/            # Vue composition hooks
│   ├── index.ts
│   ├── useChartGroup.ts    # Chart synchronization
│   └── useChartZoom.ts     # Chart zoom functionality
│
├── config/                 # Application configuration
│   ├── index.ts            # Main config exports
│   ├── theme.ts            # Theme configuration
│   └── whitelabel.ts       # White-label branding config
│
├── app/                    # App shell
│   └── layouts/            # AuthLayout, main layout, etc.
│
├── mocks/                  # Mock data (MUST mirror backend seeds)
│   ├── index.ts            # Unified exports
│   ├── shared.ts           # Shared utilities and constants
│   ├── iam.ts              # IAM mock data
│   ├── api-stats.ts        # API stats mock data
│   ├── kubernetes.ts       # Legacy k8s mock data (retained)
│   └── data/               # Static mock data
│       └── correlated-registry.ts
│
├── router/                 # Vue Router configuration
│   └── index.ts            # Route definitions
│
├── store/                  # Pinia stores
│   ├── index.ts            # Store exports
│   ├── app.ts              # App-wide state
│   ├── auth.ts             # Authentication state
│   ├── uptime.ts           # Uptime monitors + status-page state
│   ├── alerts.ts           # Alert rules + notifications state
│   └── llm.ts              # AI-assistant (BYOLLM) state
│
├── styles/                 # Global styles
│   ├── global.scss         # Global styles and utilities
│   ├── variables.scss      # SCSS variables
│   ├── reset.css           # CSS reset
│   └── transitions.css     # Transition animations
│
├── types/                  # TypeScript type definitions
│   ├── index.ts            # Type exports
│   ├── api.ts              # API types
│   ├── dashboard.ts        # Dashboard types
│   ├── metric.ts           # Metric types
│   ├── log.ts              # Log types
│   ├── trace.ts            # Trace types
│   ├── exemplar.ts         # Exemplar types
│   ├── auto-imports.d.ts   # Auto-generated imports
│   └── components.d.ts     # Auto-generated components
│
├── utils/                  # Utility functions
│   ├── index.ts
│   ├── format.ts           # Formatting utilities
│   ├── stats.ts            # Statistical calculations
│   ├── datatable.ts        # DataTable utilities
│   ├── export.ts           # Export utilities
│   ├── clipboard.ts        # Clipboard utilities
│   ├── json.ts             # JSON utilities
│   └── constants.ts        # Constants
│
└── views/                  # Page components (10 feature areas)
    ├── auth/               # Login, register, forgot/reset/change password,
    │                       #   email verification, MFA setup/verify, OAuth/SSO callback
    ├── account/            # Account & profile: profile, security, sessions,
    │                       #   devices, preferences, notifications, organization
    ├── monitoring/         # Uptime monitors (monitoring/uptime) +
    │                       #   public status pages (monitoring/status-page)
    ├── alerts/             # Alert rules + rule templates (operations/alerts)
    ├── iam/                # Users, roles, permissions, assignments, matrix, overview
    ├── tenancy/            # Regions, organizations, workspaces, tenants
    ├── audit/              # Audit logs + analytics
    ├── ai/                 # AI assistant (BYOLLM): ai-assistant, ai-agent(s)
    ├── settings/           # Notification channels + app settings
    └── error/              # Error pages (401/403/500/502/503/504)
```

## Configuration Structure (config/)

Service configurations for deployment:

```
config/
├── nginx/                  # Nginx configuration
│   ├── nginx.conf          # Main Nginx config
│   └── conf.d/
│       ├── default.conf    # SSL server config
│       ├── default.conf.init # HTTP-only config
│       └── local.conf      # Local development config
├── certbot/                # Let's Encrypt configuration
│   └── cli.ini             # Certbot CLI settings
└── init-ssl.sh             # SSL initialization script
```

## Naming Conventions

### Files and Directories

#### Vue Components

- **Single File Components**: PascalCase (e.g., `TimeSeriesChart.vue`, `DataTable.vue`)
- **Page Components**: kebab-case (e.g., `index.vue`, `detail.vue`)
- **Feature Components**: PascalCase with descriptive names (e.g., `TraceFilterSidebar.vue`)

#### TypeScript Files

- **Composables**: camelCase with `use` prefix (e.g., `useChartGroup.ts`)
- **Stores**: kebab-case (e.g., `uptime.ts`, `alerts.ts`)
- **Types**: kebab-case (e.g., `uptime.ts`, `statuspage.ts`)
- **Utils**: kebab-case (e.g., `format.ts`, `stats.ts`)
- **API Clients**: kebab-case (e.g., `uptime.ts`, `statuspage.ts`)

#### Styles

- **Global Styles**: kebab-case (e.g., `global.scss`, `variables.scss`)
- **Component Styles**: Scoped within `.vue` files or separate `.scss` files

### Code Conventions

#### Vue Components

- **Component Names**: PascalCase in script, kebab-case in templates
- **Props**: camelCase in script, kebab-case in templates
- **Events**: kebab-case (e.g., `@update:value`, `@chart-zoom`)
- **Composables**: camelCase with `use` prefix (e.g., `useChartGroup()`)

#### TypeScript

- **Interfaces**: PascalCase with `I` prefix optional (e.g., `Metric`, `IMetric`)
- **Types**: PascalCase (e.g., `MetricType`, `ChartOptions`)
- **Enums**: PascalCase (e.g., `ChartType`, `LogLevel`)
- **Constants**: SCREAMING_SNAKE_CASE (e.g., `DEFAULT_REFRESH_INTERVAL`)

## Mock Data Structure

The mock data system is modular and feature-based:

```
src/mocks/
├── index.ts                # Unified exports
├── shared.ts               # Shared utilities, constants, random generators/formatters
├── iam.ts                  # IAM mock data (users, roles, permissions)
├── api-stats.ts            # API stats mock data
├── kubernetes.ts           # Legacy k8s mock data (retained; not a core Uptime view)
└── data/
    └── correlated-registry.ts  # Static correlated reference data
```

> Mock data MUST mirror the backend seeds (IAM users/roles, uptime monitors,
> status pages, alert rules + templates, notification channels, LLM providers).
> `config.useMock` branches each API client between mock and live.

## Route Structure

```
# Public / auth
/login                      # Login
/register                   # Register
/forgot-password            # Request password reset
/reset-password             # Reset password
/change-password            # Change password
/verify-email               # Email verification
/mfa-setup, /mfa-verify     # Multi-factor auth
/auth/sso/callback          # OAuth/SSO callback (and /auth/sso/error)
/status/:slug               # Public status page (and /status/t/:token subscriber view)

# Authenticated app (platform/* layout)
/platform/account/*         # Profile, security, sessions, devices, preferences, organization
/platform/iam/*             # Users, roles, permissions, assignments, matrix, overview
/platform/tenancy/*         # Regions, organizations, workspaces, tenants
/platform/audit-logs        # Audit logs
/platform/settings/*        # Notification channels + app settings
/monitoring/uptime          # Uptime monitors + check history
/monitoring/status-page     # Status-page management
/operations/alerts          # Alert rules (/operations/alerts/rules, /rule-templates)
/ai/ai-assistant            # AI assistant (BYOLLM); /ai/ai-agent(s)
/error/*                    # Error pages
```

## Import Path Conventions

- **Absolute imports**: Use `@/` for `src/` directory (e.g., `@/components/charts`)
- **Relative imports**: Use `./` or `../` for nearby files
- **Barrel exports**: Use `index.ts` files for clean imports
- **Auto imports**: Vue APIs, composables, and stores are auto-imported

### Examples

```typescript
// Absolute imports (preferred)
import { TimeSeriesChart } from "@/components/charts";
import { useUptimeStore } from "@/store/uptime";
import type { UptimeMonitor } from "@/types/uptime";

// Relative imports (for nearby files)
import { formatDuration } from "./utils";
import MonitorCard from "./MonitorCard.vue";

// Auto-imported (no import needed)
const route = useRoute();
const router = useRouter();
const uptimeStore = useUptimeStore();
```

## Component Organization

### Feature-based Components

Each page is a thin orchestrator, a `composables/` segment (state, fetch, timers), and self-contained section `components/` (stat panels, charts, datatables):

```
views/monitoring/uptime/
├── index.vue               # Thin orchestrator page
├── composables/            # useUptimeData, polling, derived state
├── components/             # Stat panels, charts, monitor list sections
└── __test__/               # Co-located specs
```

### Shared Components

Reusable components are organized by category:

```
components/
├── charts/                 # Chart components (reusable across features)
├── common/                 # Common UI components (tables, cards, etc.)
├── llm/                    # AI-assistant components
└── monitoring/             # Uptime / status-page components
```

> Design-system `Tfo*` components live under `platform/` (see repo-root CLAUDE.md).

## Environment-Specific Files

- **Development**: `.env.development` (local dev configuration)
- **Production**: `.env.production` (production configuration)
- **Examples**: `.env.development.example`, `.env.production.example`
- **Docker**: Environment variables in `docker-compose.yml` files
- **Vite**: Environment variables accessed via `import.meta.env`

## Build Output Structure

```
dist/
├── assets/
│   ├── index-[hash].js     # Main bundle
│   ├── vue-vendor-[hash].js # Vue dependencies
│   ├── ui-vendor-[hash].js  # UI library
│   ├── chart-vendor-[hash].js # Chart library
│   ├── index-[hash].css    # Compiled styles
│   └── [asset]-[hash].*    # Other assets
├── index.html              # Entry HTML
├── favicon.png
├── favicon.svg
└── user.svg
```

## Documentation Structure

```
docs/
├── README.md               # Main documentation
├── api-reference.md        # API documentation
├── architecture.md         # Architecture overview
├── components.md           # Component documentation
├── configuration.md        # Configuration guide
├── deployment.md           # Deployment guide
├── development.md          # Development guide
├── dfd.md                  # Data flow diagrams
├── erd.md                  # Entity relationship diagrams
├── faq.md                  # Frequently asked questions
├── getting-started.md      # Getting started guide
├── mock-server.md          # Mock server documentation
├── openapi.yaml            # OpenAPI specification
├── overview.md             # Project overview
└── troubleshooting.md      # Troubleshooting guide
```

This structure ensures a clean, maintainable, and scalable Vue 3 application with clear separation of concerns and feature-based organization.
