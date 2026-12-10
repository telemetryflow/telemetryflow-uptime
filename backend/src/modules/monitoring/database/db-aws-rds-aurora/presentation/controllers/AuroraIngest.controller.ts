import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from "@nestjs/common";
import { CommandBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { ApiKeyGuard } from "@/modules/api-keys/guards/ApiKey.guard";
import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import { IngestAuroraMetricsDto } from "../../application/dto/ingest-aurora-metrics.dto";
import { IngestAuroraMetricsCommand } from "../../application/commands/ingest-aurora-metrics.command";

@ApiTags("DB Monitoring - Aurora Ingest")
@Controller("db-monitoring/aurora/metrics/ingest")
export class AuroraIngestController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ingest Aurora metrics from the TFO agent', description: 'Push endpoint used by the TFO agent to submit Aurora cluster and instance metrics. Organization is resolved from the API key context and never trusted from the request body.' })
  @ApiResponse({ status: 200, description: 'Metrics ingested successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing API key' })
  @UseGuards(ApiKeyGuard)
  async ingestMetrics(@Body() dto: IngestAuroraMetricsDto, @Request() req: any) {
    // organizationId is resolved from the authenticated API key — never trust the request body
    const organizationId = resolveOrganizationId(req);
    const metrics = dto.metrics.map((m) => ({
      clusterIdentifier: m.cluster_identifier,
      instanceIdentifier: m.instance_identifier ?? "",
      metricName: m.metric_name,
      metricCategory: m.metric_category ?? "aurora",
      value: m.value,
      unit: m.unit ?? "None",
      dimensions: m.dimensions ?? {},
    }));
    return this.commandBus.execute(
      new IngestAuroraMetricsCommand(
        organizationId,
        // A workspace-bound key cannot write into another workspace.
        req?.apiKey?.workspaceId ?? dto.workspace_id ?? "",
        metrics,
      ),
    );
  }
}
