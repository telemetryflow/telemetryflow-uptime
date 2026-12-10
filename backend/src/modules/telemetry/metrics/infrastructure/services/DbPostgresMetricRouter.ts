import { Injectable, Logger } from '@nestjs/common';
import { CommandBus, EventBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { MetricRecord } from '@/shared/clickhouse/clickhouse.service';
import { SyncMetricsCommand } from '@/modules/monitoring/database/db-postgresql/application/commands/SyncMetrics.command';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
} from '@/modules/monitoring/database/db-postgresql/domain/repositories/IDatabaseInstanceRepository';
import { DatabaseInstance } from '@/modules/monitoring/database/db-postgresql/domain/aggregates/DatabaseInstance';
import { InstanceRegisteredEvent } from '@/modules/monitoring/database/db-postgresql/domain/events/InstanceRegistered.event';

/**
 * Metric namespace prefix for PostgreSQL database monitoring.
 * Metrics carrying this prefix are routed to the db-monitoring module
 * instead of the generic metrics table.
 */
export const DB_POSTGRESQL_METRIC_PREFIX = 'db.postgresql.';

/**
 * Required OTLP resource attributes for PostgreSQL metric routing.
 */
const REQUIRED_RESOURCE_ATTRS = {
  INSTANCE_ID: 'db.instance.id',
  DB_SYSTEM: 'db.system',
} as const;

const REQUIRED_DB_SYSTEM_VALUE = 'postgresql';

/**
 * Result of splitting a metric batch into generic vs. db-monitoring streams.
 */
export interface MetricBatchSplit {
  /** Metrics that should go to the generic metrics table. */
  generic: MetricRecord[];
  /** Metrics with db.postgresql.* prefix that passed validation. */
  dbPostgres: MetricRecord[];
  /** Count of rejected db.postgresql.* metrics (missing required attrs). */
  rejectedCount: number;
  /** Details of rejected metrics for logging. */
  rejectedDetails: Array<{
    metricName: string;
    reason: string;
  }>;
}

/**
 * DbPostgresMetricRouter
 *
 * Inspects OTLP metric records, identifies those with the `db.postgresql.` name
 * prefix, validates required resource attributes, and dispatches them to the
 * db-monitoring module's SyncMetricsCommand for ingestion into the dedicated
 * ClickHouse tables.
 *
 * Responsibilities:
 *  1. Split a batch of MetricRecords into generic vs. db-postgresql streams
 *  2. Validate that db.postgresql.* metrics carry required resource attributes
 *     (db.instance.id, db.system=postgresql)
 *  3. Auto-register unknown instance IDs as pending DatabaseInstance entities
 *  4. Dispatch SyncMetricsCommand via CQRS CommandBus
 */
@Injectable()
export class DbPostgresMetricRouter {
  private readonly logger = new Logger(DbPostgresMetricRouter.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly eventBus: EventBus,
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
  ) {}

  /**
   * Split a flat list of MetricRecords into generic and db-postgresql streams.
   *
   * - Metrics whose `metric_name` starts with `db.postgresql.` are candidates.
   * - Candidates must carry `db.instance.id` and `db.system=postgresql` in
   *   their `resource_attributes`. Invalid candidates are counted as rejected.
   * - Everything else passes through as generic.
   */
  splitBatch(records: MetricRecord[]): MetricBatchSplit {
    const generic: MetricRecord[] = [];
    const dbPostgres: MetricRecord[] = [];
    const rejectedDetails: Array<{ metricName: string; reason: string }> = [];

    for (const record of records) {
      if (!record.metric_name.startsWith(DB_POSTGRESQL_METRIC_PREFIX)) {
        generic.push(record);
        continue;
      }

      // Validate required resource attributes
      const validation = this.validateResourceAttributes(record);
      if (!validation.valid) {
        rejectedDetails.push({
          metricName: record.metric_name,
          reason: validation.reason,
        });
        continue;
      }

      dbPostgres.push(record);
    }

    if (rejectedDetails.length > 0) {
      this.logger.warn(
        `Rejected ${rejectedDetails.length} db.postgresql.* metrics due to missing resource attributes`,
      );
      for (const detail of rejectedDetails.slice(0, 5)) {
        this.logger.debug(
          `Rejected "${detail.metricName}": ${detail.reason}`,
        );
      }
    }

    return {
      generic,
      dbPostgres,
      rejectedCount: rejectedDetails.length,
      rejectedDetails,
    };
  }

  /**
   * Route validated db.postgresql.* metrics to the db-monitoring module.
   *
   * Groups metrics by instance_id (extracted from resource_attributes),
   * resolves or auto-registers the instance, and dispatches SyncMetricsCommand
   * per instance.
   *
   * Returns the number of successfully dispatched metrics.
   */
  async routeToDbMonitoring(
    dbPostgresMetrics: MetricRecord[],
  ): Promise<number> {
    if (dbPostgresMetrics.length === 0) return 0;

    // Group by instance_id
    const byInstance = this.groupByInstanceId(dbPostgresMetrics);
    let dispatchedCount = 0;

    for (const [instanceKey, metrics] of byInstance.entries()) {
      try {
        const organizationId = metrics[0].organization_id || '';
        if (!organizationId) {
          this.logger.warn(
            `Skipping ${metrics.length} metrics for instance ${instanceKey}: no organizationId`,
          );
          continue;
        }

        // Determine the real instance ID:
        // - If the key looks like a UUID → use directly
        // - Otherwise it's a host:port fallback → lookup registered instance by host/port
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(instanceKey);
        let resolvedInstanceId: string = instanceKey;

        if (!isUuid) {
          // host:port key — find registered postgresql instance matching this host
          const [host, portStr] = instanceKey.split(':');
          const port = parseInt(portStr || '5432', 10);
          const allInstances = await this.instanceRepo.findByOrgId(organizationId);
          const match = allInstances.find(
            (i) => i.connectionConfig.host === host && i.connectionConfig.port === port,
          );
          if (match) {
            resolvedInstanceId = match.id.toString();
            this.logger.log(
              `Matched host:port ${instanceKey} → registered instance ${resolvedInstanceId} (${match.name})`,
            );
          } else {
            // Auto-register a new pending instance
            const autoId = require('crypto').randomUUID();
            const resolved = await this.resolveOrAutoRegisterInstance(
              autoId, organizationId, metrics,
            );
            if (!resolved) {
              this.logger.warn(
                `Could not auto-register instance for ${instanceKey}, skipping ${metrics.length} metrics`,
              );
              continue;
            }
            resolvedInstanceId = autoId;
          }
        } else {
          // UUID key — verify/auto-register as before
          const resolved = await this.resolveOrAutoRegisterInstance(
            instanceKey, organizationId, metrics,
          );
          if (!resolved) {
            this.logger.warn(
              `Could not resolve/auto-register instance ${instanceKey}, skipping ${metrics.length} metrics`,
            );
            continue;
          }
        }

        // Convert MetricRecords to PostgreSQLMetric format
        const pgMetrics = metrics.map((m) =>
          this.metricRecordToPostgresMetric(m, resolvedInstanceId),
        );

        // Dispatch SyncMetricsCommand (queries and tableStats are empty here —
        // those come from the agent's dedicated sync endpoint, not OTLP metrics)
        await this.commandBus.execute(
          new SyncMetricsCommand(resolvedInstanceId, pgMetrics, [], []),
        );

        dispatchedCount += metrics.length;
      } catch (error) {
        this.logger.error(
          `Failed to route ${metrics.length} metrics for instance ${instanceKey}: ${error.message}`,
          error.stack,
        );
        // Continue processing other instances
      }
    }

    this.logger.log(
      `Routed ${dispatchedCount}/${dbPostgresMetrics.length} db.postgresql.* metrics to db-monitoring module`,
    );
    return dispatchedCount;
  }

  /**
   * Validate that a MetricRecord carries the required resource attributes
   * for PostgreSQL database monitoring routing.
   *
   * NOTE: `db.instance.id` is treated as OPTIONAL — if absent, the router
   * will attempt host-based auto-matching downstream in routeToDbMonitoring().
   * Only `db.system=postgresql` (if present) must match.
   */
  private validateResourceAttributes(record: MetricRecord): {
    valid: boolean;
    reason?: string;
  } {
    const attrs = record.resource_attributes || {};

    const dbSystem = attrs[REQUIRED_RESOURCE_ATTRS.DB_SYSTEM];
    if (dbSystem && dbSystem !== REQUIRED_DB_SYSTEM_VALUE) {
      return {
        valid: false,
        reason: `Resource attribute 'db.system' is '${dbSystem}', expected '${REQUIRED_DB_SYSTEM_VALUE}'`,
      };
    }

    return { valid: true };
  }

  /**
   * Extract instance_id from resource_attributes (if explicitly set).
   * Returns null when the attribute is absent — host-based matching is used instead.
   */
  private extractInstanceId(record: MetricRecord): string | null {
    return record.resource_attributes?.[REQUIRED_RESOURCE_ATTRS.INSTANCE_ID] || null;
  }

  /**
   * Group metrics by their db.instance.id resource attribute.
   * Falls back to "host:port" as the grouping key when db.instance.id is absent
   * (e.g., metrics from TFO-Agent that haven't been linked to a registered instance yet).
   */
  private groupByInstanceId(
    records: MetricRecord[],
  ): Map<string, MetricRecord[]> {
    const groups = new Map<string, MetricRecord[]>();

    for (const record of records) {
      const attrs = record.resource_attributes || {};
      // Prefer explicit db.instance.id; fall back to host:port fingerprint
      const instanceId = attrs[REQUIRED_RESOURCE_ATTRS.INSTANCE_ID]
        || this.extractHostPortKey(attrs);

      if (!instanceId) continue;

      if (!groups.has(instanceId)) {
        groups.set(instanceId, []);
      }
      groups.get(instanceId)!.push(record);
    }

    return groups;
  }

  /**
   * Build a stable host:port key from resource attributes for fallback grouping.
   * Checks common OTLP conventions: net.host.name, server.address, db.instance.host.
   */
  private extractHostPortKey(attrs: Record<string, string>): string | null {
    const host = attrs['db.instance.host']
      || attrs['net.host.name']
      || attrs['server.address']
      || attrs['host.name'];
    const port = attrs['db.instance.port']
      || attrs['net.host.port']
      || attrs['server.port']
      || '5432';
    return host ? `${host}:${port}` : null;
  }

  /**
   * Resolve an existing DatabaseInstance or auto-register a new one with
   * `unknown` status for admin review.
   *
   * Auto-registration creates a minimal DatabaseInstance with placeholder
   * connection config so that incoming metrics can be accepted immediately.
   */
  private async resolveOrAutoRegisterInstance(
    instanceId: string,
    organizationId: string,
    metrics: MetricRecord[],
  ): Promise<boolean> {
    // Try to find existing instance
    const existing = await this.instanceRepo.findById(
      instanceId,
      organizationId,
    );
    if (existing) {
      return true;
    }

    // Auto-register: create a pending instance
    this.logger.log(
      `Auto-registering unknown PostgreSQL instance ${instanceId} for org ${organizationId}`,
    );

    try {
      // Extract host from resource attributes if available
      const firstMetric = metrics[0];
      const resAttrs = firstMetric.resource_attributes || {};
      const host = resAttrs['db.instance.host'] || resAttrs['net.host.name'] || 'auto-detected';
      const port = parseInt(resAttrs['db.instance.port'] || resAttrs['net.host.port'] || '5432', 10);
      const displayName = resAttrs['db.instance.name'] || `postgresql-${instanceId.substring(0, 8)}`;

      const instance = DatabaseInstance.register({
        name: displayName,
        displayName: `Auto-detected PostgreSQL (${host})`,
        organizationId,
        connectionConfig: {
          host,
          port,
          username: 'auto-detected',
          tlsEnabled: false,
        },
      });

      // Override the auto-generated ID with the instance_id from OTLP
      // This ensures subsequent lookups use the same ID
      // Note: DatabaseInstance.register generates a new InstanceId.
      // We need to reconstitute with the known ID instead.
      const patchedInstance = DatabaseInstance.reconstitute({
        id: instanceId,
        name: displayName,
        displayName: `Auto-detected PostgreSQL (${host})`,
        type: 'postgresql',
        provider: resAttrs['cloud.provider'] as string | undefined,
        region: resAttrs['cloud.region'] as string | undefined,
        connectionConfig: {
          host,
          port,
          username: 'auto-detected',
          tlsEnabled: false,
        },
        collectionConfig: {},
        status: 'unknown',
        metadata: {
          autoRegistered: true,
          registeredAt: new Date().toISOString(),
          source: 'otlp-ingestion',
          resourceAttributes: resAttrs,
        },
        organizationId,
      });

      // Manually add the InstanceRegistered event for admin review
      // (reconstitute does NOT raise events, so we publish directly)
      this.eventBus.publish(
        new InstanceRegisteredEvent(
          instanceId,
          organizationId,
          displayName,
          host,
          port,
        ),
      );

      await this.instanceRepo.save(patchedInstance);

      this.logger.log(
        `Auto-registered pending PostgreSQL instance ${instanceId} (${host}:${port}) for admin review`,
      );

      return true;
    } catch (error) {
      this.logger.error(
        `Failed to auto-register instance ${instanceId}: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }

  /**
   * Convert a generic MetricRecord to the PostgreSQLMetric type expected
   * by SyncMetricsCommand.
   */
  private metricRecordToPostgresMetric(
    record: MetricRecord,
    instanceId: string,
  ): import('@/modules/monitoring/database/db-postgresql/shared/types').PostgreSQLMetric {
    const resAttrs = record.resource_attributes || {};
    const dpAttrs = record.metric_attributes || record.labels || {};

    return {
      timestamp:
        typeof record.timestamp === 'string'
          ? new Date(record.timestamp)
          : (record.timestamp as Date),
      instanceId,
      instanceHost: resAttrs['db.instance.host'] || resAttrs['net.host.name'] || 'unknown',
      dbname: dpAttrs['dbname'] || resAttrs['db.name'] || 'unknown',
      metricName: record.metric_name,
      value: record.value,
      labels: dpAttrs,
      organizationId: record.organization_id || '',
      workspaceId: record.workspace_id || '',
      tenantId: record.tenant_id || '',
    };
  }
}
