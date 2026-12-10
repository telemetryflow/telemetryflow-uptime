import { SetMetadata } from "@nestjs/common";

/** Metadata key holding the required subscription feature code for a route/controller. */
export const REQUIRES_FEATURE_KEY = "requiresFeature";

/**
 * Gate a controller or handler behind a paid subscription feature.
 *
 * Pair with `FeatureGuard` (and the usual `JwtAuthGuard`):
 *
 *   @UseGuards(JwtAuthGuard, PermissionsGuard, FeatureGuard)
 *   @RequiresFeature("incident_response")
 *   @Controller("irm/incidents")
 *   export class IncidentsController { ... }
 *
 * The guard resolves the caller's organization from the JWT and checks the
 * org's active plan via `SubscriptionService.hasFeature(orgId, code)`.
 */
export const RequiresFeature = (featureCode: string) =>
  SetMetadata(REQUIRES_FEATURE_KEY, featureCode);
