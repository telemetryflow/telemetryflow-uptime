import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

@ApiTags('DB Monitoring - TimescaleDB')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('db-monitoring/timescaledb')
export class TimescaledbMonitoringController {
  @Get('health')
  @ApiOperation({ summary: 'Health check for TimescaleDB monitoring module' })
  @ApiResponse({ status: 200, description: 'Module is healthy' })
  async health() {
    return { status: 'ok', module: 'db-timescaledb', timestamp: new Date().toISOString(), message: 'Use the dedicated timescaledb module endpoints' };
  }
}
