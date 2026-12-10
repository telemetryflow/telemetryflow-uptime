export enum DatabaseTypeEnum {
  MYSQL = 'mysql',
  MARIADB = 'mariadb',
  PERCONA = 'percona',
  POSTGRESQL = 'postgresql',
  MONGODB = 'mongodb',
  MONGODB_ATLAS = 'mongodb-atlas',
  RDS_MYSQL = 'rds-mysql',
  RDS_MARIADB = 'rds-mariadb',
  AURORA_MYSQL = 'aurora-mysql',
  AURORA_POSTGRESQL = 'aurora-postgresql',
  DYNAMODB = 'dynamodb',
  CLICKHOUSE = 'clickhouse',
  COCKROACHDB = 'cockroachdb',
  TIMESCALEDB = 'timescaledb',
  SQLITE3 = 'sqlite3',
  MSSQL = 'mssql',
}

export type DatabaseType = DatabaseTypeEnum;

export const DatabaseTypeHelpers = {
  isRelational: (t: DatabaseType) =>
    [
      DatabaseTypeEnum.MYSQL,
      DatabaseTypeEnum.MARIADB,
      DatabaseTypeEnum.PERCONA,
      DatabaseTypeEnum.POSTGRESQL,
      DatabaseTypeEnum.RDS_MYSQL,
      DatabaseTypeEnum.RDS_MARIADB,
      DatabaseTypeEnum.AURORA_MYSQL,
      DatabaseTypeEnum.AURORA_POSTGRESQL,
      DatabaseTypeEnum.COCKROACHDB,
      DatabaseTypeEnum.TIMESCALEDB,
      DatabaseTypeEnum.SQLITE3,
      DatabaseTypeEnum.MSSQL,
    ].includes(t),

  isDocument: (t: DatabaseType) =>
    [DatabaseTypeEnum.MONGODB, DatabaseTypeEnum.MONGODB_ATLAS].includes(t),

  isAWS: (t: DatabaseType) =>
    [
      DatabaseTypeEnum.RDS_MYSQL,
      DatabaseTypeEnum.RDS_MARIADB,
      DatabaseTypeEnum.AURORA_MYSQL,
      DatabaseTypeEnum.AURORA_POSTGRESQL,
      DatabaseTypeEnum.DYNAMODB,
    ].includes(t),

  isAgentRequired: (t: DatabaseType) =>
    ![DatabaseTypeEnum.MONGODB_ATLAS, DatabaseTypeEnum.DYNAMODB].includes(t),

  defaultPort: (t: DatabaseType): number => {
    const ports: Partial<Record<DatabaseType, number>> = {
      mysql: 3306,
      mariadb: 3306,
      percona: 3306,
      postgresql: 5432,
      mongodb: 27017,
      'mongodb-atlas': 27017,
      'rds-mysql': 3306,
      'rds-mariadb': 3306,
      'aurora-mysql': 3306,
      'aurora-postgresql': 5432,
      dynamodb: 443,
      clickhouse: 8123,
      cockroachdb: 26257,
      timescaledb: 5432,
      sqlite3: 0,
      mssql: 1433,
    };
    return ports[t] ?? 5432;
  },

  metricPrefix: (t: DatabaseType): string => {
    const prefixes: Partial<Record<DatabaseType, string>> = {
      mysql: 'db.mysql',
      mariadb: 'db.mysql',
      percona: 'db.mysql',
      postgresql: 'db.postgresql',
      mongodb: 'db.mongodb',
      'mongodb-atlas': 'db.mongodb',
      'rds-mysql': 'db.mysql',
      'rds-mariadb': 'db.mysql',
      'aurora-mysql': 'db.mysql',
      'aurora-postgresql': 'db.postgresql',
      dynamodb: 'db.dynamodb',
      clickhouse: 'db.clickhouse',
      cockroachdb: 'db.cockroachdb',
      timescaledb: 'db.postgresql',
      sqlite3: 'db.sqlite3',
      mssql: 'db.mssql',
    };
    return prefixes[t] ?? 'db.generic';
  },
};
