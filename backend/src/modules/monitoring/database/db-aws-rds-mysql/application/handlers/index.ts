import { CommandHandler, ICommandHandler, QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Logger, ConflictException, NotFoundException } from "@nestjs/common";
import { TypeormAwsCredentialRepository } from "../../infrastructure/persistence/repositories/typeorm-aws-credential.repository";
import { TypeormRdsMysqlInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-rds-mysql-instance.repository";
import { RdsMysqlClickHouseService } from "../../infrastructure/services/RdsMysqlClickHouse.service";
import { CredentialEncryptionService } from "../../infrastructure/encryption/credential-encryption.service";
import { StsService } from "../../infrastructure/aws/sts.service";
import { CloudWatchMetricsService } from "../../infrastructure/aws/cloudwatch-metrics.service";
import { EnhancedMonitoringService } from "../../infrastructure/aws/enhanced-monitoring.service";
import { PerformanceInsightsService } from "../../infrastructure/aws/performance-insights.service";
import { RdsApiService } from "../../infrastructure/aws/rds-api.service";
import {
  CreateCredentialCommand, UpdateCredentialCommand, DeleteCredentialCommand, ValidateCredentialCommand,
  RegisterInstanceCommand, UpdateInstanceCommand, DeleteInstanceCommand, RefreshInstanceMetadataCommand,
  IngestCloudwatchMetricsCommand, IngestEnhancedMonitoringCommand, IngestPerformanceInsightsCommand,
  IngestRdsEventsCommand, IngestSlowQueryLogCommand, IngestAgentMetricsCommand,
} from "../commands";
import {
  GetCredentialsQuery, GetCredentialByIdQuery, GetInstancesQuery, GetInstanceByIdQuery,
  DiscoverInstancesQuery, GetReplicasQuery, GetMetricsQuery, GetQueriesQuery,
  GetSlowQueriesQuery, GetEventsQuery, GetPerformanceInsightsQuery, GetOverviewQuery,
} from "../queries";

// ── Credential Command Handlers ──────────────────────────────────────────

@CommandHandler(CreateCredentialCommand)
export class CreateCredentialHandler implements ICommandHandler<CreateCredentialCommand> {
  private readonly logger = new Logger(CreateCredentialHandler.name);
  constructor(
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly encryption: CredentialEncryptionService,
    private readonly sts: StsService,
  ) {}

  async execute(cmd: CreateCredentialCommand): Promise<{ id: string }> {
    const existing = await this.credRepo.findByName(cmd.organizationId, cmd.name);
    if (existing) throw new ConflictException(`Credential '${cmd.name}' already exists`);

    let encryptedSecret: string | undefined;
    if (cmd.secretAccessKey) {
      encryptedSecret = this.encryption.encrypt(cmd.secretAccessKey);
    }

    const entity = await this.credRepo.save({
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      name: cmd.name,
      credentialType: cmd.credentialType,
      accessKeyId: cmd.accessKeyId,
      encryptedSecretKey: encryptedSecret,
      roleArn: cmd.roleArn,
      externalId: cmd.externalId,
      region: cmd.region,
    });

    // Validate in background
    this.validateAsync(entity).catch(() => {});

    return { id: entity.id };
  }

  private async validateAsync(cred: any) {
    const result = await this.sts.validateCredential(cred);
    await this.credRepo.update(cred.id, cred.organizationId, {
      isValid: result.valid,
      lastValidatedAt: new Date(),
    });
  }
}

@CommandHandler(UpdateCredentialCommand)
export class UpdateCredentialHandler implements ICommandHandler<UpdateCredentialCommand> {
  private readonly logger = new Logger(UpdateCredentialHandler.name);
  constructor(
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly encryption: CredentialEncryptionService,
  ) {}

  async execute(cmd: UpdateCredentialCommand): Promise<any> {
    const cred = await this.credRepo.findById(cmd.id, cmd.organizationId);
    if (!cred) throw new NotFoundException("Credential not found");

    const update: any = {};
    if (cmd.name) update.name = cmd.name;
    if (cmd.region) update.region = cmd.region;
    if (cmd.secretAccessKey) update.encryptedSecretKey = this.encryption.encrypt(cmd.secretAccessKey);
    if (cmd.roleArn) update.roleArn = cmd.roleArn;
    if (cmd.externalId) update.externalId = cmd.externalId;

    return this.credRepo.update(cmd.id, cmd.organizationId, update);
  }
}

@CommandHandler(DeleteCredentialCommand)
export class DeleteCredentialHandler implements ICommandHandler<DeleteCredentialCommand> {
  constructor(private readonly credRepo: TypeormAwsCredentialRepository) {}
  async execute(cmd: DeleteCredentialCommand): Promise<void> {
    await this.credRepo.softDelete(cmd.id, cmd.organizationId);
  }
}

@CommandHandler(ValidateCredentialCommand)
export class ValidateCredentialHandler implements ICommandHandler<ValidateCredentialCommand> {
  constructor(
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly sts: StsService,
  ) {}

  async execute(cmd: ValidateCredentialCommand): Promise<{ valid: boolean; accountId?: string }> {
    const cred = await this.credRepo.findById(cmd.id, cmd.organizationId);
    if (!cred) throw new NotFoundException("Credential not found");

    const result = await this.sts.validateCredential(cred);
    await this.credRepo.update(cmd.id, cmd.organizationId, {
      isValid: result.valid,
      lastValidatedAt: new Date(),
    });

    return { valid: result.valid, accountId: result.accountId };
  }
}

// ── Instance Command Handlers ────────────────────────────────────────────

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler implements ICommandHandler<RegisterInstanceCommand> {
  private readonly logger = new Logger(RegisterInstanceHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly rdsApi: RdsApiService,
  ) {}

  async execute(cmd: RegisterInstanceCommand): Promise<{ id: string }> {
    const cred = await this.credRepo.findById(cmd.credentialId, cmd.organizationId);
    if (!cred) throw new NotFoundException("Credential not found");

    const existing = await this.instanceRepo.findByOrgAndIdentifier(cmd.organizationId, cmd.credentialId, cmd.dbInstanceIdentifier);
    if (existing) throw new ConflictException(`Instance '${cmd.dbInstanceIdentifier}' already registered`);

    let metadata: any = {};
    try {
      const instances = await this.rdsApi.describeInstances(cred, cmd.dbInstanceIdentifier);
      const dbInstance = instances.find((i: any) => i.DBInstanceIdentifier === cmd.dbInstanceIdentifier);
      if (dbInstance) {
        metadata = {
          engine: dbInstance.Engine,
          engineVersion: dbInstance.EngineVersion,
          dbInstanceClass: dbInstance.DBInstanceClass,
          storageType: dbInstance.StorageType,
          allocatedStorage: dbInstance.AllocatedStorage,
          maxAllocatedStorage: dbInstance.MaxAllocatedStorage,
          storageEncrypted: dbInstance.StorageEncrypted,
          multiAz: dbInstance.MultiAZ,
          availabilityZone: dbInstance.AvailabilityZone,
          endpointAddress: dbInstance.Endpoint?.Address,
          endpointPort: dbInstance.Endpoint?.Port,
          vpcId: dbInstance.DBSubnetGroup?.VpcId,
          subnetGroup: dbInstance.DBSubnetGroup?.DBSubnetGroupName,
          parameterGroup: dbInstance.DBParameterGroups?.[0]?.DBParameterGroupName,
          dbStatus: dbInstance.DBInstanceStatus,
          performanceInsightsEnabled: dbInstance.PerformanceInsightsEnabled ?? false,
          enhancedMonitoringEnabled: dbInstance.EnhancedMonitoringResourceArn != null,
          enhancedMonitoringInterval: dbInstance.MonitoringInterval,
          isReadReplica: dbInstance.ReadReplicaSourceDBInstanceIdentifier != null,
          sourceDbIdentifier: dbInstance.ReadReplicaSourceDBInstanceIdentifier,
          readReplicaIdentifiers: dbInstance.ReadReplicaDBInstanceIdentifiers ?? [],
          backupRetentionPeriod: dbInstance.BackupRetentionPeriod,
          preferredBackupWindow: dbInstance.PreferredBackupWindow,
          preferredMaintenanceWindow: dbInstance.PreferredMaintenanceWindow,
          pendingModifiedValues: dbInstance.PendingModifiedValues,
        };
      }
    } catch (error: any) {
      this.logger.warn(`Failed to fetch RDS metadata: ${error.message}`);
      metadata.engine = "mysql";
    }

    const entity = await this.instanceRepo.save({
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      credentialId: cmd.credentialId,
      dbInstanceIdentifier: cmd.dbInstanceIdentifier,
      displayName: cmd.displayName || cmd.dbInstanceIdentifier,
      ...metadata,
      lastMetadataRefreshAt: new Date(),
    });

    return { id: entity.id };
  }
}

@CommandHandler(UpdateInstanceCommand)
export class UpdateInstanceHandler implements ICommandHandler<UpdateInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormRdsMysqlInstanceRepository) {}
  async execute(cmd: UpdateInstanceCommand): Promise<any> {
    const update: any = {};
    if (cmd.displayName !== undefined) update.displayName = cmd.displayName;
    if (cmd.collectionEnabled !== undefined) update.collectionEnabled = cmd.collectionEnabled;
    if (cmd.agentConnectionId !== undefined) update.agentConnectionId = cmd.agentConnectionId;
    return this.instanceRepo.update(cmd.id, cmd.organizationId, update);
  }
}

@CommandHandler(DeleteInstanceCommand)
export class DeleteInstanceHandler implements ICommandHandler<DeleteInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormRdsMysqlInstanceRepository) {}
  async execute(cmd: DeleteInstanceCommand): Promise<void> {
    await this.instanceRepo.softDelete(cmd.id, cmd.organizationId);
  }
}

@CommandHandler(RefreshInstanceMetadataCommand)
export class RefreshInstanceMetadataHandler implements ICommandHandler<RefreshInstanceMetadataCommand> {
  private readonly logger = new Logger(RefreshInstanceMetadataHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly rdsApi: RdsApiService,
  ) {}

  async execute(cmd: RefreshInstanceMetadataCommand): Promise<void> {
    const instance = await this.instanceRepo.findById(cmd.id, cmd.organizationId);
    if (!instance) return;

    const cred = await this.credRepo.findById(instance.credentialId, cmd.organizationId);
    if (!cred) return;

    try {
      const instances = await this.rdsApi.describeInstances(cred, instance.dbInstanceIdentifier);
      const dbInstance = instances.find((i: any) => i.DBInstanceIdentifier === instance.dbInstanceIdentifier);
      if (dbInstance) {
        await this.instanceRepo.update(cmd.id, cmd.organizationId, {
          engineVersion: dbInstance.EngineVersion,
          dbInstanceClass: dbInstance.DBInstanceClass,
          dbStatus: dbInstance.DBInstanceStatus,
          multiAz: dbInstance.MultiAZ,
          endpointAddress: dbInstance.Endpoint?.Address,
          endpointPort: dbInstance.Endpoint?.Port,
          allocatedStorage: dbInstance.AllocatedStorage,
          readReplicaIdentifiers: dbInstance.ReadReplicaDBInstanceIdentifiers ?? [],
          pendingModifiedValues: dbInstance.PendingModifiedValues,
          lastMetadataRefreshAt: new Date(),
        });
      }
    } catch (error: any) {
      this.logger.error(`Metadata refresh failed for ${instance.dbInstanceIdentifier}: ${error.message}`);
    }
  }
}

// ── Ingestion Command Handlers ───────────────────────────────────────────

@CommandHandler(IngestCloudwatchMetricsCommand)
export class IngestCloudwatchMetricsHandler implements ICommandHandler<IngestCloudwatchMetricsCommand> {
  private readonly logger = new Logger(IngestCloudwatchMetricsHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly cw: CloudWatchMetricsService,
    private readonly ch: RdsMysqlClickHouseService,
  ) {}

  async execute(cmd: IngestCloudwatchMetricsCommand): Promise<{ ingested: number }> {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance) return { ingested: 0 };

    const cred = await this.credRepo.findById(instance.credentialId, cmd.organizationId);
    if (!cred) return { ingested: 0 };

    const metrics = await this.cw.fetchMetrics(cred, instance.dbInstanceIdentifier, instance.isReadReplica, cmd.startTime, cmd.endTime);

    const rows = metrics.map((m: any) => ({
      organization_id: cmd.organizationId,
      workspace_id: instance.workspaceId ?? "",
      instance_id: instance.id,
      db_instance_identifier: instance.dbInstanceIdentifier,
      metric_name: m.metricName,
      source: "cloudwatch",
      value: m.value,
      unit: "",
      dimensions: {},
      timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
    }));

    await this.ch.insertMetrics(rows);
    return { ingested: rows.length };
  }
}

@CommandHandler(IngestEnhancedMonitoringCommand)
export class IngestEnhancedMonitoringHandler implements ICommandHandler<IngestEnhancedMonitoringCommand> {
  private readonly logger = new Logger(IngestEnhancedMonitoringHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly em: EnhancedMonitoringService,
    private readonly ch: RdsMysqlClickHouseService,
  ) {}

  async execute(cmd: IngestEnhancedMonitoringCommand): Promise<{ ingested: number }> {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance || !instance.enhancedMonitoringEnabled) return { ingested: 0 };

    const cred = await this.credRepo.findById(instance.credentialId, cmd.organizationId);
    if (!cred) return { ingested: 0 };

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 5 * 60 * 1000);
    const metrics = await this.em.fetchMetrics(cred, instance.dbInstanceIdentifier, startTime, endTime);

    const rows = metrics.map((m: any) => ({
      organization_id: cmd.organizationId,
      workspace_id: instance.workspaceId ?? "",
      instance_id: instance.id,
      db_instance_identifier: instance.dbInstanceIdentifier,
      metric_name: m.metricName,
      source: "enhanced_monitoring",
      value: m.value,
      unit: "",
      dimensions: m.dimensions ?? {},
      timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : m.timestamp,
    }));

    await this.ch.insertMetrics(rows);
    return { ingested: rows.length };
  }
}

@CommandHandler(IngestPerformanceInsightsCommand)
export class IngestPerformanceInsightsHandler implements ICommandHandler<IngestPerformanceInsightsCommand> {
  private readonly logger = new Logger(IngestPerformanceInsightsHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly pi: PerformanceInsightsService,
    private readonly ch: RdsMysqlClickHouseService,
  ) {}

  async execute(cmd: IngestPerformanceInsightsCommand): Promise<{ ingested: number }> {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance || !instance.performanceInsightsEnabled) return { ingested: 0 };

    const cred = await this.credRepo.findById(instance.credentialId, cmd.organizationId);
    if (!cred) return { ingested: 0 };

    const resourceArn = `arn:aws:rds:${cred.region}:${process.env.AWS_ACCOUNT_ID || "123456789012"}:db:${instance.dbInstanceIdentifier}`;
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 5 * 60 * 1000);

    const results = await this.pi.getResourceMetrics(cred, resourceArn, startTime, endTime);

    const rows = results.map((r: any) => ({
      organization_id: cmd.organizationId,
      workspace_id: instance.workspaceId ?? "",
      instance_id: instance.id,
      db_instance_identifier: instance.dbInstanceIdentifier,
      metric: r.metric,
      dimension_group: r.dimensionGroup,
      dimension_value: r.dimensionValue,
      value: r.value,
      timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : r.timestamp,
    }));

    await this.ch.insertPiMetrics(rows);
    return { ingested: rows.length };
  }
}

@CommandHandler(IngestRdsEventsCommand)
export class IngestRdsEventsHandler implements ICommandHandler<IngestRdsEventsCommand> {
  private readonly logger = new Logger(IngestRdsEventsHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly rdsApi: RdsApiService,
    private readonly ch: RdsMysqlClickHouseService,
  ) {}

  async execute(cmd: IngestRdsEventsCommand): Promise<{ ingested: number }> {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance) return { ingested: 0 };

    const cred = await this.credRepo.findById(instance.credentialId, cmd.organizationId);
    if (!cred) return { ingested: 0 };

    const events = await this.rdsApi.describeEvents(cred, instance.dbInstanceIdentifier, cmd.startTime, cmd.endTime);

    const rows = events.map((e: any) => ({
      organization_id: cmd.organizationId,
      workspace_id: instance.workspaceId ?? "",
      instance_id: instance.id,
      db_instance_identifier: instance.dbInstanceIdentifier,
      source_type: e.SourceType ?? "db-instance",
      event_category: e.EventCategories?.[0] ?? "general",
      message: e.Message ?? "",
      timestamp: e.Date ?? new Date(),
    }));

    await this.ch.insertEvents(rows);
    return { ingested: rows.length };
  }
}

@CommandHandler(IngestSlowQueryLogCommand)
export class IngestSlowQueryLogHandler implements ICommandHandler<IngestSlowQueryLogCommand> {
  private readonly logger = new Logger(IngestSlowQueryLogHandler.name);
  constructor(
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly rdsApi: RdsApiService,
    private readonly ch: RdsMysqlClickHouseService,
  ) {}

  async execute(cmd: IngestSlowQueryLogCommand): Promise<{ ingested: number }> {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance) return { ingested: 0 };

    const cred = await this.credRepo.findById(instance.credentialId, cmd.organizationId);
    if (!cred) return { ingested: 0 };

    try {
      const result = await this.rdsApi.downloadLogFilePortion(cred, instance.dbInstanceIdentifier, "slowquery/mysql-slowquery.log");
      if (!result.LogFileData) return { ingested: 0 };

      const entries = this.rdsApi.parseSlowQueryLog(result.LogFileData);

      const rows = entries.map((e: any) => ({
        organization_id: cmd.organizationId,
        workspace_id: instance.workspaceId ?? "",
        instance_id: instance.id,
        db_instance_identifier: instance.dbInstanceIdentifier,
        query_digest: e.queryText?.substring(0, 64) ?? "",
        query_text: e.queryText ?? "",
        schema_name: null,
        user: e.user ?? null,
        source: "slow_query_log",
        exec_count: 1,
        total_latency_ms: e.queryTime * 1000,
        avg_latency_ms: e.queryTime * 1000,
        max_latency_ms: e.queryTime * 1000,
        rows_examined: e.rowsExamined ?? 0,
        rows_sent: e.rowsSent ?? 0,
        lock_time_ms: e.lockTime * 1000,
        full_scans: 0,
        tmp_tables: 0,
        tmp_disk_tables: 0,
        sort_merge_passes: 0,
        no_index_used: 0,
        timestamp: e.timestamp ?? new Date(),
      }));

      await this.ch.insertQueries(rows);
      return { ingested: rows.length };
    } catch (error: any) {
      this.logger.warn(`Slow query log fetch failed: ${error.message}`);
      return { ingested: 0 };
    }
  }
}

@CommandHandler(IngestAgentMetricsCommand)
export class IngestAgentMetricsHandler implements ICommandHandler<IngestAgentMetricsCommand> {
  private readonly logger = new Logger(IngestAgentMetricsHandler.name);
  constructor(
    private readonly ch: RdsMysqlClickHouseService,
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
  ) {}

  async execute(cmd: IngestAgentMetricsCommand): Promise<{ ingested: number }> {
    if (!(await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId))) {
      throw new NotFoundException(`RDS MySQL instance ${cmd.instanceId} not found`);
    }

    const p = cmd.payload;
    const ts = new Date();

    const metricRows: any[] = [];
    if (p.globalStatus) {
      for (const [key, value] of Object.entries(p.globalStatus)) {
        metricRows.push({
          organization_id: cmd.organizationId,
          workspace_id: "",
          instance_id: cmd.instanceId,
          db_instance_identifier: p.dbInstanceIdentifier ?? "",
          metric_name: key,
          source: "agent",
          value: Number(value),
          unit: "",
          dimensions: {},
          timestamp: ts,
        });
      }
    }

    const queryRows: any[] = [];
    if (p.queryDigests) {
      for (const q of p.queryDigests) {
        queryRows.push({
          organization_id: cmd.organizationId,
          workspace_id: "",
          instance_id: cmd.instanceId,
          db_instance_identifier: p.dbInstanceIdentifier ?? "",
          query_digest: q.digest ?? "",
          query_text: q.queryText ?? "",
          schema_name: q.schema ?? null,
          user: q.user ?? null,
          source: "agent_perf_schema",
          exec_count: q.execCount ?? 0,
          total_latency_ms: q.totalLatencyMs ?? 0,
          avg_latency_ms: q.avgLatencyMs ?? 0,
          max_latency_ms: q.maxLatencyMs ?? 0,
          rows_examined: q.rowsExamined ?? 0,
          rows_sent: q.rowsSent ?? 0,
          lock_time_ms: q.lockTimeMs ?? 0,
          full_scans: q.fullScans ?? 0,
          tmp_tables: q.tmpTables ?? 0,
          tmp_disk_tables: q.tmpDiskTables ?? 0,
          sort_merge_passes: q.sortMergePasses ?? 0,
          no_index_used: q.noIndexUsed ?? 0,
          timestamp: ts,
        });
      }
    }

    if (metricRows.length) await this.ch.insertMetrics(metricRows);
    if (queryRows.length) await this.ch.insertQueries(queryRows);

    return { ingested: metricRows.length + queryRows.length };
  }
}

// ── Query Handlers ───────────────────────────────────────────────────────

@QueryHandler(GetCredentialsQuery)
export class GetCredentialsHandler implements IQueryHandler<GetCredentialsQuery> {
  constructor(private readonly credRepo: TypeormAwsCredentialRepository) {}
  async execute(query: GetCredentialsQuery): Promise<any> {
    const result = await this.credRepo.findAll(query.organizationId, query.page, query.limit);
    return {
      items: result.items.map((c: any) => ({ ...c, encryptedSecretKey: undefined })),
      total: result.total,
    };
  }
}

@QueryHandler(GetCredentialByIdQuery)
export class GetCredentialByIdHandler implements IQueryHandler<GetCredentialByIdQuery> {
  constructor(private readonly credRepo: TypeormAwsCredentialRepository) {}
  async execute(query: GetCredentialByIdQuery): Promise<any> {
    const cred = await this.credRepo.findById(query.id, query.organizationId);
    if (!cred) throw new NotFoundException("Credential not found");
    return { ...cred, encryptedSecretKey: undefined };
  }
}

@QueryHandler(GetInstancesQuery)
export class GetInstancesHandler implements IQueryHandler<GetInstancesQuery> {
  constructor(private readonly instanceRepo: TypeormRdsMysqlInstanceRepository) {}
  async execute(query: GetInstancesQuery): Promise<any> {
    return this.instanceRepo.findAll(query.organizationId, { status: query.status, engine: query.engine }, query.page, query.limit);
  }
}

@QueryHandler(GetInstanceByIdQuery)
export class GetInstanceByIdHandler implements IQueryHandler<GetInstanceByIdQuery> {
  constructor(private readonly instanceRepo: TypeormRdsMysqlInstanceRepository) {}
  async execute(query: GetInstanceByIdQuery): Promise<any> {
    const instance = await this.instanceRepo.findById(query.id, query.organizationId);
    if (!instance) throw new NotFoundException("Instance not found");
    return instance;
  }
}

@QueryHandler(DiscoverInstancesQuery)
export class DiscoverInstancesHandler implements IQueryHandler<DiscoverInstancesQuery> {
  private readonly logger = new Logger(DiscoverInstancesHandler.name);
  constructor(
    private readonly credRepo: TypeormAwsCredentialRepository,
    private readonly instanceRepo: TypeormRdsMysqlInstanceRepository,
    private readonly rdsApi: RdsApiService,
  ) {}

  async execute(query: DiscoverInstancesQuery): Promise<any> {
    const cred = await this.credRepo.findById(query.credentialId, query.organizationId);
    if (!cred) throw new NotFoundException("Credential not found");

    const engineFilter = query.engineFilter || "mysql,mariadb";
    const allInstances = await this.rdsApi.describeInstances(cred, engineFilter);
    const registered = await this.instanceRepo.findAll(query.organizationId);
    const registeredIds = new Set(registered.items.map((i: any) => i.dbInstanceIdentifier));

    const candidates = allInstances
      .filter((i: any) => !registeredIds.has(i.DBInstanceIdentifier))
      .map((i: any) => ({
        dbInstanceIdentifier: i.DBInstanceIdentifier,
        engine: i.Engine,
        engineVersion: i.EngineVersion,
        dbInstanceClass: i.DBInstanceClass,
        dbStatus: i.DBInstanceStatus,
        endpoint: i.Endpoint?.Address,
        multiAz: i.MultiAZ,
        storageEncrypted: i.StorageEncrypted,
        allocatedStorage: i.AllocatedStorage,
      }));

    return { candidates, total: candidates.length };
  }
}

@QueryHandler(GetReplicasQuery)
export class GetReplicasHandler implements IQueryHandler<GetReplicasQuery> {
  constructor(private readonly instanceRepo: TypeormRdsMysqlInstanceRepository) {}
  async execute(query: GetReplicasQuery): Promise<any> {
    const instance = await this.instanceRepo.findById(query.instanceId, query.organizationId);
    if (!instance) throw new NotFoundException("Instance not found");
    const replicas = await this.instanceRepo.findReplicas(instance.dbInstanceIdentifier, query.organizationId);
    return { replicas };
  }
}

@QueryHandler(GetMetricsQuery)
export class GetMetricsHandler implements IQueryHandler<GetMetricsQuery> {
  constructor(private readonly ch: RdsMysqlClickHouseService) {}
  async execute(query: GetMetricsQuery): Promise<any> {
    return this.ch.queryMetrics(query.organizationId, query.instanceId, query.metricNames, query.start, query.end, query.step, query.source);
  }
}

@QueryHandler(GetQueriesQuery)
export class GetQueriesHandler implements IQueryHandler<GetQueriesQuery> {
  constructor(private readonly ch: RdsMysqlClickHouseService) {}
  async execute(query: GetQueriesQuery): Promise<any> {
    return this.ch.queryTopQueries(query.organizationId, query.instanceId, query.start, query.end, query.page, query.limit);
  }
}

@QueryHandler(GetSlowQueriesQuery)
export class GetSlowQueriesHandler implements IQueryHandler<GetSlowQueriesQuery> {
  constructor(private readonly ch: RdsMysqlClickHouseService) {}
  async execute(query: GetSlowQueriesQuery): Promise<any> {
    return this.ch.queryTopQueries(query.organizationId, query.instanceId, query.start, query.end, query.page, query.limit);
  }
}

@QueryHandler(GetEventsQuery)
export class GetEventsHandler implements IQueryHandler<GetEventsQuery> {
  constructor(private readonly ch: RdsMysqlClickHouseService) {}
  async execute(query: GetEventsQuery): Promise<any> {
    return this.ch.queryEvents(query.organizationId, query.instanceId, query.start, query.end, query.category, query.page, query.limit);
  }
}

@QueryHandler(GetPerformanceInsightsQuery)
export class GetPerformanceInsightsHandler implements IQueryHandler<GetPerformanceInsightsQuery> {
  constructor(private readonly ch: RdsMysqlClickHouseService) {}
  async execute(query: GetPerformanceInsightsQuery): Promise<any> {
    return this.ch.queryPiMetrics(query.organizationId, query.instanceId, query.start, query.end, query.dimensionGroup);
  }
}

@QueryHandler(GetOverviewQuery)
export class GetOverviewHandler implements IQueryHandler<GetOverviewQuery> {
  constructor(private readonly instanceRepo: TypeormRdsMysqlInstanceRepository) {}
  async execute(query: GetOverviewQuery): Promise<any> {
    const result = await this.instanceRepo.findAll(query.organizationId, undefined, 1, 1000);
    const instances = result.items;

    return {
      totalInstances: instances.length,
      healthyInstances: instances.filter((i: any) => i.dbStatus === "available").length,
      warningInstances: instances.filter((i: any) => i.dbStatus === "modifying" || i.dbStatus === "upgrading").length,
      criticalInstances: instances.filter((i: any) => i.dbStatus === "failed" || i.dbStatus === "incompatible-restore").length,
      mysqlInstances: instances.filter((i: any) => i.engine?.startsWith("mysql")).length,
      mariadbInstances: instances.filter((i: any) => i.engine?.startsWith("mariadb")).length,
      replicaInstances: instances.filter((i: any) => i.isReadReplica).length,
      totalStorage: instances.reduce((sum: number, i: any) => sum + (i.allocatedStorage ?? 0), 0),
    };
  }
}
