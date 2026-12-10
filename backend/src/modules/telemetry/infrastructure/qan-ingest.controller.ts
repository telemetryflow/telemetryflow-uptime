import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
  UseGuards,
  Req,
  BadRequestException,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { Request } from "express";
import { ClickHouseService, QANMetricRecord } from "@/shared/clickhouse/clickhouse.service";
import { TfoApiKeyGuard } from "@/modules/monitoring/agent/presentation/guards/TfoApiKey.guard";
import { getDefaultOrgId } from "@/shared/utils/org-resolver";

interface QANMetricsBucketDTO {
  agent_type: string;
  query_id: string;
  fingerprint: string;
  example?: string;
  example_truncated?: boolean;
  tables?: string[];
  period_start_unix_secs: number;
  period_length_secs: number;
  database?: string;
  schema?: string;
  username?: string;
  client_host?: string;
  num_queries: number;
  m_query_time_cnt: number;
  m_query_time_sum: number;
  m_query_time_min: number;
  m_query_time_max: number;
  m_query_time_p99: number;
  num_queries_with_warnings?: number;
  num_queries_with_errors?: number;
  labels?: Record<string, string>;
  postgresql?: Record<string, unknown>;
  mysql?: Record<string, unknown>;
  mongodb?: Record<string, unknown>;
  mssql?: Record<string, unknown>;
  cockroachdb?: Record<string, unknown>;
}

interface CollectRequestDTO {
  agent_id: string;
  metrics_bucket: QANMetricsBucketDTO[];
}

interface CollectResponseDTO {
  accepted: number;
  rejected: number;
  errors?: string[];
}

interface AuthenticatedRequest extends Request {
  apiKey: {
    id: string;
    organizationId: string;
    workspaceId?: string;
  };
}

/**
 * QAN Ingestion Controller
 *
 * Receives Query Analytics data from TFO-Agent QAN collectors.
 *
 * Data flow:
 *   TFO-Agent (pg_stat_statements / performance_schema / MongoDB profiler)
 *     → delta computation (agent-side)
 *     → POST /api/v2/qan/collect (this controller)
 *     → ClickHouse qan_metrics table
 *
 * Authentication: TfoApiKeyGuard scans for tfs_/tfk_ API key in headers.
 * The agent sends X-API-Key-Secret: tfs_... which the guard discovers via
 * its all-headers scan.
 *
 * Route: POST qan/collect (under global prefix api/v2 → /api/v2/qan/collect)
 */
/**
 * Hard cap on the number of QAN buckets accepted in a single collect request.
 * Prevents a valid-key agent from amplifying a single POST into a
 * hundreds-of-thousands-row ClickHouse bulk insert (memory pressure / DoS).
 */
const MAX_QAN_BUCKETS = 10_000;

@ApiTags('qan')
@Controller()
export class QanIngestController {
  private readonly logger = new Logger("QanIngest");

  constructor(private readonly clickhouse: ClickHouseService) {}

  @Post("qan/collect")
  @HttpCode(HttpStatus.OK)
  @UseGuards(TfoApiKeyGuard)
  @ApiOperation({ summary: 'Ingest QAN metrics from TFO-Agent' })
  @ApiResponse({ status: 200, description: 'QAN metrics accepted' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async collect(
    @Body() body: CollectRequestDTO,
    @Req() req: AuthenticatedRequest,
  ): Promise<CollectResponseDTO> {
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    const workspaceId = req.apiKey?.workspaceId || "";
    const agentId = body.agent_id || "unknown";

    if (!body.metrics_bucket || body.metrics_bucket.length === 0) {
      return { accepted: 0, rejected: 0 };
    }

    if (body.metrics_bucket.length > MAX_QAN_BUCKETS) {
      throw new BadRequestException(
        `metrics_bucket exceeds the maximum of ${MAX_QAN_BUCKETS} records per request`,
      );
    }

    const records: QANMetricRecord[] = [];
    const errors: string[] = [];

    for (const bucket of body.metrics_bucket) {
      try {
        const dbSpecific: Record<string, unknown> = {};
        if (bucket.postgresql) Object.assign(dbSpecific, bucket.postgresql);
        if (bucket.mysql) Object.assign(dbSpecific, bucket.mysql);
        if (bucket.mongodb) Object.assign(dbSpecific, bucket.mongodb);
        if (bucket.mssql) Object.assign(dbSpecific, bucket.mssql);
        if (bucket.cockroachdb) Object.assign(dbSpecific, bucket.cockroachdb);

        records.push({
          // ClickHouse DateTime64(3) JSONEachRow expects 'YYYY-MM-DD HH:MM:SS.mmm'
          // — the ISO-8601 T/Z form fails to parse ("expected '"' before 'Z'").
          period_start: new Date(
            (bucket.period_start_unix_secs || 0) * 1000,
          )
            .toISOString()
            .replace("T", " ")
            .replace("Z", ""),
          period_length_secs: bucket.period_length_secs || 0,
          agent_id: agentId,
          agent_type: bucket.agent_type || "unknown",
          query_id: bucket.query_id || "",
          fingerprint: bucket.fingerprint || "",
          example: bucket.example || "",
          example_truncated: bucket.example_truncated ? 1 : 0,
          tables: bucket.tables || [],
          database_name: bucket.database || "",
          schema_name: bucket.schema || "",
          username: bucket.username || "",
          client_host: bucket.client_host || "",
          num_queries: bucket.num_queries || 0,
          m_query_time_cnt: bucket.m_query_time_cnt || 0,
          m_query_time_sum: bucket.m_query_time_sum || 0,
          m_query_time_min: bucket.m_query_time_min || 0,
          m_query_time_max: bucket.m_query_time_max || 0,
          m_query_time_p99: bucket.m_query_time_p99 || 0,
          num_queries_with_warnings: bucket.num_queries_with_warnings || 0,
          num_queries_with_errors: bucket.num_queries_with_errors || 0,
          db_specific: JSON.stringify(dbSpecific),
          labels: bucket.labels || {},
          organization_id: organizationId,
          workspace_id: workspaceId,
        });
      } catch (err) {
        errors.push(
          `Failed to parse bucket for query_id=${bucket.query_id}: ${err.message}`,
        );
      }
    }

    let accepted = 0;
    let rejected = errors.length;

    if (records.length > 0) {
      try {
        await this.clickhouse.insertQANMetrics(records);
        accepted = records.length;
        this.logger.debug(
          `QAN ingest: agent=${agentId} accepted=${accepted} rejected=${rejected}`,
        );
      } catch (err) {
        this.logger.error(
          `QAN ClickHouse insert failed: ${err.message}`,
          err.stack,
        );
        // Return a generic error code — raw ClickHouse errors leak table/column
        // names, server version, and query fragments. Detail is logged above.
        return {
          accepted: 0,
          rejected: records.length,
          errors: ["INGEST_FAILED"],
        };
      }
    }

    return { accepted, rejected, errors: errors.length > 0 ? errors : undefined };
  }
}
