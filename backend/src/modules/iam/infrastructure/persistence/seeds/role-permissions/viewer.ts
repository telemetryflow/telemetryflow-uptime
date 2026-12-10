/**
 * Viewer (Tier 4) permissions.
 *
 * Organization scope (~28%): read-only across all resources.
 */

export const viewerPermissions: string[] = [
  // Read-only across all resources
  "users:read",
  "roles:read",
  "permissions:read",
  "organizations:read",
  "workspaces:read",
  "tenants:read",
  "groups:read",
  "regions:read",
  // Tenancy aliases — read only
  "region:read",
  "organization:read",
  "workspace:read",
  "tenant:read",
  "telemetry:read",
  "ai-obs:read",
  "cardinality:read",
  "rum:read",
  "dashboard:read",
  // Monitoring - read only
  "monitoring:agent:read",
  "monitoring:vm:read",
  "monitoring:kubernetes:read",
  "monitoring:uptime:read",
  "monitoring:status-page:read",
  "monitoring:service-map:read",
  "monitoring:service-intelligence:read",
  "errors:read",
  "deployments:read",
  "monitoring:network-map:read",
  // Network Inventory - read only
  "monitoring:net-inventory:read",
  "monitoring:network:topology:read",
  "monitoring:network:interfaces:read",
  "monitoring:network:flows:read",
  // Network Infrastructure Console (NIC) - read only
  "network-infra:overview:read",
  "network-infra:devices:read",
  "network-infra:sensors:read",
  "network-infra:templates:read",
  // Firewall Monitoring (FWM) - read only
  "firewall:overview:read",
  "firewall:devices:read",
  "firewall:threats:read",
  "firewall:rules:read",
  "firewall:sessions:read",
  // Kubernetes Topology (K8S) - read-only
  "k8s:topology:read",
  "k8s:topology:diff:read",
  "k8s:policy-effect:read",
  // Kubernetes Traffic (K8S) - read-only
  "k8s:traffic:read",
  // OT / Industrial Monitoring (OTM) - read only
  "ot:overview:read",
  "ot:devices:read",
  "ot:tags:read",
  "ot:assets:read",
  "ot:alarms:read",
  "ot:purdue:read",
  // DB Monitoring - read only
  "monitoring:db-inventory:read",
  "monitoring:db-mysql:read",
  "monitoring:db-mariadb:read",
  "monitoring:db-percona:read",
  "monitoring:db-postgresql:read",
  "monitoring:db-clickhouse:read",
  "monitoring:db-timescaledb:read",
  "monitoring:db-mssql:read",
  "monitoring:db-sqlite3:read",
  "monitoring:db-mongodb-community:read",
  "monitoring:db-mongodb-atlas:read",
  "monitoring:db-aws-rds-mysql:read",
  "monitoring:db-aws-rds-aurora:read",
  "monitoring:db-aws-dynamodb:read",
  "monitoring:db-cockroachdb:read",
  "monitoring:db-aws-rds-postgresql:read",
  "monitoring:db-qan:read",
  // Cache Monitoring - read only
  "monitoring:cache-redis:read",
  "monitoring:cache-memcache:read",
  "monitoring:cache-valkey:read",
  // Queue Monitoring - read only
  "monitoring:queue-kafka:read",
  "monitoring:queue-confluent-kafka:read",
  "monitoring:queue-rabbitmq:read",
  "monitoring:queue-nats-core:read",
  "monitoring:queue-nats-jetstream:read",
  "monitoring:queue-mqtt:read",
  "monitoring:queue-pubsub:read",
  // Alerts - read only
  "alert:read",
  // Reports - read only
  "reports:read",
  // Notifications - read only
  "notifications:read",
  // API Keys - read only
  "api-keys:read",
  // Retention - read only
  "retention:read",
  // Subscription - read only
  "subscription:read",
  // AI Assistant - read only
  "ai-assistant:read",
  // LLM - read + chat only
  "llm:read",
  "llm:chat",
  // Data Masking - read only
  "data-masking:read",
  // AI Intelligence - read only
  "ai-intelligence:read",
];
