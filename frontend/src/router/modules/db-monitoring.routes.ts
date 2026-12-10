import type { RouteRecordRaw } from "vue-router";

export const dbMonitoringRoutes: RouteRecordRaw[] = [
  // Shared QAN (Query Analytics)
  {
    path: "data-platform/qan",
    name: "DbQueryAnalytics",
    component: () =>
      import("@/views/monitoring/database/query-analytics/QANView.vue"),
    meta: { title: "Query Analysis (QAN)", icon: "carbon:query" },
  },
  {
    path: "data-platform/database/inventory",
    name: "DbInventory",
    component: () => import("@/views/monitoring/database/inventory/index.vue"),
    meta: { title: "DB Inventory", icon: "carbon:catalog" },
  },
  {
    path: "data-platform/database/inventory/add",
    name: "DbInventoryAdd",
    component: () => import("@/views/monitoring/database/inventory/add.vue"),
    meta: { title: "Add Datasource", icon: "carbon:add" },
  },
  {
    path: "data-platform/database/inventory/fleet",
    name: "DbInventoryFleet",
    component: () => import("@/views/monitoring/database/inventory/fleet.vue"),
    meta: { title: "Fleet Health", icon: "carbon:cloud-monitoring" },
  },
  {
    path: "data-platform/database/inventory/:id",
    name: "DbInventoryDetail",
    component: () => import("@/views/monitoring/database/inventory/detail.vue"),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/clickhouse",
    name: "DbClickhouseOverview",
    component: () =>
      import("@/views/monitoring/database/clickhouse/ClickHouseOverviewView.vue"),
    meta: { title: "ClickHouse Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/clickhouse/instances",
    name: "DbClickhouseInstances",
    component: () =>
      import("@/views/monitoring/database/clickhouse/ClickHouseInstanceListView.vue"),
    meta: { title: "ClickHouse Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/clickhouse/instances/:id",
    name: "DbClickhouseInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/clickhouse/instances/:id/queries",
    name: "DbClickhouseQueries",
    component: () =>
      import("@/views/monitoring/database/clickhouse/ClickHouseQueryAnalyticsView.vue"),
    props: true,
    meta: { title: "Query Analysis (QAN)", icon: "carbon:query" },
  },
  {
    path: "data-platform/database/clickhouse/instances/:id/tables",
    name: "DbClickhouseTables",
    component: () =>
      import("@/views/monitoring/database/clickhouse/ClickHouseTablesView.vue"),
    props: true,
    meta: { title: "Tables & Parts", icon: "carbon:table" },
  },
  {
    path: "data-platform/database/clickhouse/instances/:id/replication",
    name: "DbClickhouseReplication",
    component: () =>
      import("@/views/monitoring/database/clickhouse/ClickHouseReplicationView.vue"),
    props: true,
    meta: { title: "Replication", icon: "carbon:replicate" },
  },
  {
    path: "data-platform/database/clickhouse/instances/:id/storage",
    name: "DbClickhouseStorage",
    component: () =>
      import("@/views/monitoring/database/clickhouse/ClickHouseStorageView.vue"),
    props: true,
    meta: { title: "Storage", icon: "carbon:save" },
  },
  // MySQL / MariaDB / Percona Monitoring
  {
    path: "data-platform/database/mysql",
    name: "DbMysqlOverview",
    component: () => import("@/views/monitoring/database/mysql/overview.vue"),
    meta: { title: "MySQL Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mysql/instances",
    name: "DbMysqlInstances",
    component: () => import("@/views/monitoring/database/mysql/instances.vue"),
    meta: { title: "MySQL Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mysql/instances/:id",
    name: "DbMysqlInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mysql/instances/:id/queries",
    name: "DbMysqlQueryAnalytics",
    component: () => import("@/views/monitoring/database/mysql/query-analytics.vue"),
    props: true,
    meta: { title: "Query Analysis (QAN)", icon: "carbon:query" },
  },
  {
    path: "data-platform/database/mysql/instances/:id/schema",
    name: "DbMysqlSchema",
    component: () => import("@/views/monitoring/database/mysql/schema-browser.vue"),
    props: true,
    meta: { title: "Schema Browser", icon: "carbon:table" },
  },
  {
    path: "data-platform/database/mysql/instances/:id/replication",
    name: "DbMysqlReplication",
    component: () => import("@/views/monitoring/database/mysql/replication.vue"),
    props: true,
    meta: { title: "Replication", icon: "carbon:replicate" },
  },
  // PostgreSQL Monitoring
  {
    path: "data-platform/database/postgresql",
    name: "DbPostgresqlOverview",
    component: () =>
      import("@/views/monitoring/database/postgresql/PostgreSQLOverview.vue"),
    meta: { title: "PostgreSQL Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/postgresql/instances/:id",
    name: "DbPostgresqlInstanceDetail",
    // Reuse inventory detail view — single source of truth for instance data
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/postgresql/queries",
    name: "DbPostgresqlQueryAnalytics",
    component: () =>
      import("@/views/monitoring/database/postgresql/QueryAnalytics.vue"),
    meta: { title: "Query Analysis (QAN)", icon: "carbon:query" },
  },
  {
    path: "data-platform/database/postgresql/vacuum",
    name: "DbPostgresqlVacuum",
    component: () =>
      import("@/views/monitoring/database/postgresql/VacuumMonitor.vue"),
    meta: { title: "Vacuum Monitor", icon: "carbon:clean" },
  },
  {
    path: "data-platform/database/postgresql/replication",
    name: "DbPostgresqlReplication",
    component: () =>
      import("@/views/monitoring/database/postgresql/ReplicationView.vue"),
    meta: { title: "Replication", icon: "carbon:replicate" },
  },
  // MariaDB Monitoring
  {
    path: "data-platform/database/mariadb",
    name: "DbMariadbOverview",
    component: () =>
      import("@/views/monitoring/database/mariadb/MariadbOverviewView.vue"),
    meta: { title: "MariaDB Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mariadb/instances",
    name: "DbMariadbInstances",
    component: () =>
      import("@/views/monitoring/database/mariadb/MariadbInstanceListView.vue"),
    meta: { title: "MariaDB Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mariadb/instances/:id",
    name: "DbMariadbInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // Percona Monitoring
  {
    path: "data-platform/database/percona",
    name: "DbPerconaOverview",
    component: () =>
      import("@/views/monitoring/database/percona/PerconaOverviewView.vue"),
    meta: { title: "Percona Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/percona/instances",
    name: "DbPerconaInstances",
    component: () =>
      import("@/views/monitoring/database/percona/PerconaInstanceListView.vue"),
    meta: { title: "Percona Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/percona/instances/:id",
    name: "DbPerconaInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // TimescaleDB Monitoring
  {
    path: "data-platform/database/timescaledb",
    name: "DbTimescaledbOverview",
    component: () =>
      import("@/views/monitoring/database/timescaledb/TimescaledbOverviewView.vue"),
    meta: { title: "TimescaleDB Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/timescaledb/instances",
    name: "DbTimescaledbInstances",
    component: () =>
      import("@/views/monitoring/database/timescaledb/TimescaledbInstanceListView.vue"),
    meta: { title: "TimescaleDB Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/timescaledb/instances/:id",
    name: "DbTimescaledbInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // CockroachDB Monitoring
  {
    path: "data-platform/database/cockroachdb",
    name: "DbCockroachdbOverview",
    component: () =>
      import("@/views/monitoring/database/cockroachdb/OverviewView.vue"),
    meta: { title: "CockroachDB Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/cockroachdb/instances",
    name: "DbCockroachdbInstances",
    component: () =>
      import("@/views/monitoring/database/cockroachdb/InstanceListView.vue"),
    meta: { title: "CockroachDB Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/cockroachdb/instances/:id",
    name: "DbCockroachdbInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // MSSQL Monitoring
  {
    path: "data-platform/database/mssql",
    name: "DbMssqlOverview",
    component: () =>
      import("@/views/monitoring/database/mssql/MssqlOverviewView.vue"),
    meta: { title: "MSSQL Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mssql/instances",
    name: "DbMssqlInstances",
    component: () =>
      import("@/views/monitoring/database/mssql/MssqlInstanceListView.vue"),
    meta: { title: "MSSQL Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mssql/instances/:id",
    name: "DbMssqlInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // SQLite3 Monitoring
  {
    path: "data-platform/database/sqlite3",
    name: "DbSqlite3Overview",
    component: () =>
      import("@/views/monitoring/database/sqlite3/Sqlite3OverviewView.vue"),
    meta: { title: "SQLite3 Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/sqlite3/instances",
    name: "DbSqlite3Instances",
    component: () =>
      import("@/views/monitoring/database/sqlite3/Sqlite3InstanceListView.vue"),
    meta: { title: "SQLite3 Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/sqlite3/instances/:id",
    name: "DbSqlite3InstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // MongoDB Atlas Monitoring
  {
    path: "data-platform/database/mongodb-atlas",
    name: "DbMongodbAtlasOverview",
    component: () =>
      import("@/views/monitoring/database/mongodb-atlas/MongodbAtlasOverviewView.vue"),
    meta: { title: "MongoDB Atlas Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mongodb-atlas/instances",
    name: "DbMongodbAtlasInstances",
    component: () =>
      import("@/views/monitoring/database/mongodb-atlas/MongodbAtlasInstanceListView.vue"),
    meta: { title: "MongoDB Atlas Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mongodb-atlas/instances/:id",
    name: "DbMongodbAtlasInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // MongoDB Community Monitoring
  {
    path: "data-platform/database/mongodb-community",
    name: "DbMongodbCommunityOverview",
    component: () =>
      import("@/views/monitoring/database/mongodb-community/MongodbCommunityOverviewView.vue"),
    meta: { title: "MongoDB Community Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mongodb-community/instances",
    name: "DbMongodbCommunityInstances",
    component: () =>
      import("@/views/monitoring/database/mongodb-community/MongodbCommunityInstanceListView.vue"),
    meta: { title: "MongoDB Community Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mongodb-community/instances/:id",
    name: "DbMongodbCommunityInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/mongodb-community/replica-set",
    name: "DbMongodbCommunityReplicaSet",
    component: () =>
      import("@/views/monitoring/database/mongodb-community/MongodbCommunityReplicaSetView.vue"),
    meta: { title: "Replica Set Topology", icon: "carbon:replicate" },
  },
  {
    path: "data-platform/database/mongodb-community/sharding",
    name: "DbMongodbCommunitySharding",
    component: () =>
      import("@/views/monitoring/database/mongodb-community/MongodbCommunityShardingView.vue"),
    meta: { title: "Shard Overview", icon: "carbon:grid" },
  },
  {
    path: "data-platform/database/mongodb-community/query-analytics",
    name: "DbMongodbCommunityQueryAnalytics",
    component: () =>
      import("@/views/monitoring/database/mongodb-community/MongodbCommunityQueryAnalyticsView.vue"),
    meta: { title: "Query Analysis (QAN)", icon: "carbon:query" },
  },
  {
    path: "data-platform/database/mongodb-community/collections",
    name: "DbMongodbCommunityCollections",
    component: () =>
      import("@/views/monitoring/database/mongodb-community/MongodbCommunityCollectionsView.vue"),
    meta: { title: "Collection Explorer", icon: "carbon:table" },
  },
  // AWS DynamoDB Monitoring
  {
    path: "data-platform/database/aws-dynamodb",
    name: "DbAwsDynamodbOverview",
    component: () =>
      import("@/views/monitoring/database/aws-dynamodb/OverviewView.vue"),
    meta: { title: "AWS DynamoDB Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-dynamodb/instances",
    name: "DbAwsDynamodbInstances",
    component: () =>
      import("@/views/monitoring/database/aws-dynamodb/InstanceListView.vue"),
    meta: { title: "AWS DynamoDB Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-dynamodb/instances/:id",
    name: "DbAwsDynamodbInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  // AWS RDS Aurora Monitoring
  {
    path: "data-platform/database/aws-rds-aurora",
    name: "DbAwsRdsAuroraOverview",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/OverviewView.vue"),
    meta: { title: "AWS RDS Aurora Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters",
    name: "DbAwsRdsAuroraClusters",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/InstanceListView.vue"),
    meta: { title: "Aurora Clusters", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters/:id",
    name: "DbAwsRdsAuroraClusterDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Cluster Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters/:id/topology",
    name: "DbAwsRdsAuroraTopology",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/TopologyView.vue"),
    props: true,
    meta: { title: "Cluster Topology", icon: "carbon:network-4" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters/:id/performance",
    name: "DbAwsRdsAuroraPerformance",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/PerformanceInsights.vue"),
    props: true,
    meta: { title: "Performance Insights", icon: "carbon:chart-line-data" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters/:id/serverless",
    name: "DbAwsRdsAuroraServerless",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/ServerlessCapacity.vue"),
    props: true,
    meta: { title: "Serverless Capacity", icon: "carbon:scale" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters/:id/global",
    name: "DbAwsRdsAuroraGlobal",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/GlobalDatabase.vue"),
    props: true,
    meta: { title: "Global Database", icon: "carbon:earth-filled" },
  },
  {
    path: "data-platform/database/aws-rds-aurora/clusters/:id/events",
    name: "DbAwsRdsAuroraEvents",
    component: () =>
      import("@/views/monitoring/database/aws-rds-aurora/EventsView.vue"),
    props: true,
    meta: { title: "Cluster Events", icon: "carbon:event" },
  },
  // AWS RDS PostgreSQL Monitoring
  {
    path: "data-platform/database/aws-rds-postgresql",
    name: "DbAwsRdsPostgresqlOverview",
    component: () =>
      import("@/views/monitoring/database/aws-rds-postgresql/OverviewView.vue"),
    meta: { title: "AWS RDS PostgreSQL Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-postgresql/instances",
    name: "DbAwsRdsPostgresqlInstances",
    component: () =>
      import("@/views/monitoring/database/aws-rds-postgresql/InstanceListView.vue"),
    meta: { title: "AWS RDS PostgreSQL Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-postgresql/instances/:id",
    name: "DbAwsRdsPostgresqlInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-postgresql/credentials",
    name: "DbAwsRdsPostgresqlCredentials",
    component: () =>
      import("@/views/monitoring/database/aws-rds-postgresql/CredentialsView.vue"),
    meta: { title: "AWS Credentials", icon: "carbon:locked" },
  },
  // AWS RDS MySQL Monitoring
  {
    path: "data-platform/database/aws-rds-mysql",
    name: "DbAwsRdsMysqlOverview",
    component: () =>
      import("@/views/monitoring/database/aws-rds-mysql/OverviewView.vue"),
    meta: { title: "AWS RDS MySQL Monitoring", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-mysql/instances",
    name: "DbAwsRdsMysqlInstances",
    component: () =>
      import("@/views/monitoring/database/aws-rds-mysql/InstanceListView.vue"),
    meta: { title: "AWS RDS MySQL Instances", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-mysql/instances/:id",
    name: "DbAwsRdsMysqlInstanceDetail",
    redirect: (to) => ({ name: "DbInventoryDetail", params: { id: to.params.id } }),
    meta: { title: "Instance Detail", icon: "carbon:data-base" },
  },
  {
    path: "data-platform/database/aws-rds-mysql/credentials",
    name: "DbAwsRdsMysqlCredentials",
    component: () =>
      import("@/views/monitoring/database/aws-rds-mysql/CredentialsView.vue"),
    meta: { title: "AWS RDS MySQL Credentials", icon: "carbon:locked" },
  },
];
