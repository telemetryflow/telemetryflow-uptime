import { resolveOrganizationId } from '@/shared/utils/org-resolver';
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

import { RegisterDeviceCommand } from '../../application/commands/RegisterDevice.command';
import { UpdateDeviceCommand } from '../../application/commands/UpdateDevice.command';
import { DeregisterDeviceCommand } from '../../application/commands/DeregisterDevice.command';
import { UpdateDeviceStatusCommand } from '../../application/commands/UpdateDeviceStatus.command';
import { BulkOperateDevicesCommand } from '../../application/commands/BulkOperateDevices.command';
import { ManageTagsCommand } from '../../application/commands/ManageTags.command';
import { TestReachabilityCommand, TestReachabilityAdHocCommand } from '../../application/commands/TestReachability.command';
import { CreateMonitoringRuleCommand } from '../../application/commands/CreateMonitoringRule.command';
import { UpdateMonitoringRuleCommand } from '../../application/commands/UpdateMonitoringRule.command';
import { DeleteMonitoringRuleCommand } from '../../application/commands/DeleteMonitoringRule.command';

import { GetDeviceQuery } from '../../application/queries/GetDevice.query';
import { ListDevicesQuery } from '../../application/queries/ListDevices.query';
import { GetFleetStatsQuery, GetFleetStatsByTypeQuery, GetFleetStatsBySiteQuery } from '../../application/queries/GetFleetStats.query';
import { GetSupportedTypesQuery, GetSupportedVendorsQuery } from '../../application/queries/GetSupportedTypes.query';

import {
  RegisterDeviceDto, UpdateDeviceDto, ListDevicesQueryDto,
  TestReachabilityAdHocDto, BulkOperationDto, ManageTagsDto,
  CreateMonitoringRuleDto, UpdateMonitoringRuleDto,
} from '../dto/request.dto';

@ApiTags('Network Monitoring — Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('network-monitoring/inventory')
export class NetInventoryController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // ── Static metadata ─────────────────────────────────────────────────────────

  @Get('types')
  @ApiOperation({ summary: 'List supported device types and protocols' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  getSupportedTypes() {
    return this.queryBus.execute(new GetSupportedTypesQuery());
  }

  @Get('vendors')
  @ApiOperation({ summary: 'List known network vendors' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  getSupportedVendors() {
    return this.queryBus.execute(new GetSupportedVendorsQuery());
  }

  // ── Stats ────────────────────────────────────────────────────────────────────

  @Get('stats')
  @ApiOperation({ summary: 'Fleet-wide network inventory statistics' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  getStats(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsQuery(orgId));
  }

  @Get('stats/by-type')
  @ApiOperation({ summary: 'Device counts grouped by type' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  getStatsByType(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsByTypeQuery(orgId));
  }

  @Get('stats/by-site')
  @ApiOperation({ summary: 'Device counts grouped by site' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  getStatsBySite(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFleetStatsBySiteQuery(orgId));
  }

  // ── Ad-hoc reachability test ─────────────────────────────────────────────────

  @Post('test-reachability')
  @ApiOperation({ summary: 'Test reachability to an arbitrary IP/host' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:write')
  testReachabilityAdHoc(@Body() dto: TestReachabilityAdHocDto) {
    return this.commandBus.execute(
      new TestReachabilityAdHocCommand(dto.ipAddress, dto.connectionProtocol, dto.port, dto.credentials),
    );
  }

  // ── Bulk operations ──────────────────────────────────────────────────────────

  @Post('bulk')
  @ApiOperation({ summary: 'Bulk delete/maintenance/resume devices' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:write')
  bulkOperate(@Request() req: any, @Body() dto: BulkOperationDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new BulkOperateDevicesCommand(dto.ids, orgId, dto.operation));
  }

  // ── Monitoring rules (global list) ──────────────────────────────────────────

  @Get('rules')
  @ApiOperation({ summary: 'List all monitoring rules across devices' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  listRules() {
    // Returns empty list stub — full impl per-device below
    return { items: [] };
  }

  // ── Device CRUD ──────────────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'List network devices' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  listDevices(@Request() req: any, @Query() query: ListDevicesQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new ListDevicesQuery({
      organizationId: orgId,
      type: query.type,
      status: query.status,
      site: query.site,
      environment: query.environment,
      search: query.search,
      page: query.page,
      limit: query.limit,
    }));
  }

  @Post()
  @ApiOperation({ summary: 'Register a new network device' })
  @ApiResponse({ status: 201 })
  @RequirePermissions('monitoring:net-inventory:write')
  registerDevice(@Request() req: any, @Body() dto: RegisterDeviceDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new RegisterDeviceCommand(
      dto.name, dto.type, dto.vendor, dto.ipAddress, dto.connectionProtocol,
      orgId, dto.displayName, dto.model, dto.firmwareVersion, dto.serialNumber,
      dto.managementIp, dto.hostname, dto.port, dto.location, dto.site, dto.rack,
      dto.environment, dto.provider, dto.region, dto.connectionConfig,
      dto.collectionConfig, dto.agentId, dto.workspaceId, dto.tenantId, dto.tags,
    ));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a network device by ID' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  getDevice(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetDeviceQuery(id, orgId));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a network device' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:write')
  updateDevice(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeviceDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new UpdateDeviceCommand(id, orgId, dto as any));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister a network device' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('monitoring:net-inventory:delete')
  deregisterDevice(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new DeregisterDeviceCommand(id, orgId));
  }

  // ── Per-device reachability ───────────────────────────────────────────────────

  @Post(':id/test-reachability')
  @ApiOperation({ summary: 'Test reachability to a specific device' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  testDeviceReachability(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new TestReachabilityCommand(id, orgId));
  }

  // ── Tags ────────────────────────────────────────────────────────────────────

  @Get(':id/tags')
  @ApiOperation({ summary: 'Get tags for a device' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:read')
  async getTags(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    const device = await this.queryBus.execute(new GetDeviceQuery(id, orgId));
    return { items: device.tags };
  }

  @Put(':id/tags')
  @ApiOperation({ summary: 'Replace all tags on a device' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:write')
  manageTags(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ManageTagsDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new ManageTagsCommand(id, orgId, dto.tags));
  }

  // ── Per-device monitoring rules ───────────────────────────────────────────────

  @Post(':id/rules')
  @ApiOperation({ summary: 'Add a monitoring rule to a device' })
  @ApiResponse({ status: 201 })
  @RequirePermissions('monitoring:net-inventory:write')
  createRule(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateMonitoringRuleDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new CreateMonitoringRuleCommand(id, orgId, dto.metric, dto.operator, dto.threshold, dto.severity),
    );
  }

  @Patch('rules/:ruleId')
  @ApiOperation({ summary: 'Update a monitoring rule' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('monitoring:net-inventory:write')
  updateRule(
    @Request() req: any,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Body() dto: UpdateMonitoringRuleDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new UpdateMonitoringRuleCommand(ruleId, orgId, dto.metric, dto.operator, dto.threshold, dto.severity, dto.enabled),
    );
  }

  @Delete('rules/:ruleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a monitoring rule' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('monitoring:net-inventory:delete')
  deleteRule(@Request() req: any, @Param('ruleId', ParseUUIDPipe) ruleId: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new DeleteMonitoringRuleCommand(ruleId, orgId));
  }
}
