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
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { SyncSqliteDatabaseCommand } from "../../application/commands/SyncSqliteDatabase.command";
import { SyncSqliteMetricsCommand } from "../../application/commands/SyncSqliteMetrics.command";
import { TriggerIntegrityCheckCommand } from "../../application/commands/TriggerIntegrityCheck.command";
import { UpdateSqliteDatabaseCommand } from "../../application/commands/UpdateSqliteDatabase.command";
import { DeleteSqliteDatabaseCommand } from "../../application/commands/DeleteSqliteDatabase.command";
import { QuerySqliteDatabasesQuery } from "../../application/queries/QuerySqliteDatabases.query";
import { GetSqliteOverviewQuery } from "../../application/queries/GetSqliteOverview.query";
import { GetSqliteDatabaseQuery } from "../../application/queries/GetSqliteDatabase.query";
import { GetSqliteMetricsQuery } from "../../application/queries/GetSqliteMetrics.query";
import { GetSqliteTablesQuery } from "../../application/queries/GetSqliteTables.query";
import { GetSqlitePragmasQuery } from "../../application/queries/GetSqlitePragmas.query";
import { GetSqliteIntegrityQuery } from "../../application/queries/GetSqliteIntegrity.query";
import { GetSqliteLocksQuery } from "../../application/queries/GetSqliteLocks.query";
import {
  QueryDatabasesDto,
  CreateDatabaseDto,
  UpdateDatabaseDto,
  TriggerIntegrityCheckDto,
  MetricsQueryDto,
} from "../../application/dto/Sqlite3Database.dto";

@ApiTags("DB Monitoring - SQLite3")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/sqlite3")
export class Sqlite3MonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get("health")
  @ApiOperation({ summary: 'Health check for SQLite3 monitoring module' })
  @ApiResponse({ status: 200, description: 'Module is healthy' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async health() {
    return {
      status: "ok",
      module: "db-sqlite3",
      timestamp: new Date().toISOString(),
    };
  }

  @Get("overview")
  @ApiOperation({ summary: 'Get SQLite3 fleet overview' })
  @ApiResponse({ status: 200, description: 'Fleet overview stats' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getOverview(@Request() req: any) {
    return this.queryBus.execute(
      new GetSqliteOverviewQuery(this.getOrgId(req)),
    );
  }

  @Get("instances")
  @ApiOperation({ summary: 'List monitored SQLite3 databases' })
  @ApiResponse({ status: 200, description: 'List of SQLite3 databases' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async listInstances(@Request() req: any, @Query() dto: QueryDatabasesDto) {
    return this.queryBus.execute(
      new QuerySqliteDatabasesQuery(
        this.getOrgId(req),
        dto.status,
        dto.page ? Number(dto.page) : undefined,
        dto.limit ? Number(dto.limit) : undefined,
      ),
    );
  }

  @Get("instances/:id")
  @ApiOperation({ summary: 'Get a SQLite3 database by ID' })
  @ApiResponse({ status: 200, description: 'SQLite3 database details' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetSqliteDatabaseQuery(id, this.getOrgId(req)),
    );
  }

  @Post("instances")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a SQLite3 database for monitoring' })
  @ApiResponse({ status: 201, description: 'Database registered' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:write")
  async createInstance(@Request() req: any, @Body() dto: CreateDatabaseDto) {
    return this.commandBus.execute(
      new SyncSqliteDatabaseCommand(
        this.getOrgId(req),
        dto.name,
        dto.filePath,
        dto.fileSize,
        dto.journalMode,
        dto.pageCount,
        dto.pageSize,
        dto.utilizationPct,
        dto.metadata,
      ),
    );
  }

  @Put("instances/:id")
  @ApiOperation({ summary: 'Update a SQLite3 database record' })
  @ApiResponse({ status: 200, description: 'Database updated' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:write")
  async updateInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateDatabaseDto,
  ) {
    return this.commandBus.execute(
      new UpdateSqliteDatabaseCommand(
        id,
        this.getOrgId(req),
        dto.name,
        dto.filePath,
        dto.fileSize,
        dto.journalMode,
        dto.pageCount,
        dto.pageSize,
        dto.utilizationPct,
        dto.metadata,
      ),
    );
  }

  @Delete("instances/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister a SQLite3 database from monitoring' })
  @ApiResponse({ status: 204, description: 'Database removed' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:delete")
  async deleteInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    await this.commandBus.execute(
      new DeleteSqliteDatabaseCommand(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/metrics")
  @ApiOperation({ summary: 'Get time-series metrics for a SQLite3 database' })
  @ApiResponse({ status: 200, description: 'Metrics data' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: MetricsQueryDto,
  ) {
    const names = dto.metric_names ? dto.metric_names.split(",") : [];
    const fromTs = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const toTs = dto.to ? new Date(dto.to) : new Date();
    const stepSec = dto.step === "1h" ? 3600 : dto.step === "1d" ? 86400 : 60;

    return this.queryBus.execute(
      new GetSqliteMetricsQuery(id, this.getOrgId(req), names, fromTs, toTs, stepSec),
    );
  }

  @Get("instances/:id/tables")
  @ApiOperation({ summary: 'List tables in a SQLite3 database' })
  @ApiResponse({ status: 200, description: 'Table list with stats' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getTables(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetSqliteTablesQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/pragmas")
  @ApiOperation({ summary: 'Get pragma settings for a SQLite3 database' })
  @ApiResponse({ status: 200, description: 'Pragma configuration' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getPragmas(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetSqlitePragmasQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/integrity")
  @ApiOperation({ summary: 'Get integrity check results for a SQLite3 database' })
  @ApiResponse({ status: 200, description: 'Integrity check history' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getIntegrity(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 86400_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetSqliteIntegrityQuery(id, this.getOrgId(req), fromTs, toTs),
    );
  }

  @Post("instances/:id/integrity")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger an integrity check on a SQLite3 database' })
  @ApiResponse({ status: 200, description: 'Integrity check triggered' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:write")
  async triggerIntegrityCheck(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: TriggerIntegrityCheckDto,
  ) {
    return this.commandBus.execute(
      new TriggerIntegrityCheckCommand(id, this.getOrgId(req), dto.checkType),
    );
  }

  @Get("instances/:id/locks")
  @ApiOperation({ summary: 'Get active WAL locks for a SQLite3 database' })
  @ApiResponse({ status: 200, description: 'Lock information' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-sqlite3:read")
  async getLocks(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetSqliteLocksQuery(id, this.getOrgId(req)),
    );
  }
}
