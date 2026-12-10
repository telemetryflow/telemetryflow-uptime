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
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import {
  QueryMongoInstancesQuery,
  QueryMongoInstanceByIdQuery,
  QueryMongoMetricsQuery,
  QueryMongoInstanceStatusQuery,
  QueryMongoReplicaSetsQuery,
  QueryMongoReplicaSetStatusQuery,
  QueryMongoOplogQuery,
  QueryMongoShardingOverviewQuery,
  QueryMongoShardingChunksQuery,
  QueryMongoSlowQueriesQuery,
  QueryMongoFingerprintsQuery,
  QueryMongoCollectionsQuery,
  QueryMongoCollectionIndexesQuery,
  QueryMongoWiredTigerQuery,
  QueryMongoSummaryQuery,
} from "../../application/queries";
import {
  SyncMongoInstanceCommand,
  AnalyzeMongoQueryCommand,
  AnalyzeMongoCollectionCommand,
  DeleteMongoInstanceCommand,
} from "../../application/commands";
import { SyncInstanceDto, QueryInstancesDto } from "../dto";

@ApiTags("DB Monitoring - MongoDB Community")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/mongodb-community")
export class MongodbCommunityMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  // -------------------------------------------------------------------------
  // Health
  // -------------------------------------------------------------------------

  @Get("health")
  @ApiOperation({
    summary: "Module health check",
    description: "Returns the current health status of the MongoDB Community monitoring module.",
  })
  @ApiResponse({ status: 200, description: "Module is healthy." })
  async health() {
    return {
      status: "ok",
      module: "db-mongodb-community",
      timestamp: new Date().toISOString(),
    };
  }

  // -------------------------------------------------------------------------
  // Summary / Overview
  // -------------------------------------------------------------------------

  @Get("summary")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get MongoDB monitoring summary",
    description: "Retrieves an aggregated monitoring summary across all MongoDB Community instances in the organization.",
  })
  @ApiResponse({ status: 200, description: "Monitoring summary data." })
  async getSummary(@Request() req: any) {
    return this.queryBus.execute(
      new QueryMongoSummaryQuery(this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Instances CRUD
  // -------------------------------------------------------------------------

  @Get("instances")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "List MongoDB instances",
    description: "Returns a paginated list of MongoDB Community instances with optional filters for status, replica set, and member state.",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number for pagination" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Number of items per page" })
  @ApiQuery({ name: "status", required: false, type: String, description: "Filter by instance status" })
  @ApiQuery({ name: "replicaSet", required: false, type: String, description: "Filter by replica set name" })
  @ApiQuery({ name: "memberState", required: false, type: String, description: "Filter by replica set member state" })
  @ApiQuery({ name: "search", required: false, type: String, description: "Free-text search term" })
  @ApiQuery({ name: "sortBy", required: false, type: String, description: "Sort field" })
  @ApiQuery({ name: "sortOrder", required: false, enum: ["ASC", "DESC"], description: "Sort order" })
  @ApiResponse({ status: 200, description: "Paginated list of MongoDB instances." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  async listInstances(@Request() req: any, @Query() dto: QueryInstancesDto) {
    return this.queryBus.execute(
      new QueryMongoInstancesQuery(
        this.getOrgId(req),
        dto.page ? +dto.page : undefined,
        dto.limit ? +dto.limit : undefined,
        dto.status,
        dto.replicaSet,
        dto.memberState,
        dto.search,
        dto.sortBy,
        dto.sortOrder as any,
      ),
    );
  }

  @Get("instances/:id")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get instance details",
    description: "Retrieves full details of a single MongoDB Community instance by its UUID.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiResponse({ status: 200, description: "Instance details." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoInstanceByIdQuery(id, this.getOrgId(req)),
    );
  }

  @Post("instances")
  @RequirePermissions("monitoring:db-mongodb-community:write")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Sync/register a MongoDB instance from agent data",
    description: "Creates or updates a MongoDB Community instance record based on agent-reported data including address, replica set membership, and version.",
  })
  @ApiResponse({ status: 201, description: "Instance synced successfully." })
  @ApiResponse({ status: 400, description: "Validation error in request body." })
  async syncInstance(@Request() req: any, @Body() dto: SyncInstanceDto) {
    return this.commandBus.execute(
      new SyncMongoInstanceCommand(
        this.getOrgId(req),
        dto.instanceAddress,
        dto.replicaSet,
        dto.memberState,
        dto.mongodbVersion,
        dto.isMongos,
        dto.metadata,
      ),
    );
  }

  @Delete("instances/:id")
  @RequirePermissions("monitoring:db-mongodb-community:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete a MongoDB instance",
    description: "Permanently removes a MongoDB Community instance from monitoring.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiResponse({ status: 204, description: "Instance deleted successfully." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async deleteInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.commandBus.execute(
      new DeleteMongoInstanceCommand(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Instance metrics
  // -------------------------------------------------------------------------

  @Get("instances/:id/metrics")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get instance time-series metrics",
    description: "Retrieves time-series metric data for a specific MongoDB instance over a given time range.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiQuery({ name: "metric_names", required: false, type: String, description: "Comma-separated list of metric names" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "step", required: false, type: String, description: "Aggregation step (e.g. 60, 1h, 1d)" })
  @ApiResponse({ status: 200, description: "Time-series metric data." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("metric_names") metricNames?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: string,
  ) {
    const names = metricNames ? metricNames.split(",") : [];
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    const stepSec = step === "1h" ? 3600 : step === "1d" ? 86400 : 60;
    return this.queryBus.execute(
      new QueryMongoMetricsQuery(id, this.getOrgId(req), names, fromTs, toTs, stepSec),
    );
  }

  @Get("instances/:id/status")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get instance status with latest metrics",
    description: "Retrieves the current status of a MongoDB instance along with its most recent metric snapshot.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiResponse({ status: 200, description: "Instance status with latest metrics." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getInstanceStatus(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoInstanceStatusQuery(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Replica sets
  // -------------------------------------------------------------------------

  @Get("replica-sets")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "List replica sets",
    description: "Returns all replica sets known to the MongoDB Community monitoring module for the organization.",
  })
  @ApiResponse({ status: 200, description: "List of replica sets." })
  async listReplicaSets(@Request() req: any) {
    return this.queryBus.execute(
      new QueryMongoReplicaSetsQuery(this.getOrgId(req)),
    );
  }

  @Get("replica-sets/:id")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get replica set status with members",
    description: "Retrieves the detailed status of a specific replica set including all member nodes.",
  })
  @ApiParam({ name: "id", type: "string", description: "Replica set UUID" })
  @ApiResponse({ status: 200, description: "Replica set status with member details." })
  @ApiResponse({ status: 400, description: "Invalid replica set UUID format." })
  @ApiResponse({ status: 404, description: "Replica set not found." })
  async getReplicaSetStatus(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoReplicaSetStatusQuery(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Oplog
  // -------------------------------------------------------------------------

  @Get("instances/:id/oplog")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get oplog metrics",
    description: "Retrieves oplog size, window, and throughput metrics for a specific MongoDB instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiResponse({ status: 200, description: "Oplog metrics." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getOplog(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoOplogQuery(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Sharding
  // -------------------------------------------------------------------------

  @Get("sharding/overview")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get sharding overview",
    description: "Retrieves a sharded cluster overview including balancer state and shard list for the organization.",
  })
  @ApiResponse({ status: 200, description: "Sharding overview data." })
  async getShardingOverview(@Request() req: any) {
    return this.queryBus.execute(
      new QueryMongoShardingOverviewQuery(this.getOrgId(req)),
    );
  }

  @Get("instances/:id/sharding/chunks")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get chunk distribution for a mongos",
    description: "Retrieves the chunk distribution across shards for a specific mongos instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "Mongos instance UUID" })
  @ApiResponse({ status: 200, description: "Chunk distribution data." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getShardingChunks(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoShardingChunksQuery(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Query analytics
  // -------------------------------------------------------------------------

  @Get("instances/:id/slow-queries")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get slow queries",
    description: "Retrieves slow queries for a specific MongoDB instance within a time range, optionally filtered by duration threshold.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "threshold", required: false, type: Number, description: "Minimum duration in milliseconds" })
  @ApiQuery({ name: "limit", required: false, type: String, description: "Maximum number of results" })
  @ApiResponse({ status: 200, description: "List of slow queries." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getSlowQueries(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("threshold") threshold?: number,
    @Query("limit") limit?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new QueryMongoSlowQueriesQuery(
        id,
        this.getOrgId(req),
        fromTs,
        toTs,
        threshold,
        limit ? parseInt(limit, 10) : 50,
      ),
    );
  }

  @Get("instances/:id/fingerprints")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get query fingerprints",
    description: "Retrieves aggregated query fingerprints (normalized query shapes) with execution statistics.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "limit", required: false, type: String, description: "Maximum number of results" })
  @ApiResponse({ status: 200, description: "List of query fingerprints." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getFingerprints(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new QueryMongoFingerprintsQuery(
        id,
        this.getOrgId(req),
        fromTs,
        toTs,
        limit ? parseInt(limit, 10) : 50,
      ),
    );
  }

  // -------------------------------------------------------------------------
  // Collections & Indexes
  // -------------------------------------------------------------------------

  @Get("instances/:id/collections")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get collection stats",
    description: "Retrieves storage and usage statistics for collections on a specific MongoDB instance, optionally filtered by database.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiQuery({ name: "database", required: false, type: String, description: "Filter by database name" })
  @ApiResponse({ status: 200, description: "Collection statistics." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getCollections(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("database") database?: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoCollectionsQuery(id, this.getOrgId(req), database),
    );
  }

  @Get("instances/:id/collections/:database/:collection/indexes")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get index stats for a collection",
    description: "Retrieves index usage statistics for a specific collection within a specific database.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiParam({ name: "database", type: "string", description: "Database name" })
  @ApiParam({ name: "collection", type: "string", description: "Collection name" })
  @ApiResponse({ status: 200, description: "Index statistics for the collection." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance, database, or collection not found." })
  async getCollectionIndexes(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("database") database: string,
    @Param("collection") collection: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoCollectionIndexesQuery(id, this.getOrgId(req), database, collection),
    );
  }

  // -------------------------------------------------------------------------
  // WiredTiger
  // -------------------------------------------------------------------------

  @Get("instances/:id/wiredtiger")
  @RequirePermissions("monitoring:db-mongodb-community:read")
  @ApiOperation({
    summary: "Get WiredTiger storage engine metrics",
    description: "Retrieves WiredTiger cache, eviction, and checkpoint metrics for a specific MongoDB instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiResponse({ status: 200, description: "WiredTiger storage engine metrics." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getWiredTiger(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new QueryMongoWiredTigerQuery(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // LLM Analysis
  // -------------------------------------------------------------------------

  @Post("instances/:id/analyze-query")
  @RequirePermissions("monitoring:db-mongodb-community:write")
  @ApiOperation({
    summary: "Analyze a query with LLM",
    description: "Triggers an LLM-powered analysis of a specific query fingerprint, returning optimization recommendations.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        fingerprint: { type: "string", description: "Query fingerprint identifier" },
        queryText: { type: "string", description: "Optional raw query text for deeper analysis" },
      },
      required: ["fingerprint"],
    },
  })
  @ApiResponse({ status: 200, description: "LLM query analysis result." })
  @ApiResponse({ status: 400, description: "Invalid request body." })
  @ApiResponse({ status: 404, description: "Instance or query not found." })
  async analyzeQuery(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: { fingerprint: string; queryText?: string },
  ) {
    return this.commandBus.execute(
      new AnalyzeMongoQueryCommand(id, this.getOrgId(req), body.fingerprint, body.queryText),
    );
  }

  @Post("instances/:id/analyze-collection")
  @RequirePermissions("monitoring:db-mongodb-community:write")
  @ApiOperation({
    summary: "Analyze a collection with LLM",
    description: "Triggers an LLM-powered analysis of a specific collection, returning index and schema optimization recommendations.",
  })
  @ApiParam({ name: "id", type: "string", description: "MongoDB instance UUID" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        database: { type: "string", description: "Database name" },
        collection: { type: "string", description: "Collection name" },
      },
      required: ["database", "collection"],
    },
  })
  @ApiResponse({ status: 200, description: "LLM collection analysis result." })
  @ApiResponse({ status: 400, description: "Invalid request body." })
  @ApiResponse({ status: 404, description: "Instance or collection not found." })
  async analyzeCollection(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: { database: string; collection: string },
  ) {
    return this.commandBus.execute(
      new AnalyzeMongoCollectionCommand(id, this.getOrgId(req), body.database, body.collection),
    );
  }
}
