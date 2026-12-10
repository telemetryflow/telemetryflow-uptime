import { Injectable } from "@nestjs/common";
import { DatabaseTypeEnum } from "../../domain/value-objects/DatabaseType";
import { ProviderEnum } from "../../domain/value-objects/Provider";

export interface DatabaseTypeMetadata {
  type: string;
  label: string;
  category:
    | "relational"
    | "document"
    | "columnar"
    | "key-value"
    | "time-series";
  providers: string[];
  defaultPort: number;
  agentRequired: boolean;
  metricPrefix: string;
  connectionSchema: Record<string, unknown>;
  collectionSchema: Record<string, unknown>;
}

const BASE_CONN_SCHEMA = {
  host: { type: "string", required: true },
  port: { type: "number", required: true },
  username: { type: "string", required: true },
  password: { type: "string", required: true, secret: true },
  ssl: { type: "boolean", required: false },
};

const DATABASE_TYPE_REGISTRY: DatabaseTypeMetadata[] = [
  {
    type: DatabaseTypeEnum.MYSQL,
    label: "MySQL",
    category: "relational",
    providers: [
      ProviderEnum.SELF_HOSTED,
      ProviderEnum.DOCKER,
      ProviderEnum.KUBERNETES,
    ],
    defaultPort: 3306,
    agentRequired: true,
    metricPrefix: "db.mysql",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      databaseName: { type: "string", required: false },
    },
    collectionSchema: {
      queryAnalyticsEnabled: true,
      schemaMonitoringEnabled: true,
    },
  },
  {
    type: DatabaseTypeEnum.MARIADB,
    label: "MariaDB",
    category: "relational",
    providers: [
      ProviderEnum.SELF_HOSTED,
      ProviderEnum.DOCKER,
      ProviderEnum.KUBERNETES,
    ],
    defaultPort: 3306,
    agentRequired: true,
    metricPrefix: "db.mysql",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      databaseName: { type: "string", required: false },
    },
    collectionSchema: {
      queryAnalyticsEnabled: true,
      schemaMonitoringEnabled: true,
    },
  },
  {
    type: DatabaseTypeEnum.PERCONA,
    label: "Percona Server",
    category: "relational",
    providers: [ProviderEnum.SELF_HOSTED, ProviderEnum.DOCKER],
    defaultPort: 3306,
    agentRequired: true,
    metricPrefix: "db.mysql",
    connectionSchema: { ...BASE_CONN_SCHEMA },
    collectionSchema: { queryAnalyticsEnabled: true },
  },
  {
    type: DatabaseTypeEnum.POSTGRESQL,
    label: "PostgreSQL",
    category: "relational",
    providers: [
      ProviderEnum.SELF_HOSTED,
      ProviderEnum.DOCKER,
      ProviderEnum.KUBERNETES,
    ],
    defaultPort: 5432,
    agentRequired: true,
    metricPrefix: "db.postgresql",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      databaseName: { type: "string", required: false },
      sslMode: { type: "string", required: false },
    },
    collectionSchema: {
      queryAnalyticsEnabled: true,
      schemaMonitoringEnabled: true,
    },
  },
  {
    type: DatabaseTypeEnum.MONGODB,
    label: "MongoDB",
    category: "document",
    providers: [
      ProviderEnum.SELF_HOSTED,
      ProviderEnum.DOCKER,
      ProviderEnum.KUBERNETES,
    ],
    defaultPort: 27017,
    agentRequired: true,
    metricPrefix: "db.mongodb",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      authMechanism: { type: "string", required: false },
      authSource: { type: "string", required: false },
      connectionString: { type: "string", required: false },
    },
    collectionSchema: { queryAnalyticsEnabled: true },
  },
  {
    type: DatabaseTypeEnum.MONGODB_ATLAS,
    label: "MongoDB Atlas",
    category: "document",
    providers: [ProviderEnum.MONGODB_ATLAS],
    defaultPort: 27017,
    agentRequired: false,
    metricPrefix: "db.mongodb",
    connectionSchema: {
      apiKey: { type: "string", required: true, secret: true },
      apiSecret: { type: "string", required: true, secret: true },
      connectionString: { type: "string", required: false },
    },
    collectionSchema: {},
  },
  {
    type: DatabaseTypeEnum.RDS_MYSQL,
    label: "Amazon RDS MySQL",
    category: "relational",
    providers: [ProviderEnum.AWS_RDS],
    defaultPort: 3306,
    agentRequired: true,
    metricPrefix: "db.mysql",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      accessKeyId: { type: "string", required: false, secret: true },
      secretAccessKey: { type: "string", required: false, secret: true },
      roleArn: { type: "string", required: false },
    },
    collectionSchema: { queryAnalyticsEnabled: true },
  },
  {
    type: DatabaseTypeEnum.RDS_MARIADB,
    label: "Amazon RDS MariaDB",
    category: "relational",
    providers: [ProviderEnum.AWS_RDS],
    defaultPort: 3306,
    agentRequired: true,
    metricPrefix: "db.mysql",
    connectionSchema: { ...BASE_CONN_SCHEMA },
    collectionSchema: {},
  },
  {
    type: DatabaseTypeEnum.AURORA_MYSQL,
    label: "Amazon Aurora MySQL",
    category: "relational",
    providers: [ProviderEnum.AWS_AURORA],
    defaultPort: 3306,
    agentRequired: true,
    metricPrefix: "db.mysql",
    connectionSchema: { ...BASE_CONN_SCHEMA },
    collectionSchema: { queryAnalyticsEnabled: true },
  },
  {
    type: DatabaseTypeEnum.AURORA_POSTGRESQL,
    label: "Amazon Aurora PostgreSQL",
    category: "relational",
    providers: [ProviderEnum.AWS_AURORA],
    defaultPort: 5432,
    agentRequired: true,
    metricPrefix: "db.postgresql",
    connectionSchema: { ...BASE_CONN_SCHEMA },
    collectionSchema: { queryAnalyticsEnabled: true },
  },
  {
    type: DatabaseTypeEnum.DYNAMODB,
    label: "Amazon DynamoDB",
    category: "key-value",
    providers: [ProviderEnum.AWS_DYNAMODB],
    defaultPort: 443,
    agentRequired: false,
    metricPrefix: "db.dynamodb",
    connectionSchema: {
      accessKeyId: { type: "string", required: true, secret: true },
      secretAccessKey: { type: "string", required: true, secret: true },
      roleArn: { type: "string", required: false },
      region: { type: "string", required: true },
    },
    collectionSchema: {},
  },
  {
    type: DatabaseTypeEnum.CLICKHOUSE,
    label: "ClickHouse",
    category: "columnar",
    providers: [
      ProviderEnum.SELF_HOSTED,
      ProviderEnum.DOCKER,
      ProviderEnum.KUBERNETES,
    ],
    defaultPort: 8123,
    agentRequired: true,
    metricPrefix: "db.clickhouse",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      databaseName: { type: "string", required: false },
    },
    collectionSchema: {},
  },
  {
    type: DatabaseTypeEnum.COCKROACHDB,
    label: "CockroachDB",
    category: "relational",
    providers: [ProviderEnum.SELF_HOSTED, ProviderEnum.DOCKER],
    defaultPort: 26257,
    agentRequired: true,
    metricPrefix: "db.cockroachdb",
    connectionSchema: { ...BASE_CONN_SCHEMA },
    collectionSchema: {},
  },
  {
    type: DatabaseTypeEnum.TIMESCALEDB,
    label: "TimescaleDB",
    category: "time-series",
    providers: [ProviderEnum.SELF_HOSTED, ProviderEnum.DOCKER],
    defaultPort: 5432,
    agentRequired: true,
    metricPrefix: "db.postgresql",
    connectionSchema: { ...BASE_CONN_SCHEMA },
    collectionSchema: { queryAnalyticsEnabled: true },
  },
  {
    type: DatabaseTypeEnum.SQLITE3,
    label: "SQLite3",
    category: "relational",
    providers: [ProviderEnum.SELF_HOSTED],
    defaultPort: 0,
    agentRequired: true,
    metricPrefix: "db.sqlite3",
    connectionSchema: { filePath: { type: "string", required: true } },
    collectionSchema: {},
  },
  {
    type: DatabaseTypeEnum.MSSQL,
    label: "SQL Server",
    category: "relational",
    providers: [ProviderEnum.SELF_HOSTED, ProviderEnum.DOCKER],
    defaultPort: 1433,
    agentRequired: true,
    metricPrefix: "db.mssql",
    connectionSchema: {
      ...BASE_CONN_SCHEMA,
      authType: { type: "string", required: false },
    },
    collectionSchema: {
      queryAnalyticsEnabled: true,
      schemaMonitoringEnabled: true,
    },
  },
];

@Injectable()
export class TypeMetadataRegistryService {
  getByType(type: string): DatabaseTypeMetadata | undefined {
    return DATABASE_TYPE_REGISTRY.find((t) => t.type === type);
  }

  getConnectionSchema(type: string): Record<string, unknown> {
    return this.getByType(type)?.connectionSchema ?? {};
  }

  getCollectionSchema(type: string): Record<string, unknown> {
    return this.getByType(type)?.collectionSchema ?? {};
  }

  getAllTypes(): DatabaseTypeMetadata[] {
    return DATABASE_TYPE_REGISTRY;
  }

  getAllProviders(): string[] {
    return Object.values(ProviderEnum);
  }
}
