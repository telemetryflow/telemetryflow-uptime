import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { REQUIRES_FEATURE_KEY } from "./requires-feature.decorator";
import { SubscriptionService } from "@/modules/subscription/infrastructure/services/SubscriptionService";
import { resolveOrganizationId } from "@/shared/utils/org-resolver";

/**
 * Shared entitlement guard — enforces `@RequiresFeature(code)` by checking the
 * caller's organization plan through `SubscriptionService.hasFeature`.
 *
 * Any module that uses this guard MUST import `SubscriptionModule` (which
 * exports `SubscriptionService`) and register `FeatureGuard` as a provider.
 * Cloned from the `PermissionsGuard` pattern so gating is consistent app-wide.
 */
@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly subscriptionService: SubscriptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.getAllAndOverride<string>(
      REQUIRES_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No feature required → not gated.
    if (!requiredFeature) return true;

    const request = context.switchToHttp().getRequest();
    const organizationId =
      request.user?.organizationId || resolveOrganizationId(request);

    if (!organizationId) {
      throw new ForbiddenException(
        "Organization context is required for this feature",
      );
    }

    const allowed = await this.subscriptionService.hasFeature(
      organizationId,
      requiredFeature,
    );

    if (!allowed) {
      throw new ForbiddenException(
        `Your current plan does not include "${requiredFeature}". Upgrade your subscription to access this feature.`,
      );
    }

    return true;
  }
}
