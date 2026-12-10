import { resolveOrganizationId } from '@/shared/utils/org-resolver';
import {
  Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, Request,
  HttpCode, ParseUUIDPipe,
} from '@nestjs/common';
import { QueryBus, CommandBus } from '@nestjs/cqrs';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';

import { GetProbeTreeQuery } from '../../application/queries/GetProbeTree.query';
import { GetHealthMapQuery } from '../../application/queries/GetHealthMap.query';
import { ListInfraDevicesQuery } from '../../application/queries/ListInfraDevices.query';
import { ListSensorTypesQuery } from '../../application/queries/ListSensorTypes.query';
import { ListDeviceTemplatesQuery } from '../../application/queries/ListDeviceTemplates.query';
import { ListDeviceSensorsQuery } from '../../application/queries/ListDeviceSensors.query';
import { GetSensorReadingsQuery } from '../../application/queries/GetSensorReadings.query';
import { CreateSensorCommand } from '../../application/commands/CreateSensor.command';
import { UpdateSensorCommand } from '../../application/commands/UpdateSensor.command';
import { DeleteSensorCommand } from '../../application/commands/DeleteSensor.command';
import { CreateDiscoveryJobCommand } from '../../application/commands/CreateDiscoveryJob.command';
import { SubmitDiscoveryResultsCommand } from '../../application/commands/SubmitDiscoveryResults.command';
import { CreateDeviceTemplateCommand } from '../../application/commands/CreateDeviceTemplate.command';
import { UpdateDeviceTemplateCommand } from '../../application/commands/UpdateDeviceTemplate.command';
import { DeleteDeviceTemplateCommand } from '../../application/commands/DeleteDeviceTemplate.command';
import { ListDiscoveryJobsQuery } from '../../application/queries/ListDiscoveryJobs.query';
import { GetDiscoveryJobQuery } from '../../application/queries/GetDiscoveryJob.query';
import { GetDeviceSlaQuery } from '../../application/queries/GetDeviceSla.query';
import { GetGroupSlaQuery } from '../../application/queries/GetGroupSla.query';
import { SensorReadingsIngestionService } from '../../infrastructure/services/SensorReadingsIngestionService';
import { DEFAULT_SLA_TARGET } from '../../infrastructure/persistence/repositories/NetworkInfrastructureRepository';

import {
  ListInfraDevicesQueryDto, ListSensorTypesQueryDto,
  IngestSensorReadingsDto, CreateSensorDto, UpdateSensorDto, GetSensorReadingsQueryDto,
  CreateDiscoveryJobDto, ListDiscoveryJobsQueryDto, SubmitDiscoveryResultsDto,
  CreateDeviceTemplateDto, UpdateDeviceTemplateDto, GetSlaQueryDto,
} from '../dto/request.dto';

@ApiTags('Network Infrastructure Console')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('network-infrastructure')
export class NetworkInfrastructureController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
    private readonly ingestionService: SensorReadingsIngestionService,
  ) {}

  @Get('probe-tree')
  @ApiOperation({ summary: 'Full probe → group → device tree with sensor counts' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:overview:read')
  getProbeTree(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetProbeTreeQuery(orgId));
  }

  @Get('health-map')
  @ApiOperation({ summary: 'Device health summary + color-coded grid' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:overview:read')
  getHealthMap(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetHealthMapQuery(orgId));
  }

  @Get('devices')
  @ApiOperation({ summary: 'List network infrastructure devices' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:devices:read')
  listDevices(@Request() req: any, @Query() query: ListInfraDevicesQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new ListInfraDevicesQuery({
      organizationId: orgId,
      deviceType: query.deviceType,
      status: query.status,
      vendor: query.vendor,
      search: query.search,
      limit: query.limit,
      offset: query.offset,
    }));
  }

  @Get('sensor-types')
  @ApiOperation({ summary: 'Static sensor-type library catalog' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:sensors:read')
  listSensorTypes(@Query() query: ListSensorTypesQueryDto) {
    return this.queryBus.execute(new ListSensorTypesQuery(query.protocol, query.category));
  }

  @Get('device-templates')
  @ApiOperation({ summary: 'List vendor device templates (builtin + org-owned)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:templates:read')
  listDeviceTemplates(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new ListDeviceTemplatesQuery(orgId));
  }

  // ── Sensor reading ingestion (Wave 2) ──────────────────────────────────────
  @Post('sensors/readings')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of sensor readings (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('network-infra:sensors:manage')
  async ingestReadings(@Request() req: any, @Body() body: IngestSensorReadingsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    await this.ingestionService.ingest(orgId, body.readings);
  }

  // ── Sensor CRUD (Wave 2) ────────────────────────────────────────────────────
  @Get('devices/:deviceId/sensors')
  @ApiOperation({ summary: "List a device's sensors with last value + thresholds" })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:sensors:read')
  listDeviceSensors(
    @Request() req: any,
    @Param('deviceId', new ParseUUIDPipe()) deviceId: string,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new ListDeviceSensorsQuery(orgId, deviceId));
  }

  @Post('sensors')
  @ApiOperation({ summary: 'Create a sensor on a device' })
  @ApiResponse({ status: 201 })
  @RequirePermissions('network-infra:sensors:manage')
  createSensor(@Request() req: any, @Body() body: CreateSensorDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new CreateSensorCommand({
        organizationId: orgId,
        deviceId: body.deviceId,
        probeId: body.probeId,
        groupId: body.groupId,
        name: body.name,
        sensorType: body.sensorType,
        protocol: body.protocol,
        pollingInterval: body.pollingInterval,
        warningThreshold: body.warningThreshold,
        errorThreshold: body.errorThreshold,
        thresholdDirection: body.thresholdDirection,
      }),
    );
  }

  @Put('sensors/:id')
  @ApiOperation({ summary: 'Update a sensor (name / interval / thresholds / direction)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:sensors:manage')
  updateSensor(
    @Request() req: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateSensorDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new UpdateSensorCommand(id, orgId, {
        name: body.name,
        pollingInterval: body.pollingInterval,
        warningThreshold: body.warningThreshold,
        errorThreshold: body.errorThreshold,
        thresholdDirection: body.thresholdDirection,
      }),
    );
  }

  @Delete('sensors/:id')
  @ApiOperation({ summary: 'Soft-delete a sensor' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:sensors:manage')
  deleteSensor(@Request() req: any, @Param('id', new ParseUUIDPipe()) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new DeleteSensorCommand(id, orgId));
  }

  // ── Sensor time-series (Wave 2) ─────────────────────────────────────────────
  @Get('sensors/:id/readings')
  @ApiOperation({ summary: 'Sensor time-series (range-routed raw/1m/1h/1d rollups)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:sensors:read')
  getSensorReadings(
    @Request() req: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: GetSensorReadingsQueryDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new GetSensorReadingsQuery(orgId, id, query.from, query.to),
    );
  }

  // ── SLA / Availability (Wave 4) ─────────────────────────────────────────────
  @Get('devices/:deviceId/sla')
  @ApiOperation({ summary: 'Per-device SLA/uptime for a window (uptime%, MTTR, incidents, breach)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:overview:read')
  getDeviceSla(
    @Request() req: any,
    @Param('deviceId', new ParseUUIDPipe()) deviceId: string,
    @Query() query: GetSlaQueryDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new GetDeviceSlaQuery(
        orgId,
        deviceId,
        query.from,
        query.to,
        query.slaTarget ?? DEFAULT_SLA_TARGET,
      ),
    );
  }

  @Get('groups/:groupId/sla')
  @ApiOperation({ summary: 'Per-group SLA rollup (avg/worst uptime%, breached devices)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:overview:read')
  getGroupSla(
    @Request() req: any,
    @Param('groupId', new ParseUUIDPipe()) groupId: string,
    @Query() query: GetSlaQueryDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new GetGroupSlaQuery(
        orgId,
        groupId,
        query.from,
        query.to,
        query.slaTarget ?? DEFAULT_SLA_TARGET,
      ),
    );
  }

  // ── Auto-Discovery (Wave 3) ─────────────────────────────────────────────────
  @Post('discovery-jobs')
  @ApiOperation({ summary: 'Create a network auto-discovery job (agent scans the CIDR)' })
  @ApiResponse({ status: 201 })
  @RequirePermissions('network-infra:discovery:run')
  createDiscoveryJob(@Request() req: any, @Body() body: CreateDiscoveryJobDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new CreateDiscoveryJobCommand({
        organizationId: orgId,
        probeId: body.probeId,
        cidrRange: body.cidrRange,
        protocols: body.protocols,
        autoRegister: body.autoRegister,
      }),
    );
  }

  @Get('discovery-jobs')
  @ApiOperation({ summary: 'List auto-discovery jobs (paginated)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:overview:read')
  listDiscoveryJobs(@Request() req: any, @Query() query: ListDiscoveryJobsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListDiscoveryJobsQuery({
        organizationId: orgId,
        status: query.status,
        limit: query.limit,
        offset: query.offset,
      }),
    );
  }

  @Get('discovery-jobs/:id')
  @ApiOperation({ summary: 'Get a discovery job incl. discovered candidates' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:overview:read')
  getDiscoveryJob(@Request() req: any, @Param('id', new ParseUUIDPipe()) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetDiscoveryJobQuery(orgId, id));
  }

  @Post('discovery-jobs/:id/results')
  @ApiOperation({ summary: 'Submit discovered hosts (agent push): dedup + optional auto-register' })
  @ApiResponse({ status: 201 })
  @RequirePermissions('network-infra:discovery:run')
  submitDiscoveryResults(
    @Request() req: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SubmitDiscoveryResultsDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new SubmitDiscoveryResultsCommand(orgId, id, {
        hostsScanned: body.hostsScanned,
        candidates: body.candidates,
      }),
    );
  }

  // ── Device Templates (Wave 3 CRUD) ──────────────────────────────────────────
  @Post('device-templates')
  @ApiOperation({ summary: 'Create an org-owned device template + sensor bundle' })
  @ApiResponse({ status: 201 })
  @RequirePermissions('network-infra:templates:manage')
  createDeviceTemplate(@Request() req: any, @Body() body: CreateDeviceTemplateDto) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new CreateDeviceTemplateCommand({
        organizationId: orgId,
        vendor: body.vendor,
        modelPattern: body.modelPattern,
        name: body.name,
        sensorBundle: body.sensorBundle,
      }),
    );
  }

  @Put('device-templates/:id')
  @ApiOperation({ summary: 'Update an org-owned device template' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:templates:manage')
  updateDeviceTemplate(
    @Request() req: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateDeviceTemplateDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(
      new UpdateDeviceTemplateCommand(id, orgId, {
        vendor: body.vendor,
        modelPattern: body.modelPattern,
        name: body.name,
        sensorBundle: body.sensorBundle,
      }),
    );
  }

  @Delete('device-templates/:id')
  @ApiOperation({ summary: 'Soft-delete an org-owned device template' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('network-infra:templates:manage')
  deleteDeviceTemplate(@Request() req: any, @Param('id', new ParseUUIDPipe()) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.commandBus.execute(new DeleteDeviceTemplateCommand(id, orgId));
  }
}
