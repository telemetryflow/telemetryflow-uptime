import { Controller, Post, Param, Body, UseGuards, HttpCode, HttpStatus, Request } from "@nestjs/common";
import { CommandBus } from "@nestjs/cqrs";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { IngestAgentMetricsCommand } from "../../application/commands";
import { IngestAgentMetricsDto } from "../../application/dto";
import { ApiKeyGuard, ApiKeyAuthenticatedRequest } from "@/modules/api-keys/guards/ApiKey.guard";

@ApiTags("DB Monitoring - AWS RDS MySQL Agent")
@Controller("db-monitoring/aws-rds-mysql")
export class AwsRdsMysqlAgentController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post("instances/:id/agent-metrics")
  @ApiOperation({ summary: 'Ingest agent-collected metrics for an AWS RDS MySQL instance' })
  @ApiResponse({ status: 200, description: 'Metrics ingested successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or missing API key' })
  @UseGuards(ApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  async ingestAgentMetrics(
    @Param("id") id: string,
    @Body() dto: IngestAgentMetricsDto,
    @Request() req: ApiKeyAuthenticatedRequest,
  ) {
    const organizationId = req.apiKey?.organizationId ?? "";
    return this.commandBus.execute(new IngestAgentMetricsCommand(id, organizationId, dto));
  }
}
