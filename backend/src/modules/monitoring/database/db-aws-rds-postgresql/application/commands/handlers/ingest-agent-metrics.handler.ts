import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { IngestAgentMetricsCommand } from '../ingest-agent-metrics.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';
import { RdsPostgresqlQueriesClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-queries.clickhouse-repository';
import { RDSPostgreSQLMetricInsert } from '../../../domain/repositories/rds-postgresql-metrics.repository.interface';
import { RDSPostgreSQLQueryInsert } from '../../../domain/repositories/rds-postgresql-queries.repository.interface';

@CommandHandler(IngestAgentMetricsCommand)
export class IngestAgentMetricsHandler implements ICommandHandler<IngestAgentMetricsCommand> {
  private readonly logger = new Logger(IngestAgentMetricsHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
    private readonly queriesRepo: RdsPostgresqlQueriesClickHouseRepository,
  ) {}

  async execute(command: IngestAgentMetricsCommand): Promise<{ metricsInserted: number; queriesInserted: number }> {
    try {
      const instance = await this.instanceRepo.findById(command.instanceId);

      if (!instance || instance.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      const { payload } = command;
      const now = payload.timestamp ?? new Date().toISOString();
      const workspaceId = instance.workspaceId ?? '';
      let metricsInserted = 0;
      let queriesInserted = 0;

      const activityMetrics = this.transformActivityMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (activityMetrics.length > 0) {
        await this.metricsRepo.insertBatch(activityMetrics);
        metricsInserted += activityMetrics.length;
      }

      const dbMetrics = this.transformDatabaseMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (dbMetrics.length > 0) {
        await this.metricsRepo.insertBatch(dbMetrics);
        metricsInserted += dbMetrics.length;
      }

      const bgwriterMetrics = this.transformBgwriterMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (bgwriterMetrics.length > 0) {
        await this.metricsRepo.insertBatch(bgwriterMetrics);
        metricsInserted += bgwriterMetrics.length;
      }

      const walMetrics = this.transformWalMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (walMetrics.length > 0) {
        await this.metricsRepo.insertBatch(walMetrics);
        metricsInserted += walMetrics.length;
      }

      const replicationMetrics = this.transformReplicationMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (replicationMetrics.length > 0) {
        await this.metricsRepo.insertBatch(replicationMetrics);
        metricsInserted += replicationMetrics.length;
      }

      const lockMetrics = this.transformLockMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (lockMetrics.length > 0) {
        await this.metricsRepo.insertBatch(lockMetrics);
        metricsInserted += lockMetrics.length;
      }

      const tableMetrics = this.transformTableMetrics(payload, command, now, workspaceId, instance.dbInstanceIdentifier);
      if (tableMetrics.length > 0) {
        await this.metricsRepo.insertBatch(tableMetrics);
        metricsInserted += tableMetrics.length;
      }

      if (payload.metrics && payload.metrics.length > 0) {
        const genericRecords: RDSPostgreSQLMetricInsert[] = payload.metrics.map((m) => ({
          timestamp: m.timestamp ?? now,
          organization_id: command.organizationId,
          workspace_id: workspaceId,
          instance_id: command.instanceId,
          db_instance_identifier: instance.dbInstanceIdentifier,
          metric_name: m.metricName,
          metric_category: 'agent_generic',
          value: m.value,
          unit: m.unit,
          source: 'agent',
          dimensions: m.dimensions ?? {},
        }));
        await this.metricsRepo.insertBatch(genericRecords);
        metricsInserted += genericRecords.length;
      }

      if (payload.pgStatStatements && payload.pgStatStatements.length > 0) {
        const queryRecords: RDSPostgreSQLQueryInsert[] = payload.pgStatStatements.map((s) => ({
          timestamp: now,
          organization_id: command.organizationId,
          workspace_id: workspaceId,
          instance_id: command.instanceId,
          db_instance_identifier: instance.dbInstanceIdentifier,
          query_id: s.queryId,
          query_text: s.queryText,
          fingerprint: '',
          db_name: s.databaseName ?? '',
          user_name: s.user ?? '',
          calls: s.calls,
          total_exec_time_ms: s.totalExecTimeMs,
          mean_exec_time_ms: s.meanExecTimeMs,
          min_exec_time_ms: s.meanExecTimeMs,
          max_exec_time_ms: s.meanExecTimeMs,
          rows: s.rowsProcessed,
          shared_blks_hit: s.sharedBlksHit,
          shared_blks_read: s.sharedBlksRead,
          shared_blks_dirtied: 0,
          shared_blks_written: 0,
          temp_blks_read: s.tempBlksRead,
          temp_blks_written: s.tempBlksWritten,
          blk_read_time_ms: s.blkReadTimeMs,
          blk_write_time_ms: s.blkWriteTimeMs,
          wal_records: s.walRecords,
          wal_fpi: 0,
          wal_bytes: s.walBytes,
        }));
        await this.queriesRepo.insertBatch(queryRecords);
        queriesInserted += queryRecords.length;
      }

      this.logger.log(
        `Ingested agent data for '${instance.dbInstanceIdentifier}': ${metricsInserted} metrics, ${queriesInserted} queries`,
      );

      return { metricsInserted, queriesInserted };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to ingest agent metrics for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private buildBase(
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
    dimensions: Record<string, string> = {},
  ): RDSPostgreSQLMetricInsert {
    return {
      timestamp: now,
      organization_id: command.organizationId,
      workspace_id: workspaceId,
      instance_id: command.instanceId,
      db_instance_identifier: dbInstanceIdentifier,
      metric_name: '',
      metric_category: '',
      value: 0,
      unit: '',
      source: 'agent',
      dimensions,
    };
  }

  private transformActivityMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    const { pgStatActivity } = payload;

    return [
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.total_connections', metric_category: 'connections', value: pgStatActivity.totalConnections, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.active_connections', metric_category: 'connections', value: pgStatActivity.activeConnections, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.idle_connections', metric_category: 'connections', value: pgStatActivity.idleConnections, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.idle_in_transaction', metric_category: 'connections', value: pgStatActivity.idleInTransaction, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.max_connections', metric_category: 'connections', value: pgStatActivity.maxConnections, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.waiting_connections', metric_category: 'connections', value: pgStatActivity.waitingConnections, unit: 'count' },
    ];
  }

  private transformDatabaseMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    if (!payload.pgStatDatabase || payload.pgStatDatabase.length === 0) return [];

    return payload.pgStatDatabase.flatMap((db) => {
      const dims = { database: db.databaseName };

      return [
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.xact_commit', metric_category: 'transactions', value: db.xactCommit, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.xact_rollback', metric_category: 'transactions', value: db.xactRollback, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.blks_hit', metric_category: 'cache', value: db.blksHit, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.blks_read', metric_category: 'cache', value: db.blksRead, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.deadlocks', metric_category: 'locks', value: db.deadlocks, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.temp_files', metric_category: 'storage', value: db.tempFiles, unit: 'count' },
      ];
    });
  }

  private transformBgwriterMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    const { pgStatBgwriter } = payload;

    return [
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.checkpoints_timed', metric_category: 'checkpoints', value: pgStatBgwriter.checkpointsTimed, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.checkpoints_req', metric_category: 'checkpoints', value: pgStatBgwriter.checkpointsReq, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.checkpoint_write_time_ms', metric_category: 'checkpoints', value: pgStatBgwriter.checkpointWriteTimeMs, unit: 'ms' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.checkpoint_sync_time_ms', metric_category: 'checkpoints', value: pgStatBgwriter.checkpointSyncTimeMs, unit: 'ms' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.buffers_checkpoint', metric_category: 'buffers', value: pgStatBgwriter.buffersCheckpoint, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.buffers_clean', metric_category: 'buffers', value: pgStatBgwriter.buffersClean, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.buffers_backend', metric_category: 'buffers', value: pgStatBgwriter.buffersBackend, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.buffers_alloc', metric_category: 'buffers', value: pgStatBgwriter.buffersAlloc, unit: 'count' },
    ];
  }

  private transformWalMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    if (!payload.pgStatWal) return [];

    const { pgStatWal } = payload;

    return [
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.wal_records', metric_category: 'wal', value: pgStatWal.walRecords, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.wal_fpi', metric_category: 'wal', value: pgStatWal.walFpi, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.wal_bytes', metric_category: 'wal', value: pgStatWal.walBytes, unit: 'bytes' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.wal_buffers_full', metric_category: 'wal', value: pgStatWal.walBuffersFull, unit: 'count' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.wal_write_ms', metric_category: 'wal', value: pgStatWal.walWriteMs, unit: 'ms' },
      { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier), metric_name: 'agent.wal_sync_ms', metric_category: 'wal', value: pgStatWal.walSyncMs, unit: 'ms' },
    ];
  }

  private transformReplicationMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    if (!payload.pgStatReplication || payload.pgStatReplication.length === 0) return [];

    return payload.pgStatReplication.flatMap((rep) => {
      const dims = { application_name: rep.applicationName, client_addr: rep.clientAddr };

      return [
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.replication_write_lag_ms', metric_category: 'replication', value: rep.writeLagMs, unit: 'ms' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.replication_flush_lag_ms', metric_category: 'replication', value: rep.flushLagMs, unit: 'ms' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.replication_replay_lag_ms', metric_category: 'replication', value: rep.replayLagMs, unit: 'ms' },
      ];
    });
  }

  private transformLockMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    if (!payload.pgLocks || payload.pgLocks.length === 0) return [];

    return payload.pgLocks.map((lock) => ({
      ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, { lock_type: lock.lockType, mode: lock.mode, waiting: String(lock.waitingCount) }),
      metric_name: 'agent.lock_count',
      metric_category: 'locks',
      value: lock.count,
      unit: 'count',
    }));
  }

  private transformTableMetrics(
    payload: IngestAgentMetricsCommand['payload'],
    command: IngestAgentMetricsCommand,
    now: string,
    workspaceId: string,
    dbInstanceIdentifier: string,
  ): RDSPostgreSQLMetricInsert[] {
    if (!payload.pgStatUserTables || payload.pgStatUserTables.length === 0) return [];

    return payload.pgStatUserTables.flatMap((table) => {
      const dims = { schema: table.schemaName, table: table.tableName };

      return [
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.seq_scan', metric_category: 'table_scans', value: table.seqScan, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.idx_scan', metric_category: 'table_scans', value: table.idxScan, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.n_dead_tup', metric_category: 'tuples', value: table.nDeadTup, unit: 'count' },
        { ...this.buildBase(command, now, workspaceId, dbInstanceIdentifier, dims), metric_name: 'agent.n_live_tup', metric_category: 'tuples', value: table.nLiveTup, unit: 'count' },
      ];
    });
  }
}
