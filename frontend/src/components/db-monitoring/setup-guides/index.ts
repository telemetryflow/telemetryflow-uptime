import type { DatabaseInstance, Provider } from "@/types/db-monitoring-inventory";
import type { GuideBuilder, GuideContext, SetupGuide } from "./types";

import { buildMysqlFamilyGuide } from "./mysql-family";
import { buildPostgresqlGuide } from "./postgresql";
import { buildTimescaledbGuide } from "./timescaledb";
import { buildCockroachdbGuide } from "./cockroachdb";
import { buildClickhouseGuide } from "./clickhouse";
import { buildMongodbGuide } from "./mongodb";
import { buildMssqlGuide } from "./mssql";
import { buildSqlite3Guide } from "./sqlite3";
import { buildDynamodbGuide } from "./dynamodb";
import { buildAwsRdsPostgresqlGuide } from "./aws-rds-postgresql";
import { buildAuroraPiGuide } from "./aurora-pi";
import { buildRedisGuide } from "./redis";
import { buildValkeyGuide } from "./valkey";
import { buildMemcacheGuide } from "./memcache";
import { buildKafkaGuide } from "./kafka";
import { buildConfluentKafkaGuide } from "./confluent-kafka";
import { buildRabbitMqGuide } from "./rabbitmq";
import { buildRedisPubSubGuide } from "./redis-pubsub";
import { buildMqttGuide } from "./mqtt";
import { buildGooglePubSubGuide } from "./google-pubsub";
import { buildNatsCoreGuide } from "./nats-core";
import { buildNatsJetStreamGuide } from "./nats-jetstream";
import { buildUnknownGuide } from "./unknown";

const CLOUD_PROVIDERS: Provider[] = [
  "aws-rds",
  "aws-aurora",
  "gcp-cloudsql",
  "gcp-alloydb",
  "azure-sql",
  "azure-managed-instance",
];

type DbGroup =
  | "mysql-family"
  | "postgresql"
  | "timescaledb"
  | "cockroachdb"
  | "rds-postgresql"
  | "aurora-pi"
  | "clickhouse"
  | "mongodb"
  | "mssql"
  | "sqlite3"
  | "dynamodb"
  | "redis"
  | "valkey"
  | "memcache"
  | "kafka"
  | "confluent-kafka"
  | "rabbitmq"
  | "redis-pubsub"
  | "mqtt"
  | "google-pubsub"
  | "nats-core"
  | "nats-jetstream"
  | "unknown";

/**
 * Map a DatabaseInstance.type (which may include future cache/queue/pubsub/nats
 * engine codes) to a setup-guide group. New engine types should be added here.
 */
function resolveGroup(type: DatabaseInstance["type"]): DbGroup {
  switch (type) {
    case "mysql":
    case "mariadb":
    case "percona":
    case "rds-mysql":
    case "rds-mariadb":
    case "aurora-mysql":
      return "mysql-family";
    case "postgresql":
      return "postgresql";
    case "timescaledb":
      return "timescaledb";
    case "cockroachdb":
      return "cockroachdb";
    case "aurora-postgresql":
      return "aurora-pi";
    case "clickhouse":
      return "clickhouse";
    case "mongodb":
    case "mongodb-atlas":
      return "mongodb";
    case "mssql":
      return "mssql";
    case "sqlite3":
      return "sqlite3";
    case "dynamodb":
      return "dynamodb";
    // Cache / Queue / Pub/Sub / NATS engines (not in the legacy DatabaseType
    // union yet — the dispatcher also accepts unknown string values).
    case "redis" as DatabaseInstance["type"]:
      return "redis";
    case "valkey" as DatabaseInstance["type"]:
      return "valkey";
    case "memcache" as DatabaseInstance["type"]:
      return "memcache";
    case "kafka" as DatabaseInstance["type"]:
      return "kafka";
    case "confluent-kafka" as DatabaseInstance["type"]:
      return "confluent-kafka";
    case "rabbitmq" as DatabaseInstance["type"]:
      return "rabbitmq";
    case "redis-pubsub" as DatabaseInstance["type"]:
      return "redis-pubsub";
    case "mqtt" as DatabaseInstance["type"]:
      return "mqtt";
    case "google-pubsub" as DatabaseInstance["type"]:
      return "google-pubsub";
    case "nats-core" as DatabaseInstance["type"]:
      return "nats-core";
    case "nats-jetstream" as DatabaseInstance["type"]:
      return "nats-jetstream";
    default:
      return "unknown";
  }
}

const BUILDERS: Record<DbGroup, GuideBuilder> = {
  "mysql-family": buildMysqlFamilyGuide,
  postgresql: buildPostgresqlGuide,
  timescaledb: buildTimescaledbGuide,
  cockroachdb: buildCockroachdbGuide,
  "rds-postgresql": buildAwsRdsPostgresqlGuide,
  "aurora-pi": buildAuroraPiGuide,
  clickhouse: buildClickhouseGuide,
  mongodb: buildMongodbGuide,
  mssql: buildMssqlGuide,
  sqlite3: buildSqlite3Guide,
  dynamodb: buildDynamodbGuide,
  redis: buildRedisGuide,
  valkey: buildValkeyGuide,
  memcache: buildMemcacheGuide,
  kafka: buildKafkaGuide,
  "confluent-kafka": buildConfluentKafkaGuide,
  rabbitmq: buildRabbitMqGuide,
  "redis-pubsub": buildRedisPubSubGuide,
  mqtt: buildMqttGuide,
  "google-pubsub": buildGooglePubSubGuide,
  "nats-core": buildNatsCoreGuide,
  "nats-jetstream": buildNatsJetStreamGuide,
  unknown: buildUnknownGuide,
};

const DB_TYPE_LABELS: Record<string, string> = {
  mysql: "MySQL",
  mariadb: "MariaDB",
  percona: "Percona Server",
  "rds-mysql": "Amazon RDS for MySQL",
  "rds-mariadb": "Amazon RDS for MariaDB",
  "aurora-mysql": "Amazon Aurora MySQL",
  postgresql: "PostgreSQL",
  "aurora-postgresql": "Amazon Aurora PostgreSQL",
  timescaledb: "TimescaleDB",
  cockroachdb: "CockroachDB",
  clickhouse: "ClickHouse",
  mongodb: "MongoDB Community",
  "mongodb-atlas": "MongoDB Atlas",
  mssql: "Microsoft SQL Server",
  sqlite3: "SQLite",
  dynamodb: "Amazon DynamoDB",
  redis: "Redis Cache",
  valkey: "Valkey Cache",
  memcache: "Memcached Cache",
  kafka: "Apache Kafka",
  "confluent-kafka": "Confluent Kafka",
  rabbitmq: "RabbitMQ",
  "redis-pubsub": "Redis Pub/Sub",
  mqtt: "MQTT Broker",
  "google-pubsub": "Google Cloud Pub/Sub",
  "nats-core": "NATS Core",
  "nats-jetstream": "NATS JetStream",
};

export function resolveDbGroup(instance: DatabaseInstance): DbGroup {
  return resolveGroup(instance.type);
}

export function resolveDbTypeLabel(instance: DatabaseInstance): string {
  return DB_TYPE_LABELS[instance.type] ?? instance.type;
}

export function isCloudProvider(instance: DatabaseInstance): boolean {
  return CLOUD_PROVIDERS.includes(instance.provider);
}

export function resolveSetupGuide(instance: DatabaseInstance): SetupGuide {
  const ctx: GuideContext = {
    instance,
    isCloudProvider: isCloudProvider(instance),
    dbTypeLabel: resolveDbTypeLabel(instance),
  };
  const group = resolveGroup(instance.type);
  return BUILDERS[group](ctx);
}

export * from "./types";
