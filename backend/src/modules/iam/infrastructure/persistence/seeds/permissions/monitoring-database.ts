/**
 * Database monitoring permission definitions.
 *
 * Covers: DB Inventory, MySQL, MariaDB, Percona, PostgreSQL, ClickHouse, QAN,
 * TimescaleDB, MSSQL, SQLite3, MongoDB Community, MongoDB Atlas, CockroachDB,
 * AWS RDS MySQL/Aurora/PostgreSQL, AWS DynamoDB.
 */

import type { PermissionDef } from "./core-iam";

export const monitoringDatabasePermissions: PermissionDef[] = [
  // Monitoring - DB Inventory
  {
    name: "monitoring:db-inventory:read",
    description: "View database inventory and instances",
    resource: "monitoring:db-inventory",
    action: "read",
  },
  {
    name: "monitoring:db-inventory:write",
    description: "Add and manage database instances",
    resource: "monitoring:db-inventory",
    action: "write",
  },
  {
    name: "monitoring:db-inventory:delete",
    description: "Remove database instances",
    resource: "monitoring:db-inventory",
    action: "delete",
  },

  // Monitoring - DB MySQL
  {
    name: "monitoring:db-mysql:read",
    description: "View MySQL database monitoring metrics and queries",
    resource: "monitoring:db-mysql",
    action: "read",
  },
  {
    name: "monitoring:db-mysql:write",
    description: "Manage MySQL database monitoring configuration",
    resource: "monitoring:db-mysql",
    action: "write",
  },
  {
    name: "monitoring:db-mysql:delete",
    description: "Delete MySQL database monitoring data",
    resource: "monitoring:db-mysql",
    action: "delete",
  },

  // Monitoring - DB MariaDB
  {
    name: "monitoring:db-mariadb:read",
    description: "View MariaDB database monitoring metrics and queries",
    resource: "monitoring:db-mariadb",
    action: "read",
  },
  {
    name: "monitoring:db-mariadb:write",
    description: "Manage MariaDB database monitoring configuration",
    resource: "monitoring:db-mariadb",
    action: "write",
  },
  {
    name: "monitoring:db-mariadb:delete",
    description: "Delete MariaDB database monitoring data",
    resource: "monitoring:db-mariadb",
    action: "delete",
  },

  // Monitoring - DB Percona
  {
    name: "monitoring:db-percona:read",
    description:
      "View Percona Server monitoring metrics, QRT, PXC, Thread Pool",
    resource: "monitoring:db-percona",
    action: "read",
  },
  {
    name: "monitoring:db-percona:write",
    description: "Manage Percona Server monitoring configuration",
    resource: "monitoring:db-percona",
    action: "write",
  },
  {
    name: "monitoring:db-percona:delete",
    description: "Delete Percona Server monitoring data",
    resource: "monitoring:db-percona",
    action: "delete",
  },

  // Monitoring - DB PostgreSQL
  {
    name: "monitoring:db-postgresql:read",
    description: "View PostgreSQL database monitoring metrics and queries",
    resource: "monitoring:db-postgresql",
    action: "read",
  },
  {
    name: "monitoring:db-postgresql:write",
    description: "Manage PostgreSQL database monitoring configuration",
    resource: "monitoring:db-postgresql",
    action: "write",
  },
  {
    name: "monitoring:db-postgresql:delete",
    description: "Delete PostgreSQL database monitoring data",
    resource: "monitoring:db-postgresql",
    action: "delete",
  },

  // Monitoring - DB ClickHouse
  {
    name: "monitoring:db-clickhouse:read",
    description: "View ClickHouse database monitoring metrics and queries",
    resource: "monitoring:db-clickhouse",
    action: "read",
  },
  {
    name: "monitoring:db-clickhouse:write",
    description: "Manage ClickHouse database monitoring configuration",
    resource: "monitoring:db-clickhouse",
    action: "write",
  },
  {
    name: "monitoring:db-clickhouse:delete",
    description: "Delete ClickHouse database monitoring data",
    resource: "monitoring:db-clickhouse",
    action: "delete",
  },

  // Monitoring - DB Query Analytics (QAN)
  {
    name: "monitoring:db-qan:read",
    description: "View query analytics across all database engines",
    resource: "monitoring:db-qan",
    action: "read",
  },
  {
    name: "monitoring:db-qan:write",
    description: "Manage query analytics filters and configuration",
    resource: "monitoring:db-qan",
    action: "write",
  },

  // Monitoring - DB TimescaleDB
  {
    name: "monitoring:db-timescaledb:read",
    description: "View TimescaleDB database monitoring metrics and queries",
    resource: "monitoring:db-timescaledb",
    action: "read",
  },
  {
    name: "monitoring:db-timescaledb:write",
    description: "Manage TimescaleDB instances and monitoring configuration",
    resource: "monitoring:db-timescaledb",
    action: "write",
  },
  {
    name: "monitoring:db-timescaledb:delete",
    description: "Delete TimescaleDB instances from monitoring",
    resource: "monitoring:db-timescaledb",
    action: "delete",
  },

  // Monitoring - DB MSSQL
  {
    name: "monitoring:db-mssql:read",
    description:
      "View Microsoft SQL Server database monitoring metrics and queries",
    resource: "monitoring:db-mssql",
    action: "read",
  },
  {
    name: "monitoring:db-mssql:write",
    description: "Manage MSSQL instances and monitoring configuration",
    resource: "monitoring:db-mssql",
    action: "write",
  },
  {
    name: "monitoring:db-mssql:delete",
    description: "Delete MSSQL instances from monitoring",
    resource: "monitoring:db-mssql",
    action: "delete",
  },

  // Monitoring - DB SQLite3
  {
    name: "monitoring:db-sqlite3:read",
    description: "View SQLite3 database monitoring metrics and queries",
    resource: "monitoring:db-sqlite3",
    action: "read",
  },
  {
    name: "monitoring:db-sqlite3:write",
    description: "Manage SQLite3 instances and monitoring configuration",
    resource: "monitoring:db-sqlite3",
    action: "write",
  },
  {
    name: "monitoring:db-sqlite3:delete",
    description: "Delete SQLite3 instances from monitoring",
    resource: "monitoring:db-sqlite3",
    action: "delete",
  },

  // Monitoring - DB MongoDB Community
  {
    name: "monitoring:db-mongodb-community:read",
    description:
      "View MongoDB Community database monitoring metrics and queries",
    resource: "monitoring:db-mongodb-community",
    action: "read",
  },
  {
    name: "monitoring:db-mongodb-community:write",
    description:
      "Manage MongoDB Community instances and monitoring configuration",
    resource: "monitoring:db-mongodb-community",
    action: "write",
  },
  {
    name: "monitoring:db-mongodb-community:delete",
    description: "Delete MongoDB Community instances from monitoring",
    resource: "monitoring:db-mongodb-community",
    action: "delete",
  },

  // Monitoring - DB MongoDB Atlas
  {
    name: "monitoring:db-mongodb-atlas:read",
    description: "View MongoDB Atlas database monitoring metrics and queries",
    resource: "monitoring:db-mongodb-atlas",
    action: "read",
  },
  {
    name: "monitoring:db-mongodb-atlas:write",
    description:
      "Manage MongoDB Atlas instances and monitoring configuration",
    resource: "monitoring:db-mongodb-atlas",
    action: "write",
  },
  {
    name: "monitoring:db-mongodb-atlas:delete",
    description: "Delete MongoDB Atlas instances from monitoring",
    resource: "monitoring:db-mongodb-atlas",
    action: "delete",
  },

  // Monitoring - DB AWS RDS MySQL
  {
    name: "monitoring:db-aws-rds-mysql:read",
    description: "View AWS RDS MySQL database monitoring metrics and queries",
    resource: "monitoring:db-aws-rds-mysql",
    action: "read",
  },
  {
    name: "monitoring:db-aws-rds-mysql:write",
    description:
      "Manage AWS RDS MySQL instances and monitoring configuration",
    resource: "monitoring:db-aws-rds-mysql",
    action: "write",
  },
  {
    name: "monitoring:db-aws-rds-mysql:delete",
    description: "Delete AWS RDS MySQL instances from monitoring",
    resource: "monitoring:db-aws-rds-mysql",
    action: "delete",
  },

  // Monitoring - DB AWS RDS Aurora
  {
    name: "monitoring:db-aws-rds-aurora:read",
    description: "View AWS RDS Aurora database monitoring metrics and queries",
    resource: "monitoring:db-aws-rds-aurora",
    action: "read",
  },
  {
    name: "monitoring:db-aws-rds-aurora:write",
    description:
      "Manage AWS RDS Aurora instances and monitoring configuration",
    resource: "monitoring:db-aws-rds-aurora",
    action: "write",
  },
  {
    name: "monitoring:db-aws-rds-aurora:delete",
    description: "Delete AWS RDS Aurora instances from monitoring",
    resource: "monitoring:db-aws-rds-aurora",
    action: "delete",
  },

  // Monitoring - DB AWS DynamoDB
  {
    name: "monitoring:db-aws-dynamodb:read",
    description: "View AWS DynamoDB database monitoring metrics and queries",
    resource: "monitoring:db-aws-dynamodb",
    action: "read",
  },
  {
    name: "monitoring:db-aws-dynamodb:write",
    description:
      "Manage AWS DynamoDB instances and monitoring configuration",
    resource: "monitoring:db-aws-dynamodb",
    action: "write",
  },
  {
    name: "monitoring:db-aws-dynamodb:delete",
    description: "Delete AWS DynamoDB instances from monitoring",
    resource: "monitoring:db-aws-dynamodb",
    action: "delete",
  },

  // Monitoring - DB CockroachDB
  {
    name: "monitoring:db-cockroachdb:read",
    description: "View CockroachDB database monitoring metrics and queries",
    resource: "monitoring:db-cockroachdb",
    action: "read",
  },
  {
    name: "monitoring:db-cockroachdb:write",
    description: "Manage CockroachDB instances and monitoring configuration",
    resource: "monitoring:db-cockroachdb",
    action: "write",
  },
  {
    name: "monitoring:db-cockroachdb:delete",
    description: "Delete CockroachDB instances from monitoring",
    resource: "monitoring:db-cockroachdb",
    action: "delete",
  },

  // Monitoring - DB AWS RDS PostgreSQL
  {
    name: "monitoring:db-aws-rds-postgresql:read",
    description:
      "View AWS RDS PostgreSQL database monitoring metrics and queries",
    resource: "monitoring:db-aws-rds-postgresql",
    action: "read",
  },
  {
    name: "monitoring:db-aws-rds-postgresql:write",
    description:
      "Manage AWS RDS PostgreSQL instances and monitoring configuration",
    resource: "monitoring:db-aws-rds-postgresql",
    action: "write",
  },
  {
    name: "monitoring:db-aws-rds-postgresql:delete",
    description: "Delete AWS RDS PostgreSQL instances from monitoring",
    resource: "monitoring:db-aws-rds-postgresql",
    action: "delete",
  },
];
