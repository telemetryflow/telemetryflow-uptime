import { resolveOrganizationId } from '@/shared/utils/org-resolver';
import {
  Controller,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  UseGuards,
  Request,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CacheInventoryService } from '../../application/cache-inventory.service';
import {
  ListCacheInventoryQueryDto,
  type CacheType,
} from '../dto/CacheInventory.dto';

@ApiTags('Cache Monitoring — Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('cache-monitoring/inventory')
export class CacheInventoryController {
  constructor(private readonly service: CacheInventoryService) {}

  // ---------------------------------------------------------------------------
  // Aggregated Stats
  // ---------------------------------------------------------------------------

  @Get('stats')
  @ApiOperation({ summary: 'Get aggregated cache inventory stats across all cache types' })
  @ApiResponse({ status: 200, description: 'Aggregated counts by type and health status' })
  @RequirePermissions('monitoring:cache-inventory:read')
  async getStats(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.service.getStats(orgId);
  }

  // ---------------------------------------------------------------------------
  // List
  // ---------------------------------------------------------------------------

  @Get()
  @ApiOperation({ summary: 'List all cache instances (Redis, Memcache, Valkey)' })
  @ApiQuery({ name: 'type', required: false, description: 'Comma-separated types: redis,memcache,valkey' })
  @ApiQuery({ name: 'status', required: false, description: 'Comma-separated: healthy,degraded,unreachable,unknown' })
  @ApiQuery({ name: 'search', required: false, description: 'Search by name or host' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default 1)' })
  @ApiQuery({ name: 'pageSize', required: false, type: Number, description: 'Page size (default 50, max 500)' })
  @ApiResponse({ status: 200, description: 'Paginated list of cache instances' })
  @RequirePermissions('monitoring:cache-inventory:read')
  async listInstances(@Request() req: any, @Query() query: ListCacheInventoryQueryDto) {
    const orgId = resolveOrganizationId(req);
    const types = query.type
      ? (query.type.split(',').map((t) => t.trim()).filter(Boolean) as CacheType[])
      : undefined;
    const statuses = query.status
      ? query.status.split(',').map((s) => s.trim()).filter(Boolean)
      : undefined;

    return this.service.listInstances(orgId, {
      types,
      statuses,
      search: query.search?.trim() || undefined,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 50,
    });
  }

  // ---------------------------------------------------------------------------
  // Detail
  // ---------------------------------------------------------------------------

  @Get(':id')
  @ApiOperation({ summary: 'Get a single cache instance by ID (searches all cache types)' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Cache instance detail' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  @RequirePermissions('monitoring:cache-inventory:read')
  async getInstance(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const orgId = resolveOrganizationId(req);
    const instance = await this.service.getInstance(id, orgId);
    if (!instance) {
      throw new NotFoundException(`Cache instance ${id} not found`);
    }
    return { instance };
  }
}
