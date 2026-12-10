/**
 * Permission definitions barrel.
 *
 * Aggregates all feature-based permission definition files and exports a
 * combined `allPermissions` array used by `06-PermissionsSeed`.
 */

export type { PermissionDef } from "./core-iam";

export { coreIamPermissions } from "./core-iam";
export { tenancyPermissions } from "./tenancy";
export { telemetryPermissions } from "./telemetry";
export { monitoringInfraPermissions } from "./monitoring-infra";
export { monitoringDatabasePermissions } from "./monitoring-database";
export { monitoringCachePermissions } from "./monitoring-cache";
export { monitoringQueuePermissions } from "./monitoring-queue";
export { errorTrackingPermissions } from "./error-tracking";
export { deploymentTrackingPermissions } from "./deployment-tracking";
export { firewallPermissions } from "./firewall";
export { kubernetesTopologyPermissions } from "./kubernetes-topology";
export { kubernetesTrafficPermissions } from "./kubernetes-traffic";
export { otPermissions } from "./ot";
export { platformPermissions } from "./platform";

import { coreIamPermissions } from "./core-iam";
import { tenancyPermissions } from "./tenancy";
import { telemetryPermissions } from "./telemetry";
import { monitoringInfraPermissions } from "./monitoring-infra";
import { monitoringDatabasePermissions } from "./monitoring-database";
import { monitoringCachePermissions } from "./monitoring-cache";
import { monitoringQueuePermissions } from "./monitoring-queue";
import { errorTrackingPermissions } from "./error-tracking";
import { deploymentTrackingPermissions } from "./deployment-tracking";
import { firewallPermissions } from "./firewall";
import { kubernetesTopologyPermissions } from "./kubernetes-topology";
import { kubernetesTrafficPermissions } from "./kubernetes-traffic";
import { otPermissions } from "./ot";
import { platformPermissions } from "./platform";

/**
 * All permission definitions, in canonical seed order.
 */
export const allPermissions = [
  ...coreIamPermissions,
  ...tenancyPermissions,
  ...telemetryPermissions,
  ...monitoringInfraPermissions,
  ...monitoringDatabasePermissions,
  ...monitoringCachePermissions,
  ...monitoringQueuePermissions,
  ...errorTrackingPermissions,
  ...deploymentTrackingPermissions,
  ...firewallPermissions,
  ...kubernetesTopologyPermissions,
  ...kubernetesTrafficPermissions,
  ...otPermissions,
  ...platformPermissions,
];
