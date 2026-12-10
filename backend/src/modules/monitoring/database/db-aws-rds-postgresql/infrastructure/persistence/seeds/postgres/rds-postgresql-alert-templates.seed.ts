/**
 * RDS PostgreSQL Alert Templates Seed
 *
 * Seeds 10 pre-configured alert templates for AWS RDS PostgreSQL monitoring.
 * Each template uses CloudWatch / pg_stat_statements metric expressions
 * with condition-based evaluation.
 *
 * Templates cover:
 *   1. CPU > 90% for 5m (critical)
 *   2. Free Storage < 10% (critical)
 *   3. Connections > 90% of max_connections (warning)
 *   4. Replica Lag > 30s for 5m (warning)
 *   5. Deadlocks detected from pg_stat_database (warning)
 *   6. MaximumUsedTransactionIDs > 1,000,000,000 (critical -- wraparound risk)
 *   7. WAL Disk Usage growing > 1GB/hour (warning)
 *   8. Disk Queue Depth > 10 for 5m (warning)
 *   9. Commit Latency > 100ms for 5m (warning)
 *  10. Login Failures > 10 in 5m (warning)
 */

import { DataSource } from 'typeorm';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { v4 as uuidv4 } from 'uuid';
import { resolveSeedOrgId, resolveSeedUserId } from '@/database/shared/seed-tenancy';

// Instance IDs from rds-postgresql-seed.ts
export const INSTANCE_IDS = {
  primary: 'd0000000-0000-0000-0000-000000000001',
  readReplica: 'd0000000-0000-0000-0000-000000000002',
  small: 'd0000000-0000-0000-0000-000000000003',
};

interface AlertTemplateData {
  name: string;
  description: string;
  metric: string;
  operator: string;
  threshold: number;
  duration: string;
  severity: string;
  evaluationInterval: string;
  instanceIds: string[];
  annotations: Record<string, string>;
}

const ALERT_TEMPLATES: AlertTemplateData[] = [
  {
    name: 'RDS PG CPU > 90%',
    description:
      'RDS PostgreSQL CPU utilization exceeds 90% for 5 minutes. ' +
      'Sustained high CPU may cause query queueing and degraded performance. ' +
      'Check pg_stat_activity for long-running queries or consider scaling up.',
    metric: 'CPUUtilization',
    operator: 'gt',
    threshold: 90,
    duration: '5m',
    severity: 'critical',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica, INSTANCE_IDS.small],
    annotations: {
      summary: 'RDS PostgreSQL CPU utilization exceeds 90%',
      description:
        'CPU utilization on {{ $labels.instance_identifier }} is at {{ $value | printf "%.1f" }}%. ' +
        'Check pg_stat_activity for resource-intensive queries or consider vertical scaling.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-cpu-high',
    },
  },
  {
    name: 'RDS PG Free Storage < 10%',
    description:
      'Free storage space is below 10% of allocated storage. ' +
      'The instance may run out of disk space, causing the database to become read-only ' +
      'or crash. Enable storage autoscaling or increase allocated storage.',
    metric: 'FreeStorageSpace',
    operator: 'lt',
    threshold: 10,
    duration: '5m',
    severity: 'critical',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica, INSTANCE_IDS.small],
    annotations: {
      summary: 'RDS PostgreSQL free storage below 10%',
      description:
        'Free storage on {{ $labels.instance_identifier }} is at {{ $value | printf "%.1f" }}%. ' +
        'Immediate action required: enable autoscaling or increase allocated storage.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-storage-low',
    },
  },
  {
    name: 'RDS PG Connections > 90% max_connections',
    description:
      'Database connection count exceeds 90% of max_connections. ' +
      'New connections may be refused, causing application errors. ' +
      'Consider using PgBouncer for connection pooling or increasing max_connections.',
    metric: 'DatabaseConnections',
    operator: 'gt',
    threshold: 0.9,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica],
    annotations: {
      summary: 'RDS PostgreSQL connection utilization exceeds 90%',
      description:
        'Connection count on {{ $labels.instance_identifier }} is at {{ $value | printf "%.1f" }}% of max_connections. ' +
        'Consider implementing connection pooling (PgBouncer) or increasing max_connections.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-connections-high',
    },
  },
  {
    name: 'RDS PG Replica Lag > 30s',
    description:
      'Read replica lag exceeds 30 seconds for 5 minutes. ' +
      'The replica is falling behind the primary, causing stale reads. ' +
      'Check network latency, disk I/O on replica, and long-running queries on primary.',
    metric: 'ReplicaLag',
    operator: 'gt',
    threshold: 30,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '30s',
    instanceIds: [INSTANCE_IDS.readReplica],
    annotations: {
      summary: 'RDS PostgreSQL replica lag exceeds 30 seconds',
      description:
        'Replication lag on {{ $labels.instance_identifier }} is {{ $value | printf "%.0f" }}s. ' +
        'Check network, disk I/O on replica, and long-running queries on primary.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-replica-lag',
    },
  },
  {
    name: 'RDS PG Deadlocks Detected',
    description:
      'Deadlocks have been detected in pg_stat_database. ' +
      'Deadlocks indicate concurrent transactions are conflicting on locks. ' +
      'Review application logic for lock ordering issues.',
    metric: 'Deadlocks',
    operator: 'gt',
    threshold: 0,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica],
    annotations: {
      summary: 'RDS PostgreSQL deadlocks detected',
      description:
        'Deadlocks detected on {{ $labels.instance_identifier }} in the last 5 minutes. ' +
        'Review application transaction logic for lock ordering issues.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-deadlocks',
    },
  },
  {
    name: 'RDS PG Transaction ID Wraparound Risk',
    description:
      'MaximumUsedTransactionIDs exceeds 1,000,000,000. ' +
      'Approaching transaction ID wraparound which will force the database ' +
      'into read-only mode. Immediate vacuum intervention required.',
    metric: 'MaximumUsedTransactionIDs',
    operator: 'gt',
    threshold: 1000000000,
    duration: '5m',
    severity: 'critical',
    evaluationInterval: '5m',
    instanceIds: [INSTANCE_IDS.primary],
    annotations: {
      summary: 'RDS PostgreSQL transaction ID wraparound risk',
      description:
        'MaximumUsedTransactionIDs on {{ $labels.instance_identifier }} is {{ $value | printf "%.0f" }}. ' +
        'Critical: approaching wraparound. Run VACUUM FREEZE immediately or increase autovacuum frequency.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-xid-wraparound',
    },
  },
  {
    name: 'RDS PG WAL Disk Usage > 1GB/hour',
    description:
      'WAL (Write-Ahead Log) disk usage is growing faster than 1GB per hour. ' +
      'Rapid WAL growth may indicate excessive write workload or insufficient ' +
      'checkpoint frequency. Monitor disk space usage closely.',
    metric: 'TransactionLogsDiskUsage',
    operator: 'gt',
    threshold: 1073741824, // 1GB in bytes
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '5m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica],
    annotations: {
      summary: 'RDS PostgreSQL WAL disk usage growing rapidly',
      description:
        'WAL disk usage on {{ $labels.instance_identifier }} is {{ $value | printf "%.0f" }} bytes. ' +
        'High WAL growth rate detected. Check write workload and checkpoint settings.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-wal-growth',
    },
  },
  {
    name: 'RDS PG Disk Queue Depth > 10',
    description:
      'Disk queue depth exceeds 10 for 5 minutes. ' +
      'High queue depth indicates I/O bottleneck, causing increased query latency. ' +
      'Consider upgrading to Provisioned IOPS storage or optimizing queries.',
    metric: 'DiskQueueDepth',
    operator: 'gt',
    threshold: 10,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica],
    annotations: {
      summary: 'RDS PostgreSQL disk queue depth exceeds 10',
      description:
        'Disk queue depth on {{ $labels.instance_identifier }} is {{ $value | printf "%.1f" }}. ' +
        'I/O bottleneck detected. Consider Provisioned IOPS or query optimization.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-disk-queue',
    },
  },
  {
    name: 'RDS PG Commit Latency > 100ms',
    description:
      'Commit latency exceeds 100ms for 5 minutes. ' +
      'High commit latency indicates disk I/O or WAL write delays. ' +
      'Check disk performance, WAL settings, and synchronous_commit configuration.',
    metric: 'CommitLatency',
    operator: 'gt',
    threshold: 0.1, // 100ms in seconds
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica],
    annotations: {
      summary: 'RDS PostgreSQL commit latency exceeds 100ms',
      description:
        'Commit latency on {{ $labels.instance_identifier }} is {{ $value | printf "%.0f" }}ms. ' +
        'Check disk I/O performance and synchronous_commit settings.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-commit-latency',
    },
  },
  {
    name: 'RDS PG Login Failures > 10',
    description:
      'Login failures exceed 10 in a 5-minute window. ' +
      'Repeated login failures may indicate brute-force attacks, misconfigured ' +
      'application credentials, or expired passwords.',
    metric: 'LoginFailures',
    operator: 'gt',
    threshold: 10,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [INSTANCE_IDS.primary, INSTANCE_IDS.readReplica, INSTANCE_IDS.small],
    annotations: {
      summary: 'RDS PostgreSQL login failures exceed 10',
      description:
        'Login failures on {{ $labels.instance_identifier }} are {{ $value | printf "%.0f" }} in the last 5 minutes. ' +
        'Investigate for potential brute-force attacks or misconfigured credentials.',
      runbook: 'https://docs.telemetryflow.id/runbooks/rds-pg-login-failures',
    },
  },
];

export class RdsPostgresqlAlertTemplatesSeed extends BaseSeed {
  name = 'RdsPostgresqlAlertTemplatesSeed';
  moduleName = 'monitoring-db-aws-rds-postgresql';
  order = 2;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log('Seeding RDS PostgreSQL alert templates...');

    // Check alert_rules table exists
    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'alert_rules'
      )
    `);

    if (!tableCheck[0].exists) {
      this.logError('alert_rules table does not exist. Run migrations first.');
      return;
    }

    let inserted = 0;
    let skipped = 0;

    // Resolve org_id and superadmin user from DB (reliable, no hardcoded IDs)
    const orgId = await resolveSeedOrgId(dataSource);
    const createdBy = await resolveSeedUserId(dataSource);

    for (const template of ALERT_TEMPLATES) {
      for (const instanceId of template.instanceIds) {
        const ruleName = `${template.name} [${instanceId.slice(0, 8)}]`;

        const exists = await this.recordExists(dataSource, 'alert_rules', {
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
            metric: template.metric,
            aggregation: 'avg',
            operator: template.operator,
            threshold: template.threshold,
            duration: template.duration,
            labels: {
              instance_id: instanceId,
              source: 'db-aws-rds-postgresql',
            },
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
            template.description,
            `${template.metric} ${template.operator === 'gte' ? '>=' : template.operator === 'gt' ? '>' : '<'} ${template.threshold}`,
            template.duration,
            template.severity,
            JSON.stringify({
              team: 'database',
              component: 'aws-rds-postgresql',
              instance_id: instanceId,
              metric: template.metric,
            }),
            JSON.stringify(template.annotations),
            true,
            template.evaluationInterval,
            'condition',
            'aws-cloudwatch',
            'metrics',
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

    this.log(`Alert templates seeded: ${inserted} created, ${skipped} skipped`);
  }
}
