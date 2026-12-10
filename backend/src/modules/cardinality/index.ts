/**
 * Cardinality module — unified cardinality observability & dynamic
 * filter/index tiering.
 *
 * Wave 1 (this): PG + ClickHouse catalog/profiler store layer + signal-table
 * registration seed. Profiler scheduler, filter-usage miner, policy engine,
 * API, and UI arrive in later waves (see
 * docs/modules/planning/cardinality-observability.md).
 */
export * from './domain';
export * from './application';
export * from './infrastructure';
export * from './presentation';
