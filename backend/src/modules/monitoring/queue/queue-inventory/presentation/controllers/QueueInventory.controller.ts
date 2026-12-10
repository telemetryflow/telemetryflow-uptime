import { resolveOrganizationId } from '@/shared/utils/org-resolver';
import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { QueueInventoryService } from '../../application/queue-inventory.service';
import { ListQueueInstancesQueryDto } from '../dto/QueueInventory.dto';

@ApiTags('Queueing Monitoring — Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('queueing-monitoring/inventory')
export class QueueInventoryController {
  constructor(private readonly service: QueueInventoryService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Aggregated stats across all queue/broker instances' })
  @ApiResponse({ status: 200, description: 'Aggregated fleet stats' })
  @RequirePermissions('monitoring:queue-inventory:read')
  async getStats(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.service.getStats(orgId);
  }

  @Get()
  @ApiOperation({ summary: 'List all queue/broker instances across types' })
  @ApiQuery({ name: 'type', required: false, enum: ['kafka', 'confluent-kafka', 'rabbitmq', 'nats-core', 'nats-jetstream'] })
  @ApiQuery({ name: 'status', required: false, enum: ['healthy', 'degraded', 'unreachable', 'unknown'] })
  @ApiQuery({ name: 'search', required: false, description: 'Search by name or host' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'List of queue instances' })
  @RequirePermissions('monitoring:queue-inventory:read')
  async listInstances(
    @Request() req: any,
    @Query() query: ListQueueInstancesQueryDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.service.listInstances(orgId, {
      type: query.type,
      status: query.status,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single queue/broker instance by ID' })
  @ApiResponse({ status: 200, description: 'Instance detail' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  @RequirePermissions('monitoring:queue-inventory:read')
  async getInstance(@Request() req: any, @Param('id') id: string) {
    const orgId = resolveOrganizationId(req);
    return this.service.getInstance(id, orgId);
  }
}
