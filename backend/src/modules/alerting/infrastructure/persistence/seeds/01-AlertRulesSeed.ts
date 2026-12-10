import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import {
  SEED_ORGANIZATIONS,
  BRAND_IDENTITY,
} from "../../../../../database/shared/SeedTenancy";
import { v4 as uuidv4 } from "uuid";

export class AlertRulesSeed extends BaseSeed {
  name = "AlertRulesSeed";
  moduleName = "alerting";
  order = 1;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding alert rules...");

    // Every organization gets the default alert rule set (SeedTenancy driven)
    const orgs: Array<{ code: string; organizationId: string }> = [];
    for (const orgDef of SEED_ORGANIZATIONS) {
      const org = await this.findRecord<{ organization_id: string }>(
        dataSource, "organizations", { code: orgDef.code },
      );
      if (org) orgs.push({ code: orgDef.code, organizationId: org.organization_id });
      else this.logError(`Organization (${orgDef.code}) not found — skipping its alert rules.`);
    }
    if (orgs.length === 0) {
      this.logError("No organizations found. Run OrganizationsSeed first.");
      return;
    }

    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'alert_rules'
      )
    `);

    if (!tableCheck[0].exists) {
      this.logError("alert_rules table does not exist. Run migrations first.");
      return;
    }

    const superAdmin = await this.findRecord<{ id: string }>(
      dataSource,
      "users",
      { email: BRAND_IDENTITY.superAdminEmail },
    );

    if (!superAdmin) {
      this.logError("Super admin user not found. Run DefaultUsersSeed first.");
      return;
    }

    const alertRules = [
      {
        name: "High CPU Usage",
        description: "Alert when CPU usage exceeds 80% for 5 minutes",
        query_string:
          'avg by (instance) (rate(node_cpu_seconds_total{mode!="idle"}[5m])) > 0.8',
        for_duration: "5m",
        severity: "critical",
        labels: JSON.stringify({ team: "infrastructure", component: "cpu" }),
        annotations: JSON.stringify({
          summary: "High CPU usage detected on {{ $labels.instance }}",
          description: 'CPU usage is {{ $value | printf "%.2f" }}%',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
      },
      {
        name: "High Memory Usage",
        description: "Alert when memory usage exceeds 85%",
        query_string:
          "(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) > 0.85",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "infrastructure", component: "memory" }),
        annotations: JSON.stringify({
          summary: "High memory usage on {{ $labels.instance }}",
          description: 'Memory usage is {{ $value | printf "%.2f" }}%',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
      },
      {
        name: "Service Down",
        description: "Alert when a service is not responding",
        query_string: "up == 0",
        for_duration: "1m",
        severity: "critical",
        labels: JSON.stringify({ team: "platform", type: "availability" }),
        annotations: JSON.stringify({
          summary: "Service {{ $labels.job }} is down",
          description: "Target {{ $labels.instance }} is unreachable",
        }),
        enabled: true,
        evaluation_interval: "30s",
        query_language: "promql",
        source_type: "tfo-agent",
      },
      {
        name: "High Error Rate",
        description: "Alert when HTTP error rate exceeds 5%",
        query_string:
          'sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.05',
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "application", type: "error-rate" }),
        annotations: JSON.stringify({
          summary: "High error rate detected",
          description: 'Error rate is {{ $value | printf "%.2f" }}%',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      // ─── SSL Certificate Expiry Rules ─────────────────────────────────────
      // Source: ClickHouse uptime_checks_1d.min_ssl_days_remaining
      // Evaluated by uptime scheduler — only fires for HTTPS/SSL_CERTIFICATE monitors
      {
        name: "SSL Certificate Expiring in 30 Days",
        description:
          "Alert when an HTTPS monitor's SSL certificate will expire within 30 days. " +
          "Triggers from ClickHouse uptime_checks_1d.min_ssl_days_remaining < 30.",
        query_string: "min(ssl_days_remaining) < 30",
        for_duration: "1h",
        severity: "warning",
        labels: JSON.stringify({
          team: "platform",
          type: "ssl-expiry",
          component: "certificate",
        }),
        annotations: JSON.stringify({
          summary: "SSL certificate for {{ $labels.monitor }} expires in {{ $value }} days",
          description:
            "The SSL certificate will expire in {{ $value }} days. " +
            "Renew before the 7-day critical threshold is reached.",
          runbook: "https://docs.telemetryflow.id/runbooks/ssl-renewal",
        }),
        enabled: true,
        evaluation_interval: "1h",
        query_language: "condition",
        source_type: "tfo-collector",
        query_target: "uptime",
        conditions: JSON.stringify([
          {
            metric: "ssl_days_remaining",
            aggregation: "min",
            operator: "lt",
            threshold: 30,
            duration: "1h",
            labels: { type: "uptime" },
          },
        ]),
      },
      {
        name: "SSL Certificate Expiring in 7 Days",
        description:
          "Critical alert when an HTTPS monitor's SSL certificate will expire within 7 days. " +
          "Triggers from ClickHouse uptime_checks_1d.min_ssl_days_remaining < 7.",
        query_string: "min(ssl_days_remaining) < 7",
        for_duration: "30m",
        severity: "critical",
        labels: JSON.stringify({
          team: "platform",
          type: "ssl-expiry",
          component: "certificate",
          urgency: "high",
        }),
        annotations: JSON.stringify({
          summary: "CRITICAL: SSL certificate for {{ $labels.monitor }} expires in {{ $value }} days",
          description:
            "The SSL certificate will expire in {{ $value }} days. " +
            "Immediate renewal required to prevent service disruption.",
          runbook: "https://docs.telemetryflow.id/runbooks/ssl-renewal",
        }),
        enabled: true,
        evaluation_interval: "30m",
        query_language: "condition",
        source_type: "tfo-collector",
        query_target: "uptime",
        conditions: JSON.stringify([
          {
            metric: "ssl_days_remaining",
            aggregation: "min",
            operator: "lt",
            threshold: 7,
            duration: "30m",
            labels: { type: "uptime" },
          },
        ]),
      },
      {
        name: "SSL Certificate Expired",
        description:
          "Critical alert when an HTTPS monitor's SSL certificate has expired. " +
          "Triggers from ClickHouse uptime_checks_1d.min_ssl_days_remaining <= 0.",
        query_string: "min(ssl_days_remaining) <= 0",
        for_duration: "5m",
        severity: "critical",
        labels: JSON.stringify({
          team: "platform",
          type: "ssl-expired",
          component: "certificate",
          urgency: "critical",
        }),
        annotations: JSON.stringify({
          summary: "SSL certificate for {{ $labels.monitor }} has EXPIRED",
          description:
            "The SSL certificate has expired. HTTPS traffic will fail with certificate errors. " +
            "Renew the certificate immediately.",
          runbook: "https://docs.telemetryflow.id/runbooks/ssl-renewal",
        }),
        enabled: true,
        evaluation_interval: "5m",
        query_language: "condition",
        source_type: "tfo-collector",
        query_target: "uptime",
        conditions: JSON.stringify([
          {
            metric: "ssl_days_remaining",
            aggregation: "min",
            operator: "lte",
            threshold: 0,
            duration: "5m",
            labels: { type: "uptime" },
          },
        ]),
      },
      // ─── PostgreSQL (active, derived from rules-library postgresql templates) ─
      {
        name: "PostgreSQL Down",
        description: "PostgreSQL instance is unreachable",
        query_string: "pg_up == 0",
        for_duration: "1m",
        severity: "critical",
        labels: JSON.stringify({ team: "database", component: "postgresql", type: "availability" }),
        annotations: JSON.stringify({
          summary: "PostgreSQL instance {{ $labels.instance }} is down",
          description: "PostgreSQL exporter cannot reach the instance",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "PostgreSQL Too Many Connections",
        description: "PostgreSQL is using more than 80% of available connections",
        query_string:
          "sum by (instance) (pg_stat_activity_count) / on(instance) pg_settings_max_connections * 100 > 80",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "database", component: "postgresql", type: "connections" }),
        annotations: JSON.stringify({
          summary: "PostgreSQL connection usage high on {{ $labels.instance }}",
          description: 'Connection usage is {{ $value | printf "%.1f" }}%',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "PostgreSQL Replication Lag",
        description: "PostgreSQL replication lag exceeds 30 seconds",
        query_string: "pg_replication_lag_seconds > 30",
        for_duration: "5m",
        severity: "critical",
        labels: JSON.stringify({ team: "database", component: "postgresql", type: "replication" }),
        annotations: JSON.stringify({
          summary: "PostgreSQL replication lag high on {{ $labels.instance }}",
          description: "Replication lag is {{ $value }}s",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      // ─── ClickHouse (active, derived from rules-library clickhouse templates) ─
      {
        name: "ClickHouse Down",
        description: "ClickHouse instance is unreachable or not responding",
        query_string: "clickhouse_up == 0",
        for_duration: "1m",
        severity: "critical",
        labels: JSON.stringify({ team: "database", component: "clickhouse", type: "availability" }),
        annotations: JSON.stringify({
          summary: "ClickHouse instance {{ $labels.instance }} is down",
          description: "ClickHouse is not responding to health checks",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "ClickHouse High Memory Usage",
        description: "ClickHouse memory usage exceeds 90% of the configured limit",
        query_string:
          "ClickHouseMetrics_MemoryTracking / ClickHouseAsyncMetrics_CGroupMemoryTotal * 100 > 90",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "database", component: "clickhouse", type: "memory" }),
        annotations: JSON.stringify({
          summary: "ClickHouse memory usage high on {{ $labels.instance }}",
          description: 'Memory usage is {{ $value | printf "%.1f" }}%',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "ClickHouse Replication Lag",
        description: "ClickHouse replica queue is falling behind",
        query_string: "ClickHouseAsyncMetrics_ReplicasMaxAbsoluteDelay > 60",
        for_duration: "5m",
        severity: "critical",
        labels: JSON.stringify({ team: "database", component: "clickhouse", type: "replication" }),
        annotations: JSON.stringify({
          summary: "ClickHouse replication lag high on {{ $labels.instance }}",
          description: "Max absolute replica delay is {{ $value }}s",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      // ─── Valkey (active, derived from rules-library valkey templates) ─────────
      {
        name: "Valkey Down",
        description: "Valkey instance is unreachable",
        query_string: "valkey_up == 0",
        for_duration: "1m",
        severity: "critical",
        labels: JSON.stringify({ team: "platform", component: "valkey", type: "availability" }),
        annotations: JSON.stringify({
          summary: "Valkey instance {{ $labels.instance }} is down",
          description: "Valkey is not responding to PING",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "Valkey High Memory Usage",
        description: "Valkey memory usage exceeds 90% of maxmemory",
        query_string:
          "valkey_memory_used_bytes / valkey_memory_max_bytes * 100 > 90",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "valkey", type: "memory" }),
        annotations: JSON.stringify({
          summary: "Valkey memory usage high on {{ $labels.instance }}",
          description: 'Memory usage is {{ $value | printf "%.1f" }}% of maxmemory',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "Valkey High Key Eviction Rate",
        description: "Valkey is evicting keys due to memory pressure",
        query_string: "rate(valkey_evicted_keys_total[5m]) > 100",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "valkey", type: "evictions" }),
        annotations: JSON.stringify({
          summary: "Valkey evicting keys on {{ $labels.instance }}",
          description: "Key eviction rate is {{ $value }}/s",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      // ─── NATS Core (active, derived from rules-library nats templates) ────────
      {
        name: "NATS Server Down",
        description: "NATS Core server is unreachable",
        query_string: "nats_up == 0",
        for_duration: "1m",
        severity: "critical",
        labels: JSON.stringify({ team: "platform", component: "nats", type: "availability" }),
        annotations: JSON.stringify({
          summary: "NATS server {{ $labels.instance }} is down",
          description: "NATS monitoring endpoint is unreachable",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "NATS High Connection Count",
        description: "NATS Core has an unusually high number of client connections",
        query_string: "gnatsd_varz_connections > 10000",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "nats", type: "connections" }),
        annotations: JSON.stringify({
          summary: "NATS high connection count on {{ $labels.instance }}",
          description: "Active connections: {{ $value }}",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "NATS Slow Consumers",
        description: "NATS Core is detecting slow consumers",
        query_string: "rate(gnatsd_varz_slow_consumers[5m]) > 0",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "nats", type: "consumers" }),
        annotations: JSON.stringify({
          summary: "NATS slow consumers detected on {{ $labels.instance }}",
          description: "Slow consumer rate is {{ $value }}/s",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      // ─── NATS JetStream (active, derived from rules-library nats-jetstream) ───
      {
        name: "NATS JetStream Consumer Pending High",
        description: "A JetStream consumer has a large backlog of pending messages",
        query_string: "nats_consumer_num_pending > 10000",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "nats-jetstream", type: "consumers" }),
        annotations: JSON.stringify({
          summary: "JetStream consumer backlog high on {{ $labels.stream }}/{{ $labels.consumer }}",
          description: "Pending messages: {{ $value }}",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "NATS JetStream Stream Storage High",
        description: "A JetStream stream is approaching its storage limit",
        query_string:
          "nats_stream_total_bytes / nats_stream_max_bytes * 100 > 85",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "nats-jetstream", type: "storage" }),
        annotations: JSON.stringify({
          summary: "JetStream stream storage high on {{ $labels.stream }}",
          description: 'Stream storage is {{ $value | printf "%.1f" }}% of the limit',
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      {
        name: "NATS JetStream High Redelivery Rate",
        description: "A JetStream consumer is redelivering messages at a high rate",
        query_string: "rate(nats_consumer_redelivered_total[5m]) > 10",
        for_duration: "5m",
        severity: "warning",
        labels: JSON.stringify({ team: "platform", component: "nats-jetstream", type: "delivery" }),
        annotations: JSON.stringify({
          summary: "JetStream high redelivery on {{ $labels.stream }}/{{ $labels.consumer }}",
          description: "Redelivery rate is {{ $value }}/s",
        }),
        enabled: true,
        evaluation_interval: "1m",
        query_language: "promql",
        source_type: "tfo-agent",
        query_target: "metrics",
      },
      // NOTE: Log-specific alert rules (TFQL) are NOT seeded.
      // Users should create their own log alert rules through the UI
      // with real pattern queries and thresholds matching their environment.
    ];

    let inserted = 0;
    let skipped = 0;
    for (const orgEntry of orgs) {
    const organizationId = orgEntry.organizationId;
    for (const rule of alertRules) {
      const existing = await this.findRecord<{ id: string }>(
        dataSource,
        "alert_rules",
        { organization_id: organizationId, name: rule.name },
      );

      // Skip-if-exists: NEVER delete/re-create rules. If the user deleted a
      // rule from the UI, a later seed run must NOT resurrect it. Only insert
      // when no rule with this name exists for the org.
      if (existing) {
        skipped++;
        continue;
      }

      await dataSource.query(
        `INSERT INTO "alert_rules" (
          "id", "name", "description", "query_string", "for_duration", "severity",
          "labels", "annotations", "enabled", "evaluation_interval", "query_language",
          "source_type", "query_target", "conditions", "organization_id", "created_by"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [
          uuidv4(),
          rule.name,
          rule.description,
          rule.query_string,
          rule.for_duration,
          rule.severity,
          rule.labels,
          rule.annotations,
          rule.enabled,
          rule.evaluation_interval,
          rule.query_language,
          rule.source_type,
          (rule as any).query_target || null,
          (rule as any).conditions ?? "[]",
          organizationId,
          superAdmin.id,
        ],
      );

      this.logSuccess(`Created alert rule: ${rule.name}`);
      inserted++;
    }

    } // end org loop

        this.log(`Alert rules seeded: ${inserted} created, ${skipped} already present (skipped — user deletions respected)`);
  }
}
