import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { IngestPerformanceInsightsCommand } from "../commands/ingest-performance-insights.command";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@CommandHandler(IngestPerformanceInsightsCommand)
export class IngestPerformanceInsightsHandler implements ICommandHandler<IngestPerformanceInsightsCommand> {
  private readonly logger = new Logger(IngestPerformanceInsightsHandler.name);

  constructor(
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(command: IngestPerformanceInsightsCommand): Promise<{ inserted: number }> {
    try {
      if (command.queries.length === 0) {
        return { inserted: 0 };
      }

      const now = new Date().toISOString();

      const records = command.queries.map((q) => ({
        timestamp: now,
        organization_id: command.organizationId,
        workspace_id: command.workspaceId,
        cluster_identifier: command.clusterIdentifier,
        instance_identifier: q.instanceIdentifier,
        sql_digest: q.sqlDigest,
        sql_text: q.sqlText,
        sql_tokenized: q.sqlTokenized,
        wait_event: q.waitEvent,
        wait_event_type: q.waitEventType,
        load_aas: q.loadAas,
        calls_per_second: q.callsPerSecond,
        avg_latency_ms: q.avgLatencyMs,
        rows_examined: q.rowsExamined,
        rows_sent: q.rowsSent,
        db_user: q.dbUser,
        client_host: q.clientHost,
      }));

      await this.chService.insertQueries(records);

      this.logger.log(
        `Ingested ${records.length} Performance Insights queries for cluster '${command.clusterIdentifier}'`,
      );

      return { inserted: records.length };
    } catch (error) {
      this.logger.error(
        `Failed to ingest Performance Insights for cluster '${command.clusterIdentifier}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
