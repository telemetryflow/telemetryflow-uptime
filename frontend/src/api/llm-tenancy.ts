/**
 * Tenancy Context Mock Data for LLM AI Insights
 * Realistic Q&A pairs for multi-tenant UPTIME configuration analysis.
 * Scope: organizations / regions / tenants / workspaces that own uptime
 * monitors and status pages — monitor & status-page quotas, check volume,
 * availability/SLA, SSL coverage, check-result retention. No telemetry
 * ingestion (metrics/logs/traces), collectors or OTLP in this product.
 */

export interface MockQA {
  question: string;
  answer: string;
}

export const TENANCY_MOCK_DATA: MockQA[] = [
  {
    question: "Show me the multi-tenant hierarchy",
    answer: `## Multi-Tenant Hierarchy

### Organizational Structure
\`\`\`
TelemetryFlow Uptime
├── Region: US East (us-east-1)      ← checks run from here
│   ├── Organization: TelemetriData Inc.
│   │   ├── Workspace: Production
│   │   │   ├── Tenant: prod-main
│   │   │   └── Tenant: prod-staging
│   │   ├── Workspace: Development
│   │   │   └── Tenant: dev-team-alpha
│   │   └── Workspace: QA
│   │       └── Tenant: qa-automation
│   └── Organization: CloudNative Ltd.
│       ├── Workspace: Production  → Tenant: cn-prod
│       └── Workspace: Sandbox     → Tenant: cn-sandbox
├── Region: EU West (eu-west-1)
│   └── Organization: EuroTech GmbH → Tenant: et-prod-eu
└── Region: APAC (ap-southeast-3)
    └── Organization: AsiaPacific Corp. → Tenant: ap-prod
\`\`\`

Every **monitor** and **status page** is owned by a tenant inside a workspace,
inside an organization, pinned to a check **region**. RBAC scopes who can see
and edit each level (5-tier: Super Admin → Administrator → Developer → Viewer →
Demo).`,
  },
  {
    question: "What's the resource usage per tenant?",
    answer: `## Per-Tenant Usage

| Tenant | Monitors | Checks/min | Status Pages | Alert Rules | Avg Uptime | % of Quota |
|---|---|---|---|---|---|---|
| prod-main | 48 | 96 | 3 | 22 | 99.95% | 48% |
| prod-staging | 12 | 12 | 1 | 6 | 99.80% | 12% |
| cn-prod | 31 | 62 | 2 | 15 | 99.90% | 31% |
| et-prod-eu | 27 | 54 | 2 | 11 | 99.97% | 27% |
| ap-prod | 19 | 38 | 1 | 8 | 99.88% | 19% |

Usage is driven by **monitor count** and **check frequency** (checks/min =
Σ monitors ÷ interval). SSL monitors add a daily certificate probe. Tune the
check interval to stay under quota rather than deleting monitors.`,
  },
  {
    question: "How do I create a new organization and workspace?",
    answer: `## Create Organization + Workspace

\`\`\`bash
# 1. Create the organization (region = where checks run from)
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/organizations \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "name": "Acme Corp", "regionId": "us-east-1", "plan": "team" }'

# 2. Create a workspace inside it
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/workspaces \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "organizationId": "org-acme", "name": "Production" }'
\`\`\`

The workspace is where **monitors** and **status pages** live. Default quotas
come from the org plan; adjust them per workspace afterwards. Only an
Administrator (or Super Admin) can create organizations.`,
  },
  {
    question: "Are there any tenant isolation issues?",
    answer: `## Tenant Isolation Check

✅ **No isolation issues detected.** Monitor results and status-page data are
isolated by \`organization_id\` + \`workspace_id\` on every query.

| Boundary | Enforcement | Scope | Status |
|---|---|---|---|
| Monitors / checks | \`organization_id\` row filter | PostgreSQL + ClickHouse | ✅ Active |
| Status pages | \`organization_id\` + slug uniqueness | PostgreSQL | ✅ Active |
| API keys | Keyed-HMAC, tenant-scoped | per workspace | ✅ Active |
| RBAC | 5-tier, org-scoped roles | all surfaces | ✅ Active |

A monitor created in \`prod-main\` is never visible to \`cn-prod\`. Public status
pages are the only intentionally cross-visible surface, and only for pages
explicitly marked public.`,
  },
  {
    question: "What's the tenant data residency status?",
    answer: `## Data Residency

| Organization | Region | Check Results Stored In | Residency |
|---|---|---|---|
| TelemetriData Inc. | us-east-1 | US East | ✅ Compliant |
| CloudNative Ltd. | us-east-1 | US East | ✅ Compliant |
| EuroTech GmbH | eu-west-1 | EU West | ✅ GDPR-compliant |
| AsiaPacific Corp. | ap-southeast-3 | APAC | ✅ Compliant |

Uptime **check results** (uptime_checks) and **status-page** data are written to
the organization's home region only. Checks are *executed* from the assigned
check region, so an EU org's probes originate in EU and results never leave it.`,
  },
  {
    question: "Show me tenant billing and quota usage",
    answer: `## Billing & Quota

| Tenant | Plan | Monitors (used/max) | Status Pages | Checks/mo | Est. Cost |
|---|---|---|---|---|---|
| prod-main | Business | 48 / 100 | 3 / 10 | 4.1M | $149 |
| cn-prod | Team | 31 / 50 | 2 / 5 | 2.7M | $79 |
| et-prod-eu | Team | 27 / 50 | 2 / 5 | 2.3M | $79 |
| ap-prod | Starter | 19 / 25 | 1 / 2 | 1.6M | $29 |

Billing is a function of **monitors**, **check volume**, and **status pages** —
not data ingestion. To lower cost, widen the check interval on low-criticality
monitors or consolidate redundant monitors.`,
  },
  {
    question: "How do I migrate a tenant between regions?",
    answer: `## Migrate a Tenant Between Regions

\`\`\`bash
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/tenants/tn-apac/migrate \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "targetRegionId": "eu-west-1", "copyHistory": true }'
\`\`\`

| Step | What moves | Downtime |
|---|---|---|
| 1 | Tenant + workspace + org metadata | none |
| 2 | Monitor definitions & schedules | none (paused briefly) |
| 3 | Check **region** re-pinned → probes now run from EU | none |
| 4 | Historical check results copied (optional) | none |

Monitors keep probing throughout; only the **check origin region** changes. SSL
and status-page config carry over unchanged.`,
  },
  {
    question: "What are the tenant-level retention policies?",
    answer: `## Check-Result Retention

| Data | Default Retention | Isolated By |
|---|---|---|
| uptime_checks (raw) | 90 days | tenant_id ✅ |
| hourly rollups | 13 months | tenant_id ✅ |
| incidents | 24 months | tenant_id ✅ |
| audit logs | 12 months | tenant_id ✅ |

Retention is set per plan and can be shortened per tenant to control storage.
Raw per-check rows age out first; hourly uptime/latency rollups are kept far
longer so SLA history survives. No telemetry/trace data is stored — only
monitor check results and incidents.`,
  },
];

export const TENANCY_CONVERSATION_TITLES: string[] = [
  "Multi-tenant hierarchy overview",
  "Per-tenant monitor usage",
  "Create organization and workspace",
  "Tenant isolation review",
  "Tenant data residency status",
  "Tenant billing and quota usage",
  "Migrate a tenant between regions",
  "Tenant check-result retention",
];

export const TENANCY_REGIONS_MOCK_DATA: MockQA[] = [
  {
    question: "List all configured deployment regions and their status",
    answer: `## Check Regions

| Region | Code | Check Nodes | Status | Orgs | Monitors |
|---|---|---|---|---|---|
| US East | us-east-1 | 4 | 🟢 Healthy | 2 | 79 |
| EU West | eu-west-1 | 3 | 🟢 Healthy | 1 | 27 |
| APAC | ap-southeast-3 | 2 | 🟢 Healthy | 1 | 19 |

Each region is a pool of **check nodes** that execute monitor probes (HTTP, TCP,
ping, SSL) and write results to the region's store. Region health = fraction of
check nodes reachable and keeping their schedule.`,
  },
  {
    question: "How do I provision a new deployment region?",
    answer: `## Provision a Check Region

\`\`\`bash
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/regions \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "code": "ap-south-1", "name": "APAC South", "checkNodes": 2 }'
\`\`\`

| Step | Action |
|---|---|
| 1 | Register the region code + display name |
| 2 | Bring up check nodes (probe runners) |
| 3 | Health-gate: region goes live once nodes pass self-check |
| 4 | Make it selectable for new organizations |

Super Admin only. New monitors can be pinned to the region as soon as it reports
healthy.`,
  },
  {
    question: "What is the capacity and health status per region?",
    answer: `## Region Capacity & Health

| Region | Check Nodes | Checks/min (used/cap) | p95 Probe Latency | Health |
|---|---|---|---|---|
| us-east-1 | 4 | 158 / 400 | 142 ms | 🟢 |
| eu-west-1 | 3 | 54 / 300 | 96 ms | 🟢 |
| ap-southeast-3 | 2 | 38 / 200 | 180 ms | 🟢 |

Capacity is **checks/min** the node pool can sustain. When a region nears cap,
add a check node or widen intervals. Probe latency here is the time nodes take
to run a check, distinct from each monitored endpoint's own response time.`,
  },
  {
    question: "What is the latency between deployment regions?",
    answer: `## Inter-Region Latency (control plane)

| From → To | RTT |
|---|---|
| us-east-1 → eu-west-1 | 78 ms |
| us-east-1 → ap-southeast-3 | 211 ms |
| eu-west-1 → ap-southeast-3 | 165 ms |

This is control-plane replication latency (config + results sync), not the
latency a monitor measures against its target. To measure a target's latency
from multiple vantage points, assign the same monitor to more than one check
region.`,
  },
  {
    question: "How do I set the default region for new organizations?",
    answer: `## Default Region

\`\`\`bash
curl -X PATCH https://app.telemetryflow.id/api/v2/tenancy/settings \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "defaultRegionId": "us-east-1" }'
\`\`\`

New organizations (and their monitors) are created in this region unless the
caller specifies another. Pick the region closest to most of your monitored
targets for the most representative check latency.`,
  },
  {
    question: "What are the region-specific resource quotas and limits?",
    answer: `## Region Quotas

| Region | Max Monitors | Max Checks/min | Max Status Pages | Max Alert Rules |
|---|---|---|---|---|
| us-east-1 | 1,000 | 400 | 50 | 500 |
| eu-west-1 | 750 | 300 | 40 | 400 |
| ap-southeast-3 | 500 | 200 | 25 | 250 |

Region quotas cap the aggregate across all organizations pinned to that region.
Organization and workspace quotas are carved out of these. Raise a region's cap
by adding check nodes.`,
  },
  {
    question: "How is failover configured between regions?",
    answer: `## Region Failover

\`\`\`
Primary: us-east-1  ──(node pool unhealthy)──►  Failover: us-west-2
\`\`\`

| Setting | Value |
|---|---|
| Health check | check-node heartbeat every 15s |
| Trigger | > 50% of nodes unreachable for 60s |
| Action | pending probes re-dispatched to failover region |
| Results | written to primary store once it recovers |

Monitors keep running during a region outage — probes just originate from the
failover node pool. Status pages stay served. No monitor config is lost.`,
  },
  {
    question: "What are the region quota limits and how do I adjust them?",
    answer: `## Adjust Region Quotas

\`\`\`bash
curl -X PATCH https://app.telemetryflow.id/api/v2/tenancy/regions/us-east-1/quota \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "maxMonitors": 1500, "maxChecksPerMinute": 600, "maxStatusPages": 75 }'
\`\`\`

Increasing \`maxChecksPerMinute\` usually requires more **check nodes** in the
region (see capacity). Decreasing a quota below current usage is rejected —
reduce monitors or widen intervals first.`,
  },
  {
    question: "How do I fetch region health and check-node data via API?",
    answer: `## Region Health API

\`\`\`bash
curl https://app.telemetryflow.id/api/v2/tenancy/regions/us-east-1/health \\
  -H "Authorization: Bearer $TOKEN"
\`\`\`

\`\`\`json
{
  "regionId": "us-east-1",
  "status": "healthy",
  "checkNodes": { "total": 4, "healthy": 4 },
  "checksPerMinute": 158,
  "capacityPerMinute": 400,
  "p95ProbeLatencyMs": 142
}
\`\`\`

Returns check-node counts, current check throughput, capacity headroom and probe
latency — the signals you need to decide whether to scale the region.`,
  },
  {
    question: "How are tenants distributed across regions?",
    answer: `## Tenant Distribution

| Region | Tenants | Monitors | Status Pages |
|---|---|---|---|
| us-east-1 | prod-main, prod-staging, dev-team-alpha, qa-automation, cn-prod, cn-sandbox | 79 | 5 |
| eu-west-1 | et-prod-eu | 27 | 2 |
| ap-southeast-3 | ap-prod | 19 | 1 |

us-east-1 is the busiest pool. If probe latency there climbs, rebalance by
migrating a tenant to a nearer region (see tenant migration) or add check nodes.`,
  },
];

export const TENANCY_REGIONS_CONVERSATION_TITLES: string[] = [
  "Check regions and status",
  "Provision a new region",
  "Region capacity and health",
  "Inter-region latency",
  "Default region for new orgs",
  "Region resource quotas",
  "Region failover configuration",
  "Adjust region quotas",
  "Region health via API",
  "Tenant distribution across regions",
];

export const TENANCY_ORGANIZATIONS_MOCK_DATA: MockQA[] = [
  {
    question: "Show all organizations and their subscription plan",
    answer: `## Organizations & Plans

| Organization | Plan | Monitors | Status Pages | Members | Region |
|---|---|---|---|---|---|
| TelemetriData Inc. | Business | 60 | 4 | 18 | us-east-1 |
| CloudNative Ltd. | Team | 31 | 2 | 9 | us-east-1 |
| EuroTech GmbH | Team | 27 | 2 | 7 | eu-west-1 |
| AsiaPacific Corp. | Starter | 19 | 1 | 4 | ap-southeast-3 |

The plan sets the quota ceiling for monitors, status pages, alert rules and
members. Upgrade to raise limits.`,
  },
  {
    question: "How do I create and configure a new organization?",
    answer: `## Create & Configure an Organization

\`\`\`bash
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/organizations \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "name": "Acme Corp",
    "regionId": "us-east-1",
    "plan": "team",
    "adminEmail": "administrator.telemetryflow@telemetryflow.id"
  }'
\`\`\`

Then: invite members with org-scoped roles, create a Production workspace, and
add your first monitors + a public status page. SSO and data residency are
configured per organization afterwards.`,
  },
  {
    question: "Which organizations are approaching their quota limits?",
    answer: `## Quota Pressure

| Organization | Metric | Used / Max | % |
|---|---|---|---|
| TelemetriData Inc. | Monitors | 60 / 70 | ⚠️ 86% |
| TelemetriData Inc. | Alert Rules | 44 / 50 | ⚠️ 88% |
| CloudNative Ltd. | Status Pages | 2 / 5 | 40% |

⚠️ **TelemetriData Inc.** is near its monitor and alert-rule ceilings. Either
upgrade the plan or retire stale monitors (3 monitors have been paused > 30
days). Nothing else is close to a limit.`,
  },
  {
    question: "Show me the organization hierarchy and nested workspaces",
    answer: `## Org → Workspace → Monitors

\`\`\`
TelemetriData Inc.
├── Workspace: Production   → 42 monitors · 3 status pages
├── Workspace: Development  → 12 monitors · 1 status page
└── Workspace: QA           →  6 monitors · 0 status pages
\`\`\`

Workspaces partition an org's monitors and status pages by environment or team.
RBAC can scope a Developer to a single workspace so they only manage that
environment's monitors.`,
  },
  {
    question: "What are the usage metrics per organization this month?",
    answer: `## Monthly Usage

| Organization | Checks Run | Avg Uptime | Incidents | SSL Monitors | Status-Page Views |
|---|---|---|---|---|---|
| TelemetriData Inc. | 5.2M | 99.95% | 3 | 38 | 12,400 |
| CloudNative Ltd. | 2.7M | 99.90% | 2 | 19 | 3,100 |
| EuroTech GmbH | 2.3M | 99.97% | 1 | 15 | 2,050 |
| AsiaPacific Corp. | 1.6M | 99.88% | 4 | 9 | 870 |

"Usage" here is **checks run** and resulting availability — the product's unit of
work. AsiaPacific Corp.'s 4 incidents are worth a look (mostly SSL near-expiry
warnings).`,
  },
  {
    question: "How do I configure SSO for an organization?",
    answer: `## Configure SSO

\`\`\`bash
curl -X PUT https://app.telemetryflow.id/api/v2/tenancy/organizations/org-td/sso \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "provider": "oidc",
    "issuer": "https://login.telemetridata.com",
    "clientId": "...",
    "defaultRole": "viewer"
  }'
\`\`\`

SSO users land with a default org-scoped role (e.g. Viewer) and can be elevated
per the 5-tier RBAC model. Supported: OIDC, SAML, Google, GitHub, Microsoft.
Members signing in via SSO are auto-provisioned into this organization only.`,
  },
  {
    question: "What are the contact details and admin users for each organization?",
    answer: `## Org Admins & Contacts

| Organization | Primary Admin | Email | Members |
|---|---|---|---|
| TelemetriData Inc. | priya.sharma | administrator.telemetryflow@telemetryflow.id | 18 |
| CloudNative Ltd. | james.lee | admin@cloudnative.example | 9 |
| EuroTech GmbH | anna.weber | admin@eurotech.example | 7 |
| AsiaPacific Corp. | kenji.tan | admin@asiapacific.example | 4 |

Admins receive incident and SSL-expiry escalations for their org's monitors and
own the status-page incident communications.`,
  },
  {
    question: "What is the billing summary for each organization?",
    answer: `## Billing Summary

| Organization | Plan | Monitors | Status Pages | Checks/mo | Monthly |
|---|---|---|---|---|---|
| TelemetriData Inc. | Business | 60 | 4 | 5.2M | $149 |
| CloudNative Ltd. | Team | 31 | 2 | 2.7M | $79 |
| EuroTech GmbH | Team | 27 | 2 | 2.3M | $79 |
| AsiaPacific Corp. | Starter | 19 | 1 | 1.6M | $29 |

Line items: base plan + monitors over the included count + extra status pages.
Check volume within the plan is included; very high-frequency monitors can push
you into the next tier.`,
  },
  {
    question: "How do I configure data residency settings for an organization?",
    answer: `## Data Residency

\`\`\`bash
curl -X PATCH https://app.telemetryflow.id/api/v2/tenancy/organizations/org-eu/residency \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "homeRegionId": "eu-west-1", "pinChecks": true }'
\`\`\`

With \`pinChecks: true\`, all of the org's monitors probe from — and store results
in — the EU region, satisfying GDPR data-locality. Existing monitors are
re-pinned on the next schedule; status-page data follows the same home region.`,
  },
  {
    question: "How do I list all workspaces belonging to a specific organization?",
    answer: `## List an Org's Workspaces

\`\`\`bash
curl https://app.telemetryflow.id/api/v2/tenancy/organizations/org-td/workspaces \\
  -H "Authorization: Bearer $TOKEN"
\`\`\`

\`\`\`json
[
  { "id": "ws-prod", "name": "Production",  "monitors": 42, "statusPages": 3 },
  { "id": "ws-dev",  "name": "Development", "monitors": 12, "statusPages": 1 },
  { "id": "ws-qa",   "name": "QA",          "monitors": 6,  "statusPages": 0 }
]
\`\`\`

Each entry reports the monitor and status-page counts so you can see how an
org's checks are distributed across environments.`,
  },
];

export const TENANCY_ORGANIZATIONS_CONVERSATION_TITLES: string[] = [
  "Organizations and plans",
  "Create and configure an organization",
  "Organizations near quota limits",
  "Organization hierarchy and workspaces",
  "Monthly usage per organization",
  "Configure SSO for an organization",
  "Organization admins and contacts",
  "Organization billing summary",
  "Organization data residency",
  "List workspaces for an organization",
];

export const TENANCY_WORKSPACES_MOCK_DATA: MockQA[] = [
  {
    question: "List all workspaces and their resource usage",
    answer: `## Workspaces & Usage

| Workspace | Organization | Monitors | Status Pages | Alert Rules | Avg Uptime |
|---|---|---|---|---|---|
| Production | TelemetriData Inc. | 42 | 3 | 28 | 99.96% |
| Development | TelemetriData Inc. | 12 | 1 | 6 | 99.70% |
| QA | TelemetriData Inc. | 6 | 0 | 3 | 99.40% |
| Production | CloudNative Ltd. | 31 | 2 | 15 | 99.90% |

Production workspaces carry the strictest alert rules and the public status
pages; QA/Dev run lighter monitoring at wider intervals.`,
  },
  {
    question: "How do I configure workspace quotas?",
    answer: `## Workspace Quotas

\`\`\`bash
curl -X PATCH https://app.telemetryflow.id/api/v2/tenancy/workspaces/ws-prod/quota \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "maxMonitors": 60, "maxStatusPages": 5, "maxAlertRules": 40, "minCheckIntervalSec": 30 }'
\`\`\`

\`minCheckIntervalSec\` is the floor on how frequently a monitor in this workspace
may probe — it caps checks/min indirectly. Workspace quotas must fit inside the
parent organization's quota.`,
  },
  {
    question: "Show workspaces that are approaching quota limits",
    answer: `## Workspace Quota Pressure

| Workspace | Metric | Used / Max | % |
|---|---|---|---|
| Production (TelemetriData) | Monitors | 42 / 50 | ⚠️ 84% |
| Production (TelemetriData) | Alert Rules | 28 / 30 | ⚠️ 93% |
| Production (CloudNative) | Monitors | 31 / 40 | 78% |

⚠️ TelemetriData's Production workspace is nearly out of alert-rule slots.
Consolidate overlapping rules (several duplicate "latency high" rules exist) or
raise the workspace quota.`,
  },
  {
    question: "How is workspace data isolation enforced?",
    answer: `## Workspace Isolation

Every monitor, check result, status page and alert rule carries a
\`workspace_id\`. All reads filter on it, so a Developer scoped to \`ws-dev\` cannot
see or edit \`ws-prod\` monitors.

| Layer | Isolation key |
|---|---|
| Monitor list / results | \`workspace_id\` |
| Status pages | \`workspace_id\` + slug |
| Alert rules & instances | \`workspace_id\` |
| API keys | issued per workspace |

Cross-workspace visibility exists only for org-level Admins and Super Admins.`,
  },
  {
    question: "What are the resource limits per workspace and how do I set them?",
    answer: `## Workspace Limits

| Limit | Default (Team) | Range |
|---|---|---|
| Max monitors | 40 | 1 – org cap |
| Max status pages | 5 | 0 – org cap |
| Max alert rules | 30 | 0 – org cap |
| Min check interval | 30s | 10s – 1h |
| Members | 15 | 1 – org cap |

Set them with \`PATCH /api/v2/tenancy/workspaces/{id}/quota\`. Lower the minimum
check interval only for critical workspaces — it directly raises check volume.`,
  },
  {
    question: "How do I manage API credentials for a workspace?",
    answer: `## Workspace API Keys

\`\`\`bash
# Create a scoped key (manage monitors + status pages in this workspace)
curl -X POST https://app.telemetryflow.id/api/v2/iam/api-keys \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "workspaceId": "ws-prod", "name": "ci-monitors", "scopes": ["monitors:write","status-pages:read"] }'
\`\`\`

| Key | Scope | Last Used | Status |
|---|---|---|---|
| ci-monitors | monitors:write (ws-prod) | 5 min ago | ✅ Active |
| statuspage-embed | status-pages:read (ws-prod) | 2 min ago | ✅ Active |

Keys are keyed-HMAC hashed, workspace-scoped, and rotatable. There is no
ingestion/OTLP key — keys drive the REST API for managing monitors, status pages
and alert rules.`,
  },
  {
    question: "How do I add and manage members in a workspace?",
    answer: `## Workspace Members

\`\`\`bash
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/workspaces/ws-prod/members \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "email": "developer.telemetryflow@telemetryflow.id", "role": "developer" }'
\`\`\`

| Member | Role | Can |
|---|---|---|
| administrator.telemetryflow | Administrator | full CRUD on monitors, pages, rules |
| developer.telemetryflow | Developer | create/edit monitors (no delete) |
| viewer.telemetryflow | Viewer | read-only dashboards + status pages |

Roles are the 5-tier RBAC set, scoped to this workspace.`,
  },
  {
    question: "What workspace audit logs are available?",
    answer: `## Workspace Audit Logs

| Time | Actor | Action | Target |
|---|---|---|---|
| 09:45 | priya.sharma | CREATE_MONITOR | telemetryflow.id |
| 09:31 | developer.tf | UPDATE_ALERT_RULE | "SSL expiring" |
| 08:58 | administrator.tf | CREATE_API_KEY | ci-monitors |
| 08:12 | priya.sharma | PUBLISH_STATUS_PAGE | telemetryflow |

\`\`\`bash
curl "https://app.telemetryflow.id/api/v2/audit?workspaceId=ws-prod&limit=50" \\
  -H "Authorization: Bearer $TOKEN"
\`\`\`

Every change to monitors, status pages, alert rules, members and API keys is
recorded with actor, action and target, retained 12 months.`,
  },
  {
    question: "How do workspace billing and costs work?",
    answer: `## Workspace Costs

Billing rolls up at the organization, but you can attribute cost per workspace by
its share of monitors and check volume:

| Workspace | Monitors | Checks/mo | Attributed Cost |
|---|---|---|---|
| Production | 42 | 3.6M | $104 |
| Development | 12 | 0.9M | $30 |
| QA | 6 | 0.7M | $15 |

Cost scales with **monitors** and **check frequency**. QA/Dev stay cheap by
probing at wider intervals; Production carries the paid tier.`,
  },
  {
    question: "How do I configure default settings for a new workspace?",
    answer: `## Workspace Defaults

\`\`\`bash
curl -X PATCH https://app.telemetryflow.id/api/v2/tenancy/workspaces/ws-new/defaults \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{
    "defaultCheckIntervalSec": 60,
    "defaultCheckRegionId": "us-east-1",
    "defaultAlertChannel": "email",
    "sslExpiryWarningDays": 30
  }'
\`\`\`

New monitors created in the workspace inherit these: check interval, origin
region, default alert channel and the SSL-expiry warning window. Override per
monitor as needed.`,
  },
];

export const TENANCY_WORKSPACES_CONVERSATION_TITLES: string[] = [
  "Workspaces and resource usage",
  "Configure workspace quotas",
  "Workspaces near quota limits",
  "Workspace data isolation",
  "Workspace resource limits",
  "Manage workspace API keys",
  "Manage workspace members",
  "Workspace audit logs",
  "Workspace billing and costs",
  "Default settings for new workspaces",
];

export const TENANCY_TENANTS_MOCK_DATA: MockQA[] = [
  {
    question: "Show all tenants and their monitoring status",
    answer: `## Tenants & Monitoring Status

| Tenant | Monitors | Up / Down | Checks/min | Avg Uptime | Status |
|---|---|---|---|---|---|
| prod-main | 48 | 47 / 1 | 96 | 99.95% | 🟡 1 down |
| prod-staging | 12 | 12 / 0 | 12 | 99.80% | 🟢 |
| cn-prod | 31 | 31 / 0 | 62 | 99.90% | 🟢 |
| et-prod-eu | 27 | 27 / 0 | 54 | 99.97% | 🟢 |
| ap-prod | 19 | 18 / 1 | 38 | 99.88% | 🟡 1 down |

🟡 prod-main and ap-prod each have one monitor currently failing checks — open
their monitor list to see which endpoint and the latest failure reason.`,
  },
  {
    question: "How do I provision a new tenant?",
    answer: `## Provision a Tenant

\`\`\`bash
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/tenants \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "workspaceId": "ws-prod", "name": "prod-eu-2", "checkRegionId": "eu-west-1" }'
\`\`\`

| Step | Result |
|---|---|
| 1 | Tenant created under the workspace |
| 2 | Default monitor quota + check interval applied |
| 3 | Check region pinned (where probes run from) |
| 4 | Ready to add monitors + a status page |

A tenant is the smallest ownership unit for monitors and status pages.`,
  },
  {
    question: "Which tenants run the most checks?",
    answer: `## Top Tenants by Check Volume

| Rank | Tenant | Monitors | Checks/min | Checks/mo |
|---|---|---|---|---|
| 1 | prod-main | 48 | 96 | 4.1M |
| 2 | cn-prod | 31 | 62 | 2.7M |
| 3 | et-prod-eu | 27 | 54 | 2.3M |
| 4 | ap-prod | 19 | 38 | 1.6M |

prod-main drives the most check volume (many 30s-interval HTTPS monitors). If it
nears its checks/min quota, widen intervals on low-criticality monitors before
raising the quota.`,
  },
  {
    question: "Walk me through the full tenant onboarding flow",
    answer: `## Tenant Onboarding

| # | Step | Who | Time |
|---|---|---|---|
| 1 | Create tenant under a workspace | Admin | 1 min |
| 2 | Set monitor quota + default check interval | Admin | 2 min |
| 3 | Add first monitors (HTTP/TCP/ping/SSL) | Developer | 10 min |
| 4 | Create alert rules (down, SSL expiring, latency) | Developer | 5 min |
| 5 | Wire notification channels (email/Slack) | Developer | 3 min |
| 6 | Publish a public status page | Admin | 5 min |
| 7 | Invite viewers / stakeholders | Admin | 2 min |

No agents or collectors to install — monitors actively probe your endpoints from
the assigned check region immediately.`,
  },
  {
    question: "Generate a usage report for a specific tenant",
    answer: `## Usage Report — prod-main (last 30 days)

| Metric | Value |
|---|---|
| Monitors | 48 (38 HTTPS, 6 TCP, 4 ping) |
| Checks run | 4.1M |
| Avg uptime | 99.95% |
| Incidents | 3 (2 resolved, 1 SSL-warning) |
| Slowest monitor | demo.telemetryflow.id (184 ms avg) |
| SSL monitors | 38 (nearest expiry: github.com, 86d) |
| Status-page views | 9,800 |

\`\`\`bash
curl "https://app.telemetryflow.id/api/v2/tenancy/tenants/prod-main/usage?period=30d" \\
  -H "Authorization: Bearer $TOKEN"
\`\`\``,
  },
  {
    question: "What plan and subscription is assigned to each tenant?",
    answer: `## Tenant Plans

| Tenant | Plan | Monitors (max) | Status Pages (max) | Min Interval |
|---|---|---|---|---|
| prod-main | Business | 100 | 10 | 30s |
| prod-staging | Team | 50 | 5 | 60s |
| cn-prod | Team | 50 | 5 | 60s |
| et-prod-eu | Team | 50 | 5 | 60s |
| ap-prod | Starter | 25 | 2 | 120s |

The plan sets the monitor/status-page ceiling and the floor on check interval.
Upgrade a tenant to probe more frequently or add monitors.`,
  },
  {
    question: "How is SSO mapped to specific tenants?",
    answer: `## SSO → Tenant Mapping

SSO is configured at the **organization** level; group claims map users into
tenants/workspaces with a role:

\`\`\`json
{
  "claimMappings": [
    { "group": "uptime-prod-admins", "workspace": "ws-prod", "role": "administrator" },
    { "group": "uptime-viewers",     "workspace": "ws-prod", "role": "viewer" }
  ]
}
\`\`\`

A user in \`uptime-prod-admins\` is auto-placed in the Production workspace as an
Administrator on first SSO login — no manual invite needed.`,
  },
  {
    question: "How do I deactivate or archive a tenant?",
    answer: `## Deactivate / Archive a Tenant

\`\`\`bash
# Pause all checks, keep history (reversible)
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/tenants/ap-prod/deactivate \\
  -H "Authorization: Bearer $TOKEN"

# Archive (stop checks, unpublish status pages, retain data per retention policy)
curl -X POST https://app.telemetryflow.id/api/v2/tenancy/tenants/ap-prod/archive \\
  -H "Authorization: Bearer $TOKEN"
\`\`\`

| Action | Checks | Status Pages | Data |
|---|---|---|---|
| Deactivate | paused | kept (can unpublish) | retained |
| Archive | stopped | unpublished | retained until retention expiry |

Deactivation is reversible; archive is the clean shutdown path.`,
  },
  {
    question: "What is the tenant compliance and data governance status?",
    answer: `## Compliance & Governance

| Tenant | Residency | SSO | Audit | SSL Coverage |
|---|---|---|---|---|
| prod-main | US East | ✅ OIDC | ✅ 12 mo | 38/48 monitors |
| et-prod-eu | EU West (GDPR) | ✅ SAML | ✅ 12 mo | 24/27 monitors |
| ap-prod | APAC | ⚠️ none | ✅ 12 mo | 9/19 monitors |

⚠️ **ap-prod** has elevated check failures (0.5%) — likely cause: a misconfigured
HTTP monitor returning intermittent 5xx. Review the monitor's latest failure
reasons; it has no SSO configured and partial SSL coverage.`,
  },
  {
    question: "How do I configure tenant API access and keys?",
    answer: `## Tenant API Access

\`\`\`bash
# Issue a tenant-scoped key for managing monitors + status pages
curl -X POST https://app.telemetryflow.id/api/v2/iam/api-keys \\
  -H "Authorization: Bearer $TOKEN" \\
  -d '{ "tenantId": "prod-main", "name": "automation", "scopes": ["monitors:write","status-pages:write"] }'
\`\`\`

| Key | Scope | Expiry |
|---|---|---|
| automation | monitors:write, status-pages:write (prod-main) | 90 days |
| statuspage-embed | status-pages:read | never (rotatable) |

Keys are keyed-HMAC hashed and tenant-scoped. Use them to create/update monitors,
publish status-page incidents and manage alert rules via the REST API. There is
no telemetry-ingestion endpoint in this product.`,
  },
];

export const TENANCY_TENANTS_CONVERSATION_TITLES: string[] = [
  "Tenant inventory and monitoring status",
  "Provision new tenant",
  "Top tenants by check volume",
  "Tenant onboarding walkthrough",
  "Tenant usage report",
  "Tenant plan and subscription details",
  "SSO mapping for tenants",
  "Deactivating and archiving tenants",
  "Tenant compliance and data governance",
  "Tenant API access and keys",
];
