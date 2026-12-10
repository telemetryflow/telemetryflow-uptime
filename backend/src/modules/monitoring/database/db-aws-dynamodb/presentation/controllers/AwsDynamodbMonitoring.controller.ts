import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller, Get, Post, Query, Param, Body, Request, UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { QueryBus, CommandBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { GetDynamoDBTablesQuery } from '../../application/queries/GetDynamoDBTables.query';
import { GetDynamoDBTableDetailQuery } from '../../application/queries/GetDynamoDBTableDetail.query';
import { GetDynamoDBTableMetricsQuery } from '../../application/queries/GetDynamoDBTableMetrics.query';
import { GetDynamoDBIndexMetricsQuery } from '../../application/queries/GetDynamoDBIndexMetrics.query';
import { GetDynamoDBCapacityQuery } from '../../application/queries/GetDynamoDBCapacity.query';
import { GetDynamoDBAlertsQuery } from '../../application/queries/GetDynamoDBAlerts.query';
import { CreateDynamoDBAlertRuleCommand } from '../../application/commands/CreateDynamoDBAlertRule.command';

class CreateAlertDto {
  name: string;
  description?: string;
  ruleType: string;
  metricName: string;
  operator?: string;
  threshold: number;
  durationSeconds?: number;
  severity?: string;
  notificationChannels?: Record<string, unknown>[];
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
}

function getOrgId(req: any): string {
  return resolveOrganizationId(req);
}

@ApiTags('DB Monitoring - AWS DynamoDB')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('db-monitoring/aws-dynamodb')
export class AwsDynamodbMonitoringController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Get('health')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Health check',
    description: 'Returns the current health status of the AWS DynamoDB monitoring module.',
  })
  @ApiResponse({ status: 200, description: 'Module is healthy.' })
  async health() {
    return { status: 'ok', module: 'db-aws-dynamodb', timestamp: new Date().toISOString() };
  }

  @Get('tables')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'List DynamoDB tables',
    description: 'Returns a paginated list of monitored DynamoDB tables with optional filters for region, instance, and billing mode.',
  })
  @ApiQuery({ name: 'region', required: false, type: String, description: 'AWS region filter' })
  @ApiQuery({ name: 'instanceId', required: false, type: String, description: 'Filter by monitoring instance ID' })
  @ApiQuery({ name: 'billingMode', required: false, type: String, description: 'Filter by billing mode (PROVISIONED or PAY_PER_REQUEST)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number for pagination' })
  @ApiQuery({ name: 'pageSize', required: false, type: Number, description: 'Number of items per page' })
  @ApiResponse({ status: 200, description: 'Paginated list of DynamoDB tables.' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters.' })
  async listTables(
    @Request() req: any,
    @Query('region') region?: string,
    @Query('instanceId') instanceId?: string,
    @Query('billingMode') billingMode?: string,
    @Query('page') page?: number,
    @Query('pageSize') pageSize?: number,
  ) {
    return this.queryBus.execute(
      new GetDynamoDBTablesQuery(getOrgId(req), region, instanceId, billingMode, page ? Number(page) : undefined, pageSize ? Number(pageSize) : undefined),
    );
  }

  @Get('tables/:tableId')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Get DynamoDB table detail',
    description: 'Retrieves full details of a single DynamoDB table by its identifier.',
  })
  @ApiParam({ name: 'tableId', type: 'string', description: 'DynamoDB table identifier' })
  @ApiResponse({ status: 200, description: 'Table details.' })
  @ApiResponse({ status: 404, description: 'Table not found.' })
  async getTable(@Request() req: any, @Param('tableId') tableId: string) {
    return this.queryBus.execute(new GetDynamoDBTableDetailQuery(tableId, getOrgId(req)));
  }

  @Get('tables/:tableId/metrics')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Get DynamoDB table metrics',
    description: 'Retrieves time-series metric data for a specific DynamoDB table over a given time range.',
  })
  @ApiParam({ name: 'tableId', type: 'string', description: 'DynamoDB table identifier' })
  @ApiQuery({ name: 'metricNames', required: false, type: String, description: 'Comma-separated list of metric names' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'End time (ISO 8601)' })
  @ApiQuery({ name: 'step', required: false, type: Number, description: 'Aggregation step in seconds' })
  @ApiQuery({ name: 'rollup', required: false, enum: ['raw', '1m', '1h', '1d'], description: 'Rollup interval for aggregation' })
  @ApiResponse({ status: 200, description: 'Time-series table metric data.' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters.' })
  @ApiResponse({ status: 404, description: 'Table not found.' })
  async getTableMetrics(
    @Request() req: any,
    @Param('tableId') tableId: string,
    @Query('metricNames') metricNamesStr?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: number,
    @Query('rollup') rollup?: 'raw' | '1m' | '1h' | '1d',
  ) {
    const metricNames = metricNamesStr?.split(',').filter(Boolean) ?? [];
    const startTime = from ? new Date(from) : new Date(Date.now() - 3600000);
    const endTime = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetDynamoDBTableMetricsQuery(tableId, getOrgId(req), metricNames, startTime, endTime, step ? Number(step) : undefined, rollup),
    );
  }

  @Get('tables/:tableId/indexes')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Get DynamoDB index metrics',
    description: 'Retrieves index (GSI/LSI) usage metrics for a specific DynamoDB table.',
  })
  @ApiParam({ name: 'tableId', type: 'string', description: 'DynamoDB table identifier' })
  @ApiQuery({ name: 'indexName', required: false, type: String, description: 'Specific secondary index name' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'End time (ISO 8601)' })
  @ApiResponse({ status: 200, description: 'Index metrics data.' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters.' })
  @ApiResponse({ status: 404, description: 'Table or index not found.' })
  async getTableIndexes(
    @Request() req: any,
    @Param('tableId') tableId: string,
    @Query('indexName') indexName?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.queryBus.execute(
      new GetDynamoDBIndexMetricsQuery(
        tableId, getOrgId(req), indexName,
        from ? new Date(from) : undefined,
        to ? new Date(to) : undefined,
      ),
    );
  }

  @Get('tables/:tableId/capacity')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Get DynamoDB table capacity',
    description: 'Retrieves consumed and provisioned capacity metrics for a specific DynamoDB table.',
  })
  @ApiParam({ name: 'tableId', type: 'string', description: 'DynamoDB table identifier' })
  @ApiQuery({ name: 'from', required: false, type: String, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, type: String, description: 'End time (ISO 8601)' })
  @ApiResponse({ status: 200, description: 'Capacity metrics data.' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters.' })
  @ApiResponse({ status: 404, description: 'Table not found.' })
  async getTableCapacity(
    @Request() req: any,
    @Param('tableId') tableId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.queryBus.execute(
      new GetDynamoDBCapacityQuery(tableId, getOrgId(req), from ? new Date(from) : undefined, to ? new Date(to) : undefined),
    );
  }

  @Get('tables/:tableId/alerts')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Get DynamoDB table alerts',
    description: 'Retrieves active and historical alerts for a specific DynamoDB table.',
  })
  @ApiParam({ name: 'tableId', type: 'string', description: 'DynamoDB table identifier' })
  @ApiResponse({ status: 200, description: 'List of alerts for the table.' })
  @ApiResponse({ status: 404, description: 'Table not found.' })
  async getTableAlerts(@Request() req: any, @Param('tableId') tableId: string) {
    return this.queryBus.execute(new GetDynamoDBAlertsQuery(tableId, getOrgId(req)));
  }

  @Post('tables/:tableId/alerts')
  @RequirePermissions('monitoring:db-aws-dynamodb:write')
  @ApiOperation({
    summary: 'Create alert rule',
    description: 'Creates a new alerting rule for a specific DynamoDB table with a metric threshold condition.',
  })
  @ApiParam({ name: 'tableId', type: 'string', description: 'DynamoDB table identifier' })
  @ApiResponse({ status: 201, description: 'Alert rule created successfully.', type: CreateAlertDto })
  @ApiResponse({ status: 400, description: 'Validation error in request body.' })
  @ApiResponse({ status: 404, description: 'Table not found.' })
  async createAlert(@Request() req: any, @Param('tableId') tableId: string, @Body() body: CreateAlertDto) {
    return this.commandBus.execute(
      new CreateDynamoDBAlertRuleCommand(
        body.name,
        body.description,
        tableId,
        body.ruleType,
        body.metricName,
        body.operator ?? 'gt',
        body.threshold,
        body.durationSeconds ?? 300,
        body.severity ?? 'warning',
        body.notificationChannels ?? [],
        body.labels ?? {},
        body.annotations ?? {},
        getOrgId(req),
        req.user?.workspaceId,
        req.user?.tenantId,
      ),
    );
  }

  @Get('overview')
  @RequirePermissions('monitoring:db-aws-dynamodb:read')
  @ApiOperation({
    summary: 'Get DynamoDB overview stats',
    description: 'Retrieves a high-level overview of all DynamoDB tables in the organization, including total table count.',
  })
  @ApiResponse({ status: 200, description: 'Overview statistics.' })
  async getOverview(@Request() req: any) {
    const orgId = getOrgId(req);
    const tables = await this.queryBus.execute(new GetDynamoDBTablesQuery(orgId, undefined, undefined, undefined, 1, 1000));
    return {
      totalTables: tables.total ?? 0,
      organizationId: orgId,
    };
  }
}
