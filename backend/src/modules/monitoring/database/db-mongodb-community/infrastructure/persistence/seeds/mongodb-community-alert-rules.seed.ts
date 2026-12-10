/**
 * MongoDB Community Alert Rules Seed
 *
 * Seeds 8 pre-configured MongoDB Community monitoring alert rules into the
 * alert_rules table. Each rule uses a db.mongodb.* metric expression
 * with condition-based evaluation.
 *
 * Rules cover the most common MongoDB operational concerns:
 *   1. Connection Pool > 90% utilization
 *   2. Replication Lag > 30 seconds
 *   3. WiredTiger Cache Pressure > 95%
 *   4. WiredTiger Ticket Exhaustion
 *   5. Oplog Window < 1 hour
 *   6. High Cursor Count > 1000
 *   7. Assert Rate Spike > 10/min
 *   8. Global Lock Queue > 50
 */

import { DataSource } from 'typeorm';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { v4 as uuidv4 } from 'uuid';
import { resolveSeedOrgId, resolveSeedUserId } from '@/database/shared/seed-tenancy';

// Instance addresses from MongodbCommunityInstanceSeed
const INSTANCE_ADDRESSES = [
  'mongodb-primary.internal:27017',
  'mongodb-secondary-1.internal:27017',
  'mongodb-secondary-2.internal:27017',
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
  instanceAddresses: string[];
  annotations: Record<string, string>;
}

const ALERT_RULES: AlertRuleData[] = [
  {
    name: 'Mongo Connection Pool Exhaustion',
    description:
      'Connection pool utilization exceeds 90%. Approaching connection limit ' +
      'may cause new connections to be refused.',
    metric: 'db.mongodb.connections.utilization',
    operator: 'gt',
    threshold: 0.9,
    duration: '5m',
    severity: 'critical',
    evaluationInterval: '1m',
    instanceAddresses: INSTANCE_ADDRESSES,
    annotations: {
      summary: 'MongoDB connection pool utilization exceeds 90%',
      description:
        'Connection pool on {{ $labels.instance }} is at {{ $value | printf "%.1f" }}% capacity. ' +
        'Consider increasing maxPoolSize or implementing connection pooling.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-connection-pool',
    },
  },
  {
    name: 'Mongo Replication Lag Critical',
    description:
      'Replication lag exceeded 30 seconds. Secondary is falling behind the primary, ' +
      'which may cause stale reads and extended failover time.',
    metric: 'db.mongodb.replication.lag_seconds',
    operator: 'gt',
    threshold: 30,
    duration: '3m',
    severity: 'critical',
    evaluationInterval: '30s',
    instanceAddresses: ['mongodb-secondary-1.internal:27017', 'mongodb-secondary-2.internal:27017'],
    annotations: {
      summary: 'MongoDB replication lag exceeds 30 seconds',
      description:
        'Replication lag on {{ $labels.instance }} is {{ $value | printf "%.0f" }}s. ' +
        'Check network, disk I/O, and write volume on primary.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-replication-lag',
    },
  },
  {
    name: 'Mongo WiredTiger Cache Pressure',
    description:
      'WiredTiger cache utilization exceeded 95%. The cache is under heavy pressure ' +
      'and excessive evictions may cause performance degradation.',
    metric: 'db.mongodb.wiredtiger.cache.utilization_percent',
    operator: 'gt',
    threshold: 95,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceAddresses: INSTANCE_ADDRESSES,
    annotations: {
      summary: 'MongoDB WiredTiger cache utilization exceeds 95%',
      description:
        'WiredTiger cache on {{ $labels.instance }} is at {{ $value | printf "%.1f" }}% utilization. ' +
        'Consider increasing cache_size_gb or reducing working set.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-wiredtiger-cache',
    },
  },
  {
    name: 'Mongo WiredTiger Ticket Exhaustion',
    description:
      'Available WiredTiger concurrency tickets dropped below 5. ' +
      'When tickets are exhausted, read or write operations will queue.',
    metric: 'db.mongodb.wiredtiger.tickets.available',
    operator: 'lt',
    threshold: 5,
    duration: '2m',
    severity: 'critical',
    evaluationInterval: '30s',
    instanceAddresses: INSTANCE_ADDRESSES,
    annotations: {
      summary: 'MongoDB WiredTiger tickets nearly exhausted',
      description:
        'Available tickets on {{ $labels.instance }} is {{ $value | printf "%.0f" }}. ' +
        'Operations are queuing. Check for long-running operations or consider increasing tickets.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-wiredtiger-tickets',
    },
  },
  {
    name: 'Mongo Oplog Window Shrinking',
    description:
      'Oplog window dropped below 1 hour. A shrinking oplog window means ' +
      'secondaries that fall behind more than this window cannot catch up via oplog replay.',
    metric: 'db.mongodb.oplog.window_seconds',
    operator: 'lt',
    threshold: 3600,
    duration: '0s',
    severity: 'warning',
    evaluationInterval: '5m',
    instanceAddresses: ['mongodb-primary.internal:27017'],
    annotations: {
      summary: 'MongoDB oplog window is less than 1 hour',
      description:
        'Oplog window on {{ $labels.instance }} is {{ $value | printf "%.0f" }} seconds. ' +
        'Consider increasing oplog size or reducing write volume.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-oplog-window',
    },
  },
  {
    name: 'Mongo High Cursor Count',
    description:
      'Open cursor count exceeded 1000. High cursor counts may indicate ' +
      'application-side cursor leaks or unoptimized queries.',
    metric: 'db.mongodb.cursors.open_total',
    operator: 'gt',
    threshold: 1000,
    duration: '5m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceAddresses: INSTANCE_ADDRESSES,
    annotations: {
      summary: 'MongoDB open cursor count exceeds 1000',
      description:
        'Open cursors on {{ $labels.instance }} is {{ $value | printf "%.0f" }}. ' +
        'Check for cursor leaks in application code and ensure cursors are properly closed.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-cursor-count',
    },
  },
  {
    name: 'Mongo Assert Rate Spike',
    description:
      'Assert rate exceeded 10 per minute. A spike in assertions indicates ' +
      'internal MongoDB errors that may signal data corruption or bugs.',
    metric: 'db.mongodb.asserts.regular_rate',
    operator: 'gt',
    threshold: 10,
    duration: '3m',
    severity: 'warning',
    evaluationInterval: '1m',
    instanceAddresses: INSTANCE_ADDRESSES,
    annotations: {
      summary: 'MongoDB assert rate spike detected',
      description:
        'Assert rate on {{ $labels.instance }} is {{ $value | printf "%.0f" }}/min. ' +
        'Check MongoDB logs for assertion details and investigate root cause.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-assert-rate',
    },
  },
  {
    name: 'Mongo Global Lock Queue',
    description:
      'Global lock queue exceeded 50 operations. A large lock queue indicates ' +
      'contention and may cause widespread query slowdowns.',
    metric: 'db.mongodb.global_lock.current_queue_total',
    operator: 'gt',
    threshold: 50,
    duration: '2m',
    severity: 'warning',
    evaluationInterval: '30s',
    instanceAddresses: INSTANCE_ADDRESSES,
    annotations: {
      summary: 'MongoDB global lock queue exceeds 50 operations',
      description:
        'Lock queue on {{ $labels.instance }} is {{ $value | printf "%.0f" }} operations. ' +
        'Check for schema design issues, missing indexes, or long-running write operations.',
      runbook: 'https://docs.telemetryflow.id/runbooks/mongo-global-lock',
    },
  },
];

export class MongodbCommunityAlertRuleSeed extends BaseSeed {
  name = 'mongodb-community-alert-rules';
  moduleName = 'monitoring-db-mongodb-community';
  order = 3;
  dependencies = ['mongodb-community-instances'];

  async run(dataSource: DataSource): Promise<void> {
    this.log('Seeding MongoDB Community monitoring alert rules...');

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

    for (const rule of ALERT_RULES) {
      for (const instanceAddress of rule.instanceAddresses) {
        const ruleName = `${rule.name} [${instanceAddress}]`;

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
              instance: instanceAddress,
              source: 'db-mongodb-community',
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
              component: 'mongodb-community',
              instance: instanceAddress,
              metric: rule.metric,
              module: 'db-monitoring',
              db_system: 'mongodb',
            }),
            JSON.stringify(rule.annotations),
            true,
            rule.evaluationInterval,
            'condition',
            'tfo-collector',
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

    this.log(`Alert rules seeded: ${inserted} created, ${skipped} skipped`);
  }
}
