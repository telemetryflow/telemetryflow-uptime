/**
 * Shared unit converters for resource quantities (CPU / memory).
 *
 * The TFO agent sends raw numeric quantities (memory in bytes, CPU in
 * millicores); read models often need mebibytes / cores. Keep these conversions
 * in ONE place so pods, deployments, nodes, PV/PVC read paths agree.
 */

const BYTES_PER_MI = 1024 * 1024;
const BYTES_PER_GI = 1024 * 1024 * 1024;

/** Convert a byte count to mebibytes (Mi). Non-finite / negative → 0. */
export function bytesToMi(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n / BYTES_PER_MI : 0;
}

/** Convert a byte count to gibibytes (Gi). Non-finite / negative → 0. */
export function bytesToGi(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n / BYTES_PER_GI : 0;
}

/** Convert millicores to cores. Non-finite / negative → 0. */
export function milliCoresToCores(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n / 1000 : 0;
}
