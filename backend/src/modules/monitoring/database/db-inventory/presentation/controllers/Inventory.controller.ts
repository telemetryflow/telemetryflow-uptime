import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller, Get, Post, Patch, Put, Delete,
  Param, Query, Body, ParseUUIDPipe, HttpCode, HttpStatus,
  UseGuards, Request,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { RegisterInstanceCommand } from '../../application/commands/RegisterInstance.command';
import { UpdateInstanceCommand } from '../../application/commands/UpdateInstance.command';
import { DeregisterInstanceCommand } from '../../application/commands/DeregisterInstance.command';
import { TestConnectionCommand } from '../../application/commands/TestConnection.command';
import { TestConnectionAdHocCommand } from '../../application/commands/TestConnectionAdHoc.command';
import { AgentRegisterInstanceCommand } from '../../application/commands/AgentRegisterInstance.command';
import { AgentSyncInstanceCommand } from '../../application/commands/AgentSyncInstance.command';
import { UpdateInstanceStatusCommand } from '../../application/commands/UpdateInstanceStatus.command';
import { BulkOperateInstancesCommand } from '../../application/commands/BulkOperateInstances.command';
import { ManageTagsCommand } from '../../application/commands/ManageTags.command';
import { CreateMonitoringRuleCommand } from '../../application/commands/CreateMonitoringRule.command';
import { UpdateMonitoringRuleCommand } from '../../application/commands/UpdateMonitoringRule.command';
import { DeleteMonitoringRuleCommand } from '../../application/commands/DeleteMonitoringRule.command';
import { GetInstanceQuery } from '../../application/queries/GetInstance.query';
import { ListInstancesQuery } from '../../application/queries/ListInstances.query';
import { GetFleetStatsQuery, GetFleetStatsByTypeQuery, GetFleetStatsByProviderQuery, GetFleetStatsByStatusQuery } from '../../application/queries/GetFleetStats.query';
import { GetSupportedTypesQuery, GetSupportedProvidersQuery } from '../../application/queries/GetSupportedTypes.query';
import { ListMonitoringRulesQuery, GetMonitoringRuleQuery, GetInstanceTagsQuery, GetInstanceRulesQuery } from '../../application/queries/ListMonitoringRules.query';
import {
  RegisterInstanceDto,
  UpdateInstanceDto,
  ListInstancesQueryDto,
  TestConnectionAdHocDto,
  AgentRegisterDto,
  AgentSyncDto,
  UpdateStatusDto,
  BulkOperationDto,
  ManageTagsDto,
  CreateMonitoringRuleDto,
  UpdateMonitoringRuleDto,
} from '../dto/request.dto';

@ApiTags("DB Monitoring — Inventory")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('db-monitoring/inventory')
export class InventoryController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get('types')
  @ApiOperation({ summary: 'List supported database types' })
  @ApiResponse({ status: 200, description: 'Supported database types' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getSupportedTypes() {
    return this.queryBus.execute(new GetSupportedTypesQuery());
  }

  @Get('providers')
  @ApiOperation({ summary: 'List supported database cloud providers' })
  @ApiResponse({ status: 200, description: 'Supported providers' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getSupportedProviders() {
    return this.queryBus.execute(new GetSupportedProvidersQuery());
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get fleet-wide database inventory statistics' })
  @ApiResponse({ status: 200, description: 'Inventory statistics' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getStats(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsQuery(orgId));
  }

  @Get('stats/by-type')
  @ApiOperation({ summary: 'Get inventory statistics grouped by database type' })
  @ApiResponse({ status: 200, description: 'Stats by type' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getStatsByType(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsByTypeQuery(orgId));
  }

  @Get('stats/by-provider')
  @ApiOperation({ summary: 'Get inventory statistics grouped by cloud provider' })
  @ApiResponse({ status: 200, description: 'Stats by provider' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getStatsByProvider(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsByProviderQuery(orgId));
  }

  @Get('stats/by-status')
  @ApiOperation({ summary: 'Get inventory statistics grouped by connection status' })
  @ApiResponse({ status: 200, description: 'Stats by status' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getStatsByStatus(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsByStatusQuery(orgId));
  }

  @Get('instances')
  @ApiOperation({ summary: 'List all registered database instances' })
  @ApiResponse({ status: 200, description: 'Paginated list of database instances' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  listInstances(@Request() req: any, @Query() query: ListInstancesQueryDto) {
    const orgId = resolveOrganizationId(req);
    const typeFilter = query.type ? query.type.split(',') : undefined;
    const providerFilter = query.provider ? query.provider.split(',') : undefined;
    const statusFilter = query.status ? query.status.split(',') : undefined;
    return this.queryBus.execute(
      new ListInstancesQuery(orgId, query.page, query.page_size, query.sort_by, query.sort_dir as any, {
        type: typeFilter,
        provider: providerFilter,
        status: statusFilter,
        environment: query.environment,
        search: query.search,
      }),
    );
  }

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new database instance for monitoring' })
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  registerInstance(@Request() req: any, @Body() dto: RegisterInstanceDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new RegisterInstanceCommand(
        dto.type, dto.name, dto.host, dto.port, orgId,
        dto.database_name, dto.provider, dto.environment, dto.region, dto.display_name,
        dto.connection_config, dto.collection_config, dto.tags,
      ),
    );
  }

  @Post('instances/test-connection')
  @ApiOperation({ summary: 'Test a database connection ad-hoc without registering' })
  @ApiResponse({ status: 200, description: 'Connection test result' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  testConnectionAdHoc(@Body() dto: TestConnectionAdHocDto) {
    return this.commandBus.execute(new TestConnectionAdHocCommand(dto.type, dto.connection_config));
  }

  @Post('instances/agent-register')
  @ApiOperation({ summary: 'Register a database instance via TFO agent discovery' })
  @ApiResponse({ status: 200, description: 'Instance registered from agent' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  agentRegister(@Request() req: any, @Body() dto: AgentRegisterDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new AgentRegisterInstanceCommand(
        dto.type, dto.host, dto.port, orgId, dto.agent_id,
        dto.database_name, dto.version, dto.provider, dto.metadata, dto.tags,
      ),
    );
  }

  @Post('instances/bulk')
  @ApiOperation({ summary: 'Perform bulk operations on multiple database instances' })
  @ApiResponse({ status: 200, description: 'Bulk operation result' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  bulkOperate(@Request() req: any, @Body() dto: BulkOperationDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new BulkOperateInstancesCommand(dto.operation, dto.instance_ids, orgId, dto.payload),
    );
  }

  @Get('instances/:id')
  @ApiOperation({ summary: 'Get a database instance by ID' })
  @ApiResponse({ status: 200, description: 'Database instance details' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getInstance(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetInstanceQuery(id, orgId));
  }

  @Patch('instances/:id')
  @ApiOperation({ summary: 'Update a database instance configuration' })
  @ApiResponse({ status: 200, description: 'Instance updated' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  updateInstance(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInstanceDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new UpdateInstanceCommand(id, orgId, dto.name, dto.display_name, dto.host, dto.port, dto.database_name, dto.provider, dto.environment, dto.region, dto.connection_config, dto.collection_config),
    );
  }

  @Delete('instances/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister a database instance from monitoring' })
  @ApiResponse({ status: 204, description: 'Instance removed' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:delete")
  deleteInstance(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new DeregisterInstanceCommand(id, orgId));
  }

  @Post('instances/:id/test')
  @ApiOperation({ summary: 'Test connection for a registered database instance' })
  @ApiResponse({ status: 200, description: 'Connection test result' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  testConnection(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new TestConnectionCommand(id, orgId));
  }

  @Post('instances/:id/sync')
  @ApiOperation({ summary: 'Sync agent metadata for a database instance' })
  @ApiResponse({ status: 200, description: 'Instance synced' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  agentSync(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AgentSyncDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new AgentSyncInstanceCommand(id, orgId, dto.version, dto.metadata, dto.status, dto.error_message),
    );
  }

  @Get('instances/:id/qan-status')
  @ApiOperation({ summary: 'Get Query Analytics (QAN) status for a database instance' })
  @ApiResponse({ status: 200, description: 'QAN status and configuration' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  async checkQanStatus(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const orgId = resolveOrganizationId(req);
    const instance: any = await this.queryBus.execute(new GetInstanceQuery(id, orgId));
    const cfg = instance.collectionConfig ?? {};
    return {
      instanceId: id,
      instanceName: instance.name,
      type: instance.type,
      qanEnabled: !!cfg.queryAnalyticsEnabled,
      collectionIntervalSeconds: cfg.collectionIntervalSeconds ?? 30,
      schemaMonitoringEnabled: !!cfg.schemaMonitoringEnabled,
      includeDatabases: cfg.includeDatabases ?? [],
      excludeDatabases: cfg.excludeDatabases ?? [],
      typeSpecificToggles: cfg.typeSpecificToggles ?? {},
      status: instance.status,
      version: instance.version,
    };
  }

  @Post('instances/:id/qan-setup')
  @ApiOperation({ summary: 'Enable or reconfigure QAN for a database instance' })
  @ApiResponse({ status: 200, description: 'QAN enabled or reconfigured' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  async setupQan(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('force') force?: boolean,
  ) {
    const orgId = resolveOrganizationId(req);
    const instance: any = await this.queryBus.execute(new GetInstanceQuery(id, orgId));
    const currentCfg = instance.collectionConfig ?? {};
    if (currentCfg.queryAnalyticsEnabled && !force) {
      return {
        instanceId: id,
        qanEnabled: true,
        message: 'QAN is already enabled. Use force=true to reconfigure.',
      };
    }
    const mergedConfig = {
      ...currentCfg,
      queryAnalyticsEnabled: true,
      collectionIntervalSeconds: currentCfg.collectionIntervalSeconds ?? 30,
    };
    await this.commandBus.execute(
      new UpdateInstanceCommand(id, orgId, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, mergedConfig),
    );
    return {
      instanceId: id,
      qanEnabled: true,
      message: 'QAN has been enabled successfully.',
    };
  }

  @Put('instances/:id/status')
  @ApiOperation({ summary: 'Update the monitoring status of a database instance' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  updateStatus(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new UpdateInstanceStatusCommand(id, orgId, dto.status, dto.maintenance_until ? new Date(dto.maintenance_until) : undefined),
    );
  }

  @Get('instances/:id/tags')
  @ApiOperation({ summary: 'Get tags for a database instance' })
  @ApiResponse({ status: 200, description: 'Instance tags' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getInstanceTags(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetInstanceTagsQuery(id, orgId));
  }

  @Put('instances/:id/tags')
  @ApiOperation({ summary: 'Replace all tags on a database instance' })
  @ApiResponse({ status: 200, description: 'Tags replaced' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  replaceTags(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ManageTagsDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new ManageTagsCommand(id, orgId, 'replace', dto.tags));
  }

  @Patch('instances/:id/tags')
  @ApiOperation({ summary: 'Merge tags into a database instance' })
  @ApiResponse({ status: 200, description: 'Tags merged' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  mergeTags(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ManageTagsDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new ManageTagsCommand(id, orgId, 'merge', dto.tags));
  }

  @Delete('instances/:id/tags/:key')
  @ApiOperation({ summary: 'Delete a specific tag from a database instance' })
  @ApiResponse({ status: 200, description: 'Tag deleted' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:delete")
  deleteTag(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('key') key: string,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new ManageTagsCommand(id, orgId, 'delete_key', undefined, key));
  }

  @Get('instances/:id/rules')
  @ApiOperation({ summary: 'List monitoring rules for a database instance' })
  @ApiResponse({ status: 200, description: 'Monitoring rules' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getInstanceRules(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetInstanceRulesQuery(id, orgId));
  }

  @Post('instances/:id/rules')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a monitoring rule for a database instance' })
  @ApiResponse({ status: 201, description: 'Rule created' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  createRule(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateMonitoringRuleDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new CreateMonitoringRuleCommand(
        id, orgId, dto.metric_name, dto.operator, dto.threshold,
        dto.duration_seconds, dto.severity, dto.notification_channel_ids, dto.cooldown_seconds, dto.description,
      ),
    );
  }

  @Get('rules')
  @ApiOperation({ summary: 'List all monitoring rules for the organization' })
  @ApiResponse({ status: 200, description: 'Paginated list of monitoring rules' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  listRules(@Request() req: any, @Query() q: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new ListMonitoringRulesQuery(orgId, q.page, q.page_size));
  }

  @Get('rules/:id')
  @ApiOperation({ summary: 'Get a monitoring rule by ID' })
  @ApiResponse({ status: 200, description: 'Monitoring rule details' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:read")
  getRule(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetMonitoringRuleQuery(id, orgId));
  }

  @Patch('rules/:id')
  @ApiOperation({ summary: 'Update a monitoring rule' })
  @ApiResponse({ status: 200, description: 'Rule updated' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:write")
  updateRule(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMonitoringRuleDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new UpdateMonitoringRuleCommand(
        id, orgId, dto.metric_name, dto.operator, dto.threshold,
        dto.duration_seconds, dto.severity, dto.enabled, dto.notification_channel_ids, dto.cooldown_seconds, dto.description,
      ),
    );
  }

  @Delete('rules/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a monitoring rule' })
  @ApiResponse({ status: 204, description: 'Rule deleted' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-inventory:delete")
  deleteRule(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new DeleteMonitoringRuleCommand(id, orgId));
  }
}
