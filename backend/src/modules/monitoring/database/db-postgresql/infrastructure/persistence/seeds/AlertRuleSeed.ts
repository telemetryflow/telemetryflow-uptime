/**
 * AlertRuleSeed
 *
 * Seeds 9 pre-configured PostgreSQL monitoring alert rules into the
 * alert_rules table. Each rule uses a db.postgresql.* metric expression
 * with condition-based evaluation.
 *
 * Rules cover the most common PostgreSQL operational concerns:
 *   1. Connection Pool > 80% utilization
 *   2. Cache Hit Ratio < 95%
 *   3. XID Age > 50% of freeze max
 *   4. Replication Lag > 30 seconds
 *   5. Dead Tuple Ratio > 20%
 *   6. Long Running Query > 300 seconds
 *   7. Lock Wait > 30 seconds
 *   8. Temp Files > 1GB
 *   9. Autovacuum Workers at Max
 */

import { DataSource } from 'typeorm';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { v4 as uuidv4 } from 'uuid';
import { INSTANCE_IDS } from './DatabaseInstanceSeed';
import { resolveSeedOrgId, resolveSeedUserId } from '@/database/shared/seed-tenancy';

interface AlertRuleData {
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

const ALERT_RULES: AlertRuleData[] = [
  {
    name: 'PG Connection Pool > 80%',
    description:
      'Connection pool utilization exceeds 80% of max_connections. ' +
      'Approaching connection limit may cause new connections to be refused.',
    metric: 'db.postgresql.connections.utilization',
    operator: 'gt',
    threshold: 0.8,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
      INSTANCE_IDS.stagingDb,
    ],
    annotations: {
      summary: 'PostgreSQL connection pool utilization exceeds 80%',
      description:
        'Connection pool on {{ $labels.instance_host }} is at {{ $value | printf "%.1f" }}% capacity. ' +
        'Consider increasing max_connections or implementing connection pooling.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-connection-pool',
    },
  },
  {
    name: 'PG Cache Hit Ratio < 95%',
    description:
      'Buffer cache hit ratio dropped below 95%. Low cache hit ratio indicates ' +
      'frequent disk reads and potential need for increased shared_buffers.',
    metric: 'db.postgresql.buffers.hit_ratio',
    operator: 'lt',
    threshold: 0.95,
    duration: '10m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
      INSTANCE_IDS.stagingDb,
    ],
    annotations: {
      summary: 'PostgreSQL cache hit ratio below 95%',
      description:
        'Buffer cache hit ratio on {{ $labels.instance_host }} is {{ $value | printf "%.2f" }}%. ' +
        'Disk reads are increasing. Consider tuning shared_buffers or workload.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-cache-hit-ratio',
    },
  },
  {
    name: 'PG XID Age > 50% Freeze Max',
    description:
      'Transaction ID age exceeded 50% of autovacuum_freeze_max_age. ' +
      'If vacuuming does not catch up, the database will be forced into ' +
      'read-only mode to prevent transaction ID wraparound.',
    metric: 'db.postgresql.transactions.xid_age_ratio',
    operator: 'gt',
    threshold: 0.5,
    duration: '15m',
    severity: 'critical',
    evaluationInterval: '5m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
    ],
    annotations: {
      summary: 'PostgreSQL XID wraparound risk — age > 50% of freeze max',
      description:
        'Transaction ID age on {{ $labels.instance_host }} is {{ $value | printf "%.1f" }}% of freeze max. ' +
        'Autovacuum may not be keeping up. Immediate investigation required.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-xid-wraparound',
    },
  },
  {
    name: 'PG Replication Lag > 30s',
    description:
      'Streaming replication lag exceeded 30 seconds. Standby is falling ' +
      'behind the primary, which may cause stale reads and extended failover time.',
    metric: 'db.postgresql.replication.lag_seconds',
    operator: 'gt',
    threshold: 30,
    duration: '5m',
    severity: 'critical',
    evaluationInterval: '30s',
    instanceIds: [
      INSTANCE_IDS.productionStandby1,
    ],
    annotations: {
      summary: 'PostgreSQL replication lag exceeds 30 seconds',
      description:
        'Replication lag on {{ $labels.instance_host }} is {{ $value | printf "%.0f" }}s. ' +
        'Check network, disk I/O, and long-running queries on primary.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-replication-lag',
    },
  },
  {
    name: 'PG Dead Tuple Ratio > 20%',
    description:
      'Dead tuple ratio exceeds 20% on one or more tables. High dead tuple ' +
      'counts indicate vacuum is not running frequently enough and query ' +
      'performance may degrade.',
    metric: 'db.postgresql.table_io.dead_tuple_ratio',
    operator: 'gt',
    threshold: 0.2,
    duration: '15m',
    severity: 'warning',
    evaluationInterval: '5m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
      INSTANCE_IDS.stagingDb,
    ],
    annotations: {
      summary: 'PostgreSQL dead tuple ratio exceeds 20%',
      description:
        'Dead tuple ratio on {{ $labels.instance_host }} table {{ $labels.tablename }} is ' +
        '{{ $value | printf "%.1f" }}%. Consider manual VACUUM or tuning autovacuum settings.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-dead-tuples',
    },
  },
  {
    name: 'PG Long Running Query > 300s',
    description:
      'A query has been running for more than 300 seconds (5 minutes). ' +
      'Long-running queries may hold locks, block other queries, and consume resources.',
    metric: 'db.postgresql.queries.max_duration_seconds',
    operator: 'gt',
    threshold: 300,
    duration: '1m',
    severity: 'warning',
    evaluationInterval: '30s',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
    ],
    annotations: {
      summary: 'PostgreSQL query running for over 5 minutes',
      description:
        'A query on {{ $labels.instance_host }} has been running for {{ $value | printf "%.0f" }}s. ' +
        'Check pg_stat_activity for the offending query and consider termination.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-long-queries',
    },
  },
  {
    name: 'PG Lock Wait > 30s',
    description:
      'Lock wait time exceeded 30 seconds. Queries are being blocked by ' +
      'other sessions holding locks, which may indicate deadlock risk or ' +
      'schema migration issues.',
    metric: 'db.postgresql.locks.wait_seconds',
    operator: 'gt',
    threshold: 30,
    duration: '2m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
    ],
    annotations: {
      summary: 'PostgreSQL lock wait exceeds 30 seconds',
      description:
        'Lock wait time on {{ $labels.instance_host }} is {{ $value | printf "%.0f" }}s. ' +
        'Check pg_locks and pg_stat_activity for blocking queries.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-lock-waits',
    },
  },
  {
    name: 'PG Temp Files > 1GB',
    description:
      'Temporary file usage exceeded 1GB. High temp file usage indicates ' +
      'queries are spilling to disk due to insufficient work_mem for sorts ' +
      'or hash operations.',
    metric: 'db.postgresql.queries.temp_files_bytes',
    operator: 'gt',
    threshold: 1073741824, // 1GB in bytes
    duration: '10m',
    severity: 'warning',
    evaluationInterval: '5m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
      INSTANCE_IDS.stagingDb,
    ],
    annotations: {
      summary: 'PostgreSQL temp file usage exceeds 1GB',
      description:
        'Temp file usage on {{ $labels.instance_host }} is {{ $value | printf "%.0f" }} bytes. ' +
        'Consider increasing work_mem or optimizing queries that use large sorts/hashes.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-temp-files',
    },
  },
  {
    name: 'PG Autovacuum Workers at Max',
    description:
      'All configured autovacuum workers are busy. Tables needing vacuum ' +
      'will queue until a worker becomes available, potentially leading to ' +
      'bloat and transaction ID wraparound risk.',
    metric: 'db.postgresql.instance.autovacuum_workers_utilization',
    operator: 'gte',
    threshold: 1.0,
    duration: '10m',
    severity: 'warning',
    evaluationInterval: '5m',
    instanceIds: [
      INSTANCE_IDS.productionPrimary,
      INSTANCE_IDS.productionStandby1,
    ],
    annotations: {
      summary: 'PostgreSQL autovacuum workers at maximum capacity',
      description:
        'All autovacuum workers on {{ $labels.instance_host }} are active. ' +
        'Consider increasing autovacuum_max_workers or tuning autovacuum cost parameters.',
      runbook: 'https://docs.telemetryflow.id/runbooks/pg-autovacuum',
    },
  },
];

export class AlertRuleSeed extends BaseSeed {
  name = 'AlertRuleSeed';
  moduleName = 'monitoring-db-monitoring';
  order = 2;
  dependencies = ['DatabaseInstanceSeed'];

  async run(dataSource: DataSource): Promise<void> {
    this.log('Seeding PostgreSQL monitoring alert rules...');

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

    // Resolve org_id directly from DB (reliable, no env var dependency)
    const orgId = await resolveSeedOrgId(dataSource);
    const workspaceId = null;
    // Resolve superadmin user from DB (IAM seed uses random UUIDs)
    const createdBy = await resolveSeedUserId(dataSource);

    let inserted = 0;
    let skipped = 0;

    for (const rule of ALERT_RULES) {
      for (const instanceId of rule.instanceIds) {
        const ruleName = `${rule.name} [${instanceId.slice(0, 8)}]`;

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
            metric: rule.metric,
            aggregation: 'avg',
            operator: rule.operator,
            threshold: rule.threshold,
            duration: rule.duration,
            labels: {
              instance_id: instanceId,
              source: 'db-postgresql',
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
            rule.description,
            `${rule.metric} ${rule.operator === 'gte' ? '>=' : rule.operator === 'gt' ? '>' : '<'} ${rule.threshold}`,
            rule.duration,
            rule.severity,
            JSON.stringify({
              team: 'database',
              component: 'postgresql',
              instance_id: instanceId,
              metric: rule.metric,
            }),
            JSON.stringify(rule.annotations),
            true,
            rule.evaluationInterval,
            'condition',
            'tfo-collector',
            'metrics',
            conditions,
            orgId,
            workspaceId,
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
