/**
 * Alert Rules Library
 * Pre-configured alert rule templates based on awesome-prometheus-alerts
 * @see https://samber.github.io/awesome-prometheus-alerts/
 */

// Types & Interfaces
export * from './types';

// Rule Categories
export * from './categories/host-hardware';
export * from './categories/containers';
export * from './categories/kubernetes';
export * from './categories/databases';
export * from './categories/message-queues';
export * from './categories/web-servers';
export * from './categories/network-security';
export * from './categories/storage';
export * from './categories/observability';
export * from './categories/clickhouse';

// Databases (extended engines)
export * from './categories/timescaledb';
export * from './categories/cockroachdb';
export * from './categories/mssql';
export * from './categories/dynamodb';
export * from './categories/aurora';
export * from './categories/rds-mysql';
export * from './categories/rds-postgresql';
export * from './categories/mongodb-atlas';

// Cache
export * from './categories/valkey';
export * from './categories/memcache';

// Message Queues (extended)
export * from './categories/confluent-kafka';
export * from './categories/mqtt';
export * from './categories/nats-jetstream';
export * from './categories/pubsub';

// TelemetryFlow Platform
export * from './categories/tfo-agent';
export * from './categories/tfo-collector';

// Utilities
export * from './utils/rule-builder';
export * from './utils/condition-builder';

// Registry
export { AlertRulesRegistry, getRulesByCategory, getAllRules, getRuleById } from './registry';
