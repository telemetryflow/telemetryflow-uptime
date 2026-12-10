import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { v4 as uuidv4 } from "uuid";
import { resolveSeedOrgId, resolveSeedUserId } from "@/database/shared/seed-tenancy";

const INSTANCE_NAMES = [
  "SQL Server Production",
  "SQL Server Dev",
  "Azure SQL Database",
];

interface AlertRuleData {
  name: string;
  description: string;
  metric: string;
  operator: string;
  threshold: number;
  duration: string;
  severity: string;
  evaluationInterval: string;
  instanceNames: string[];
  annotations: Record<string, string>;
}

const ALERT_RULES: AlertRuleData[] = [
  {
    name: "MSSQL Page Life Expectancy Low",
    description: "PLE dropped below 300 seconds indicating severe buffer pool pressure.",
    metric: "db.mssql.page_life_expectancy",
    operator: "lt",
    threshold: 300,
    duration: "5m",
    severity: "critical",
    evaluationInterval: "1m",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server PLE below 300 seconds",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-ple",
    },
  },
  {
    name: "MSSQL Buffer Cache Hit Ratio Low",
    description: "Buffer cache hit ratio below 95%, indicating excessive physical reads.",
    metric: "db.mssql.buffer_cache_hit_ratio",
    operator: "lt",
    threshold: 95,
    duration: "5m",
    severity: "warning",
    evaluationInterval: "1m",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server buffer cache hit ratio below 95%",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-buffer-cache",
    },
  },
  {
    name: "MSSQL Deadlocks Detected",
    description: "Deadlock count greater than 0 per minute.",
    metric: "db.mssql.deadlocks_per_sec",
    operator: "gt",
    threshold: 0,
    duration: "1m",
    severity: "warning",
    evaluationInterval: "30s",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server deadlocks detected",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-deadlocks",
    },
  },
  {
    name: "MSSQL Memory Grants Pending",
    description: "Memory grants pending for sustained 60 seconds, indicating memory pressure.",
    metric: "db.mssql.memory_grants_pending",
    operator: "gt",
    threshold: 0,
    duration: "1m",
    severity: "warning",
    evaluationInterval: "30s",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server memory grants pending",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-memory-grants",
    },
  },
  {
    name: "MSSQL SQL Compilations High",
    description: "SQL compilations/sec sustained above 100, indicating plan cache churn.",
    metric: "db.mssql.sql_compilations_per_sec",
    operator: "gt",
    threshold: 100,
    duration: "5m",
    severity: "info",
    evaluationInterval: "1m",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server compilations/sec above 100",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-compilations",
    },
  },
  {
    name: "MSSQL AG Sync Health Critical",
    description: "AG synchronization health is not HEALTHY.",
    metric: "db.mssql.ag.sync_health",
    operator: "lt",
    threshold: 2,
    duration: "1m",
    severity: "critical",
    evaluationInterval: "30s",
    instanceNames: ["SQL Server Production"],
    annotations: {
      summary: "SQL Server AG sync health degraded",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-ag-health",
    },
  },
  {
    name: "MSSQL TempDB Space High",
    description: "TempDB utilization exceeded 80%.",
    metric: "db.mssql.tempdb.utilization_percent",
    operator: "gt",
    threshold: 80,
    duration: "3m",
    severity: "warning",
    evaluationInterval: "1m",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server TempDB utilization above 80%",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-tempdb",
    },
  },
  {
    name: "MSSQL User Connections High",
    description: "User connections approaching 80% of maximum.",
    metric: "db.mssql.user_connections_percent",
    operator: "gt",
    threshold: 80,
    duration: "5m",
    severity: "warning",
    evaluationInterval: "1m",
    instanceNames: INSTANCE_NAMES,
    annotations: {
      summary: "SQL Server user connections above 80%",
      runbook: "https://docs.telemetryflow.id/runbooks/mssql-connections",
    },
  },
];

export class MssqlAlertRuleSeed extends BaseSeed {
  name = "mssql-alert-rules";
  moduleName = "monitoring-db-mssql";
  order = 2;
  dependencies = ["mssql-instances"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding MSSQL monitoring alert rules...");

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

    let inserted = 0;
    let skipped = 0;

    // Resolve org_id and superadmin user from DB (reliable, no hardcoded IDs)
    const orgId = await resolveSeedOrgId(dataSource);
    const createdBy = await resolveSeedUserId(dataSource);

    for (const rule of ALERT_RULES) {
      for (const instanceName of rule.instanceNames) {
        const ruleName = `${rule.name} [${instanceName}]`;

        const exists = await this.recordExists(dataSource, "alert_rules", {
          organization_id: orgId,
          name: ruleName,
        });

        if (exists) {
          this.logSkip(`Rule already exists: ${ruleName}`);
          skipped++;
          continue;
        }

        const conditions = JSON.stringify([
          {
            metric: rule.metric,
            aggregation: "avg",
            operator: rule.operator,
            threshold: rule.threshold,
            duration: rule.duration,
            labels: { instance: instanceName, source: "db-mssql" },
          },
        ]);

        await dataSource.query(
          `INSERT INTO "alert_rules" (
            "id", "name", "description", "query_string", "for_duration", "severity",
            "labels", "annotations", "enabled", "evaluation_interval", "query_language",
            "source_type", "query_target", "conditions", "organization_id",
            "workspace_id", "created_by"
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          [
            uuidv4(),
            ruleName,
            rule.description,
            `${rule.metric} ${rule.operator === "gte" ? ">=" : rule.operator === "gt" ? ">" : "<"} ${rule.threshold}`,
            rule.duration,
            rule.severity,
            JSON.stringify({
              team: "database",
              component: "mssql",
              instance: instanceName,
              module: "db-monitoring",
              db_system: "mssql",
            }),
            JSON.stringify(rule.annotations),
            true,
            rule.evaluationInterval,
            "condition",
            "tfo-collector",
            "metrics",
            conditions,
            orgId,
            null,
            createdBy,
          ],
        );

        this.logSuccess(`Created rule: ${ruleName}`);
        inserted++;
      }
    }

    this.log(`Alert rules seeded: ${inserted} created, ${skipped} skipped`);
  }
}
