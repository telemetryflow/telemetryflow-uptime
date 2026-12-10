import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
  BadRequestException,
  NotFoundException,
  Logger,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CreateClickHouseInstanceCommand } from "../../application/commands/create-clickhouse-instance.command";
import { UpdateClickHouseInstanceCommand } from "../../application/commands/update-clickhouse-instance.command";
import { DeleteClickHouseInstanceCommand } from "../../application/commands/delete-clickhouse-instance.command";
import { GetClickHouseInstanceByIdQuery } from "../../application/queries/get-clickhouse-instance-by-id.query";
import { QueryClickHouseInstancesQuery } from "../../application/queries/query-clickhouse-instances.query";
import { QueryClickHouseMetricsQuery } from "../../application/queries/query-clickhouse-metrics.query";
import { QueryClickHouseQueriesQuery } from "../../application/queries/query-clickhouse-queries.query";
import { QueryClickHouseQueryFingerprintQuery } from "../../application/queries/query-clickhouse-query-fingerprint.query";
import { QueryClickHouseTablesQuery } from "../../application/queries/query-clickhouse-tables.query";
import { QueryClickHouseTablePartsQuery } from "../../application/queries/query-clickhouse-table-parts.query";
import { QueryClickHouseReplicationQuery } from "../../application/queries/query-clickhouse-replication.query";
import { QueryClickHouseClusterQuery } from "../../application/queries/query-clickhouse-cluster.query";
import { QueryClickHouseStorageQuery } from "../../application/queries/query-clickhouse-storage.query";
import { QueryClickHouseDictionariesQuery } from "../../application/queries/query-clickhouse-dictionaries.query";
import { CreateInstanceDto, UpdateClickhouseInstanceDto, QueryInstancesDto, MetricsQueryDto, QueriesQueryDto, QueryFingerprintDto } from "../dto/query-instances.dto";

const DEFAULT_LOOKBACK_MS = 3600_000;
const VALID_STEPS = new Set(["60", "1h", "1d"]);
const ALLOWED_TABLE_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const ALLOWED_DATABASE_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function parseDate(value: string | undefined, fallback: () => Date): Date {
  if (!value) return fallback();
  const d = new Date(value);
  if (isNaN(d.getTime())) throw new BadRequestException(`Invalid date: ${value}`);
  return d;
}

@ApiTags("DB Monitoring - ClickHouse")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/clickhouse")
export class ClickhouseMonitoringController {
  private readonly logger = new Logger(ClickhouseMonitoringController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get("instances")
  @ApiOperation({ summary: "List ClickHouse instances" })
  @ApiResponse({ status: 200, description: "List of instances" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  listInstances(@Request() req: any, @Query() dto: QueryInstancesDto) {
    return this.queryBus.execute(
      new QueryClickHouseInstancesQuery(
        this.getOrgId(req),
        dto.page,
        dto.limit,
        dto.status,
        dto.clusterName,
        dto.sortBy,
        dto.sortOrder,
      ),
    );
  }

  @Get("instances/:id")
  @ApiOperation({ summary: "Get ClickHouse instance by ID" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Instance details" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetClickHouseInstanceByIdQuery(id, this.getOrgId(req)),
    );
  }

  @Post("instances")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Register a new ClickHouse instance" })
  @ApiResponse({ status: 201, description: "Instance created" })
  @ApiResponse({ status: 400, description: "Invalid input" })
  @RequirePermissions("monitoring:db-clickhouse:write")
  createInstance(@Request() req: any, @Body() dto: CreateInstanceDto) {
    return this.commandBus.execute(
      new CreateClickHouseInstanceCommand(
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.httpPort,
        dto.nativePort,
        dto.clusterName,
        undefined,
        undefined,
        dto.metadata,
      ),
    );
  }

  @Put("instances/:id")
  @ApiOperation({ summary: "Update a ClickHouse instance" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Instance updated" })
  @RequirePermissions("monitoring:db-clickhouse:write")
  updateInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateClickhouseInstanceDto,
  ) {
    return this.commandBus.execute(
      new UpdateClickHouseInstanceCommand(
        id,
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.httpPort,
        dto.nativePort,
        dto.clusterName,
        dto.metadata,
      ),
    );
  }

  @Delete("instances/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a ClickHouse instance" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 204, description: "Instance deleted" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-clickhouse:delete")
  deleteInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(
      new DeleteClickHouseInstanceCommand(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/metrics")
  @ApiOperation({ summary: "Get time-series metrics for a ClickHouse instance" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({ name: "metric_names", required: false, description: "Comma-separated metric names" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "step", required: false, enum: ["60", "1h", "1d"], description: "Aggregation step" })
  @ApiResponse({ status: 200, description: "Metrics data" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: MetricsQueryDto,
  ) {
    const names = dto.metric_names ? dto.metric_names.split(",") : [];
    const fromTs = parseDate(dto.from, () => new Date(Date.now() - DEFAULT_LOOKBACK_MS));
    const toTs = parseDate(dto.to, () => new Date());
    if (dto.step && !VALID_STEPS.has(dto.step)) {
      throw new BadRequestException(`Invalid step: ${dto.step}. Must be one of: 60, 1h, 1d`);
    }
    const stepSec = dto.step === "1h" ? 3600 : dto.step === "1d" ? 86400 : 60;
    return this.queryBus.execute(
      new QueryClickHouseMetricsQuery(id, this.getOrgId(req), names, fromTs, toTs, stepSec),
    );
  }

  @Get("instances/:id/queries")
  @ApiOperation({ summary: "Get aggregated query statistics" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "query_kind", required: false, description: "Query kind filter" })
  @ApiQuery({ name: "limit", required: false, description: "Max results (1-500)" })
  @ApiResponse({ status: 200, description: "Query statistics" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getQueries(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: QueriesQueryDto,
  ) {
    const fromTs = parseDate(dto.from, () => new Date(Date.now() - DEFAULT_LOOKBACK_MS));
    const toTs = parseDate(dto.to, () => new Date());
    return this.queryBus.execute(
      new QueryClickHouseQueriesQuery(id, this.getOrgId(req), fromTs, toTs, dto.query_kind, dto.limit),
    );
  }

  @Get("instances/:id/queries/:fingerprint")
  @ApiOperation({ summary: "Get query details by fingerprint" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiParam({ name: "fingerprint", description: "URL-encoded query fingerprint" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "limit", required: false, description: "Max results (1-500)" })
  @ApiResponse({ status: 200, description: "Query fingerprint details" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getQueryFingerprint(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("fingerprint") fingerprint: string,
    @Query() dto: QueryFingerprintDto,
  ) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(fingerprint);
    } catch {
      throw new BadRequestException("Invalid fingerprint encoding");
    }
    const fromTs = parseDate(dto.from, () => new Date(Date.now() - DEFAULT_LOOKBACK_MS));
    const toTs = parseDate(dto.to, () => new Date());
    return this.queryBus.execute(
      new QueryClickHouseQueryFingerprintQuery(id, this.getOrgId(req), decoded, fromTs, toTs, dto.limit),
    );
  }

  @Get("instances/:id/tables")
  @ApiOperation({ summary: "List tables for a ClickHouse instance" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({ name: "database", required: false, description: "Filter by database name" })
  @ApiResponse({ status: 200, description: "Table listing" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getTables(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("database") database?: string,
  ) {
    if (database && !ALLOWED_DATABASE_REGEX.test(database)) {
      throw new BadRequestException("Invalid database name");
    }
    return this.queryBus.execute(
      new QueryClickHouseTablesQuery(id, this.getOrgId(req), database),
    );
  }

  @Get("instances/:id/tables/:database/:table/parts")
  @ApiOperation({ summary: "Get table parts (partitions)" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiParam({ name: "database", description: "Database name" })
  @ApiParam({ name: "table", description: "Table name" })
  @ApiResponse({ status: 200, description: "Table parts data" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getTableParts(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("database") database: string,
    @Param("table") table: string,
  ) {
    if (!ALLOWED_DATABASE_REGEX.test(database)) {
      throw new BadRequestException("Invalid database name");
    }
    if (!ALLOWED_TABLE_REGEX.test(table)) {
      throw new BadRequestException("Invalid table name");
    }
    return this.queryBus.execute(
      new QueryClickHouseTablePartsQuery(id, this.getOrgId(req), database, table),
    );
  }

  @Get("instances/:id/replication")
  @ApiOperation({ summary: "Get replication status" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Replication info" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getReplication(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new QueryClickHouseReplicationQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/cluster")
  @ApiOperation({ summary: "Get cluster topology" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Cluster node info" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getCluster(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new QueryClickHouseClusterQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/storage")
  @ApiOperation({ summary: "Get storage/disk usage" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Storage info" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getStorage(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new QueryClickHouseStorageQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/dictionaries")
  @ApiOperation({ summary: "Get dictionary status" })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Dictionary info" })
  @RequirePermissions("monitoring:db-clickhouse:read")
  getDictionaries(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new QueryClickHouseDictionariesQuery(id, this.getOrgId(req)),
    );
  }
}
