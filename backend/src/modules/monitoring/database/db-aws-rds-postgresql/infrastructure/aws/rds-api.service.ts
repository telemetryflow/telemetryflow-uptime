import { Injectable, Logger } from "@nestjs/common";
import { AwsClientFactory, AwsCredentialConfig } from "./aws-client.factory";
import { RateLimiterService } from "./rate-limiter.service";
import {
  DescribeDBInstancesCommand,
  DescribeDBInstancesCommandOutput,
  DBInstance,
} from "@aws-sdk/client-rds";
import {
  DescribeDBLogFilesCommand,
  DownloadDBLogFilePortionCommand,
  DescribeEventsCommand,
} from "@aws-sdk/client-rds";

export interface RDSInstanceSummary {
  dbInstanceIdentifier: string;
  dbInstanceArn: string;
  engine: string;
  engineVersion: string;
  dbInstanceClass: string;
  dbInstanceStatus: string;
  allocatedStorage: number;
  storageType: string;
  storageEncrypted: boolean;
  multiAZ: boolean;
  availabilityZone: string;
  dbSubnetGroupName?: string;
  vpcSecurityGroups: Array<{ vpcSecurityGroupId: string; status: string }>;
  dbParameterGroups: Array<{ dbParameterGroupName: string; parameterApplyStatus: string }>;
  endpoint?: {
    address: string;
    port: number;
    hostedZoneId?: string;
  };
  instanceCreateTime?: Date;
  backupRetentionPeriod: number;
  preferredBackupWindow?: string;
  preferredMaintenanceWindow?: string;
  autoMinorVersionUpgrade: boolean;
  readReplicaSourceDBInstanceIdentifier?: string;
  readReplicaDBInstanceIdentifiers: string[];
  enabledCloudwatchLogsExports: string[];
  performanceInsightsEnabled: boolean;
  performanceInsightsRetentionPeriod?: number;
  deletionProtection: boolean;
  maxAllocatedStorage?: number;
  storageThroughput?: number;
  tags: Array<{ key: string; value: string }>;
}

export interface LogFileInfo {
  logFileName: string;
  lastWritten: Date;
  size: number;
}

export interface LogFileContent {
  logFileData: string;
  marker?: string;
  additionalDataPending: boolean;
}

export interface ParsedPostgresLogEntry {
  timestamp: string;
  logLevel: string;
  pid: number;
  database?: string;
  user?: string;
  remoteHost?: string;
  message: string;
  detail?: string;
  hint?: string;
  query?: string;
  durationMs?: number;
}

@Injectable()
export class RdsApiService {
  private readonly logger = new Logger(RdsApiService.name);

  constructor(
    private readonly clientFactory: AwsClientFactory,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  /**
   * Describe all RDS instances, optionally filtering for PostgreSQL engine.
   */
  async describeInstances(
    credentialConfig: AwsCredentialConfig,
    filters?: {
      engine?: string;
      dbInstanceIdentifier?: string;
    },
  ): Promise<RDSInstanceSummary[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getRDSClient(credentialConfig);
    const instances: RDSInstanceSummary[] = [];
    let marker: string | undefined;

    do {
      const params: Record<string, string | undefined> = {};
      if (marker) params.Marker = marker;
      if (filters?.dbInstanceIdentifier) {
        params.DBInstanceIdentifier = filters.dbInstanceIdentifier;
      }

      const result: DescribeDBInstancesCommandOutput = await client.send(
        new DescribeDBInstancesCommand(params),
      );

      const rawInstances = result.DBInstances ?? [];
      for (const db of rawInstances) {
        // Filter by engine if specified
        if (filters?.engine && !db.Engine?.startsWith(filters.engine)) {
          continue;
        }

        // Default filter: only PostgreSQL instances
        if (!filters?.engine && !db.Engine?.startsWith("postgres")) {
          continue;
        }

        instances.push(this.mapInstanceToSummary(db));
      }

      marker = result.Marker;
    } while (marker);

    return instances;
  }

  /**
   * Get details for a specific RDS instance.
   */
  async describeInstance(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
  ): Promise<RDSInstanceSummary | null> {
    const results = await this.describeInstances(credentialConfig, {
      dbInstanceIdentifier: instanceIdentifier,
      engine: "postgres",
    });
    return results.length > 0 ? results[0] : null;
  }

  /**
   * List available PostgreSQL log files for an instance.
   */
  async listLogFiles(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
  ): Promise<LogFileInfo[]> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getRDSClient(credentialConfig);
    const logFiles: LogFileInfo[] = [];
    let marker: string | undefined;

    do {
      const result = await client.send(
        new DescribeDBLogFilesCommand({
          DBInstanceIdentifier: instanceIdentifier,
          Marker: marker,
        }),
      );

      for (const log of result.DescribeDBLogFiles ?? []) {
        logFiles.push({
          logFileName: log.LogFileName ?? "",
          lastWritten: log.LastWritten ? new Date(Number(log.LastWritten)) : new Date(0),
          size: log.Size ?? 0,
        });
      }

      marker = result.Marker;
    } while (marker);

    // Filter for PostgreSQL log files only
    return logFiles.filter(
      (f) =>
        f.logFileName.includes("postgresql") ||
        f.logFileName.includes("error/postgresql"),
    );
  }

  /**
   * Download a portion of a PostgreSQL log file.
   */
  async downloadLogFile(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    logFileName: string,
    marker?: string,
  ): Promise<LogFileContent> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getRDSClient(credentialConfig);

    const result = await client.send(
      new DownloadDBLogFilePortionCommand({
        DBInstanceIdentifier: instanceIdentifier,
        LogFileName: logFileName,
        Marker: marker,
      }),
    );

    return {
      logFileData: result.LogFileData ?? "",
      marker: result.Marker ?? undefined,
      additionalDataPending: result.AdditionalDataPending ?? false,
    };
  }

  /**
   * Download the full log file content by paginating through all portions.
   */
  async downloadFullLogFile(
    credentialConfig: AwsCredentialConfig,
    instanceIdentifier: string,
    logFileName: string,
  ): Promise<string> {
    let fullContent = "";
    let marker: string | undefined;
    let hasMore = true;

    while (hasMore) {
      const portion = await this.downloadLogFile(
        credentialConfig,
        instanceIdentifier,
        logFileName,
        marker,
      );
      fullContent += portion.logFileData;
      marker = portion.marker;
      hasMore = portion.additionalDataPending;
    }

    return fullContent;
  }

  /**
   * Parse a raw PostgreSQL log line into a structured entry.
   *
   * PostgreSQL log format (RDS default):
   * `2024-01-15 10:30:45 UTC:127.0.0.1(54321):myuser@mydb:[12345]:LOG:  message text`
   */
  parsePostgresLog(rawLog: string): ParsedPostgresLogEntry[] {
    const lines = rawLog.split("\n");
    const entries: ParsedPostgresLogEntry[] = [];

    let currentEntry: ParsedPostgresLogEntry | null = null;

    for (const line of lines) {
      if (!line.trim()) continue;

      // Match RDS PostgreSQL log header pattern
      const headerMatch = line.match(
        /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} \w+):([^:]*):(\w+)@(\w+):\[?(\d+)\]?:\s*(\w+):\s*(.*)/,
      );

      if (headerMatch) {
        // New log entry
        if (currentEntry) {
          entries.push(currentEntry);
        }

        currentEntry = {
          timestamp: headerMatch[1],
          remoteHost: headerMatch[2] || undefined,
          user: headerMatch[3] || undefined,
          database: headerMatch[4] || undefined,
          pid: parseInt(headerMatch[5], 10),
          logLevel: headerMatch[6],
          message: headerMatch[7],
        };

        // Extract duration from message
        const durationMatch = currentEntry.message.match(/duration:\s*([\d.]+)\s*ms/);
        if (durationMatch) {
          currentEntry.durationMs = parseFloat(durationMatch[1]);
        }

        // Extract query text
        const queryMatch = currentEntry.message.match(/statement:\s*(.*)/);
        if (queryMatch) {
          currentEntry.query = queryMatch[1];
        }
      } else if (currentEntry) {
        // Continuation line
        const trimmedLine = line.trim();
        if (trimmedLine.startsWith("DETAIL:")) {
          currentEntry.detail = trimmedLine.substring(7).trim();
        } else if (trimmedLine.startsWith("HINT:")) {
          currentEntry.hint = trimmedLine.substring(5).trim();
        } else if (trimmedLine.startsWith("QUERY:")) {
          currentEntry.query = trimmedLine.substring(6).trim();
        } else {
          currentEntry.message += "\n" + line;
        }
      }
    }

    if (currentEntry) {
      entries.push(currentEntry);
    }

    return entries;
  }

  async describeEvents(
    credentialConfig: import("./aws-client.factory").AwsCredentialConfig,
    instanceIdentifier: string,
    startTime: Date,
    endTime: Date,
  ): Promise<Array<{ timestamp: string; message: string; sourceType: string }>> {
    const accountKey = `${credentialConfig.region}:${credentialConfig.accessKeyId ?? "default"}`;
    await this.rateLimiter.acquireToken(accountKey);

    const client = await this.clientFactory.getRDSClient(credentialConfig);

    const result = await client.send(
      new DescribeEventsCommand({
        SourceType: "db-instance",
        SourceIdentifier: instanceIdentifier,
        StartTime: startTime,
        EndTime: endTime,
      }),
    );

    return (result.Events ?? []).map((event) => ({
      timestamp: event.Date?.toISOString() ?? new Date().toISOString(),
      message: event.Message ?? "",
      sourceType: event.SourceType ?? "",
    }));
  }

  private mapInstanceToSummary(db: DBInstance): RDSInstanceSummary {
    return {
      dbInstanceIdentifier: db.DBInstanceIdentifier ?? "",
      dbInstanceArn: db.DBInstanceArn ?? "",
      engine: db.Engine ?? "",
      engineVersion: db.EngineVersion ?? "",
      dbInstanceClass: db.DBInstanceClass ?? "",
      dbInstanceStatus: db.DBInstanceStatus ?? "",
      allocatedStorage: db.AllocatedStorage ?? 0,
      storageType: db.StorageType ?? "",
      storageEncrypted: db.StorageEncrypted ?? false,
      multiAZ: db.MultiAZ ?? false,
      availabilityZone: db.AvailabilityZone ?? "",
      dbSubnetGroupName: db.DBSubnetGroup?.DBSubnetGroupName,
      vpcSecurityGroups:
        db.VpcSecurityGroups?.map((sg) => ({
          vpcSecurityGroupId: sg.VpcSecurityGroupId ?? "",
          status: sg.Status ?? "",
        })) ?? [],
      dbParameterGroups:
        db.DBParameterGroups?.map((pg) => ({
          dbParameterGroupName: pg.DBParameterGroupName ?? "",
          parameterApplyStatus: pg.ParameterApplyStatus ?? "",
        })) ?? [],
      endpoint: db.Endpoint
        ? {
            address: db.Endpoint.Address ?? "",
            port: db.Endpoint.Port ?? 5432,
            hostedZoneId: db.Endpoint.HostedZoneId ?? undefined,
          }
        : undefined,
      instanceCreateTime: db.InstanceCreateTime,
      backupRetentionPeriod: db.BackupRetentionPeriod ?? 0,
      preferredBackupWindow: db.PreferredBackupWindow ?? undefined,
      preferredMaintenanceWindow: db.PreferredMaintenanceWindow ?? undefined,
      autoMinorVersionUpgrade: db.AutoMinorVersionUpgrade ?? false,
      readReplicaSourceDBInstanceIdentifier:
        db.ReadReplicaSourceDBInstanceIdentifier ?? undefined,
      readReplicaDBInstanceIdentifiers:
        db.ReadReplicaDBInstanceIdentifiers ?? [],
      enabledCloudwatchLogsExports:
        db.EnabledCloudwatchLogsExports ?? [],
      performanceInsightsEnabled: db.PerformanceInsightsEnabled ?? false,
      performanceInsightsRetentionPeriod:
        db.PerformanceInsightsRetentionPeriod ?? undefined,
      deletionProtection: db.DeletionProtection ?? false,
      maxAllocatedStorage: db.MaxAllocatedStorage ?? undefined,
      storageThroughput: db.StorageThroughput ?? undefined,
      tags:
        db.TagList?.map((tag) => ({
          key: tag.Key ?? "",
          value: tag.Value ?? "",
        })) ?? [],
    };
  }
}
