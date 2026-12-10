import {
  Body,
  Controller,
  ForbiddenException,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { PlaygroundRunnerService } from "../../application/services/PlaygroundRunner.service";
import { RunPlaygroundDto } from "../dto/RunPlayground.dto";

/**
 * AiObsPlaygroundController — LLM Playground / Model Comparison API (Wave 6).
 *
 * Route base `/api/v2/ai-obs/playground` (`v2` from the global prefix). Runs a
 * single prompt across a set of selected BYOLLM models side-by-side and returns
 * per-model response/latency/tokens/cost/status for comparison. Requires
 * `ai-obs:write`; org scope comes ONLY from the JWT context.
 */
@ApiTags("ai-obs")
@ApiBearerAuth()
@Controller("ai-obs/playground")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiObsPlaygroundController {
  constructor(private readonly runner: PlaygroundRunnerService) {}

  private orgId(user: AuthenticatedUser): string {
    if (!user?.organizationId) {
      throw new ForbiddenException(
        "Authenticated user has no organization scope",
      );
    }
    return user.organizationId;
  }

  @Post("run")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({
    summary: "Run one prompt across selected BYOLLM models (side-by-side)",
  })
  async run(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RunPlaygroundDto,
  ) {
    const data = await this.runner.run(this.orgId(user), user.userId, dto);
    return { success: true, data };
  }
}
