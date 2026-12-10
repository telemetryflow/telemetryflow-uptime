import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from "@nestjs/swagger";
import { GetDashboardByTokenQuery } from "../../application";
import { DashboardResponseDto } from "../dto";
import { Public } from "@/shared/security/route-security";

@ApiTags("Public Dashboards")
@Controller("public/dashboards")
@UseGuards(ThrottlerGuard)
export class PublicDashboardController {
  constructor(private readonly queryBus: QueryBus) {}

  @Public("share-token protected public view")
  @Get(":token")
  // Unauthenticated endpoint — throttle to blunt token-enumeration / DDoS.
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: "Get public dashboard by share token" })
  @ApiParam({ name: "token", description: "Public share token" })
  @ApiResponse({
    status: 200,
    description: "Public dashboard",
    type: DashboardResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: "Dashboard not found or not public",
  })
  async getByToken(
    @Param("token") token: string,
  ): Promise<DashboardResponseDto> {
    const query = new GetDashboardByTokenQuery(token);
    const dashboard: DashboardResponseDto = await this.queryBus.execute(query);
    // Anyone with the link reads this: no tenant or user identifiers.
    return { ...dashboard, organizationId: undefined, createdBy: undefined };
  }
}
