/**
 * Permission definitions barrel.
 *
 * Aggregates all feature-based permission definition files and exports a
 * combined `allPermissions` array used by `06-PermissionsSeed`.
 */

export type { PermissionDef } from "./core-iam";

export { coreIamPermissions } from "./core-iam";
export { tenancyPermissions } from "./tenancy";
export { monitoringUptimePermissions } from "./monitoring-uptime";
export { platformPermissions } from "./platform";

import { coreIamPermissions } from "./core-iam";
import { tenancyPermissions } from "./tenancy";
import { monitoringUptimePermissions } from "./monitoring-uptime";
import { platformPermissions } from "./platform";

/**
 * All permission definitions, in canonical seed order.
 */
export const allPermissions = [
  ...coreIamPermissions,
  ...tenancyPermissions,
  ...monitoringUptimePermissions,
  ...platformPermissions,
];
