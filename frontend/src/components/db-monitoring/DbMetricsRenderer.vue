<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoSectionCard } from '@/platform';
import TfoRegistryGraph from '@/platform/components/charts/TfoRegistryGraph.vue';
import type { GraphDefinition } from '@/constants/graphs/types';
import { DBM_POSTGRESQL_GRAPHS } from '@/constants/graphs/graph-registry-db-postgresql';
import { DBM_MYSQL_GRAPHS } from '@/constants/graphs/graph-registry-db-mysql';
import { DBM_MARIADB_GRAPHS } from '@/constants/graphs/graph-registry-db-mariadb';
import { DBM_MONGODB_COMMUNITY_GRAPHS } from '@/constants/graphs/graph-registry-db-mongodb-community';
import { DBM_CLICKHOUSE_GRAPHS } from '@/constants/graphs/graph-registry-db-clickhouse';
import { DBM_MSSQL_GRAPHS } from '@/constants/graphs/graph-registry-db-mssql';
import { DBM_COCKROACHDB_GRAPHS } from '@/constants/graphs/graph-registry-db-cockroachdb';
import { DBM_TIMESCALEDB_GRAPHS } from '@/constants/graphs/graph-registry-db-timescaledb';
import { DBM_PERCONA_GRAPHS } from '@/constants/graphs/graph-registry-db-percona';
import { DBM_SQLITE3_GRAPHS } from '@/constants/graphs/graph-registry-db-sqlite3';
import { DBM_MONGODB_ATLAS_GRAPHS } from '@/constants/graphs/graph-registry-db-mongodb-atlas';
import { DBM_AWS_RDS_MYSQL_GRAPHS } from '@/constants/graphs/graph-registry-db-aws-rds-mysql';
import { DBM_AWS_RDS_POSTGRESQL_GRAPHS } from '@/constants/graphs/graph-registry-db-aws-rds-postgresql';
import { DBM_AWS_RDS_AURORA_GRAPHS } from '@/constants/graphs/graph-registry-db-aws-rds-aurora';
import { DBM_AWS_DYNAMODB_GRAPHS } from '@/constants/graphs/graph-registry-db-aws-dynamodb';

const props = defineProps<{
  instanceId: string;
  dbType: string;
}>();

const { t, te } = useI18n();

const DB_TYPE_MAP: Record<string, GraphDefinition[]> = {
  postgresql: DBM_POSTGRESQL_GRAPHS,
  mysql: DBM_MYSQL_GRAPHS,
  mariadb: DBM_MARIADB_GRAPHS,
  percona: DBM_PERCONA_GRAPHS,
  mongodb: DBM_MONGODB_COMMUNITY_GRAPHS,
  'mongodb-atlas': DBM_MONGODB_ATLAS_GRAPHS,
  clickhouse: DBM_CLICKHOUSE_GRAPHS,
  cockroachdb: DBM_COCKROACHDB_GRAPHS,
  timescaledb: DBM_TIMESCALEDB_GRAPHS,
  mssql: DBM_MSSQL_GRAPHS,
  sqlite3: DBM_SQLITE3_GRAPHS,
  'rds-mysql': DBM_AWS_RDS_MYSQL_GRAPHS,
  'rds-postgresql': DBM_AWS_RDS_POSTGRESQL_GRAPHS,
  'aurora-mysql': DBM_AWS_RDS_AURORA_GRAPHS,
  'aurora-postgresql': DBM_AWS_RDS_AURORA_GRAPHS,
  dynamodb: DBM_AWS_DYNAMODB_GRAPHS,
};

const SECTION_SIZE = 4;

const SECTION_TITLES_BY_DB: Record<string, string[]> = {
  mysql: [
    'Core Metrics',
    'Performance',
    'InnoDB & Replication',
    'Query Analytics',
    'Caching & Thread Pool',
    'Schema & User Stats',
    'Temp Tables & Thread Pool',
    'PXC Detail & Schema',
    'User Connections',
  ],
  mariadb: [
    'Aria Pagecache',
    'ColumnStore & Thread Pool',
    'Query Cache',
    'Spider & Audit',
    'Audit Logging',
    'Query Cache & Spider',
    'Audit Plugin Events',
    'Audit Logging Summary',
  ],
  percona: [
    'Query Response & PXC',
    'QRT Analytics',
    'PXC Cluster',
    'PXC Topology & wsrep',
    'Thread Pool',
    'XtraBackup',
    'Backup Tracking',
    'Audit Logging',
    'Audit Analytics',
    'User Activity',
    'Percona Audit Log',
    'Audit Analytics',
    'Audit Alerts & Users',
    'Percona User Activity',
  ],
  postgresql: [
    'Core Metrics',
    'BGWriter & WAL',
    'Replication & Vacuum',
    'Table Health',
    'Index Performance',
    'Wait Events & Maintenance',
    'Top Queries',
    'Table & Index Detail',
    'Locks & Vacuum Detail',
    'Query Analytics & HOT Updates',
  ],
  'mongodb-community': [
    'Core Metrics',
    'Cursors & Network',
    'Locks & Active Operations',
    'WiredTiger Cache',
    'WiredTiger I/O',
    'Replica Set',
    'Storage & Collections',
    'Query Analytics & Sharding',
    'Collections & Indexes',
    'Query Performance',
    'Slow Queries & Sharding',
    'Shard Members',
  ],
  'mongodb-atlas': [
    'Compute & Storage',
    'Connections & Opcounters',
    'Query & Document Metrics',
    'Network & Journal',
    'Index Metrics',
    'Replication',
    'Search & Cursors',
    'Locks & WiredTiger',
    'Database Sizes',
    'WiredTiger & Database Sizes',
  ],
  clickhouse: [
    'Core Metrics',
    'Performance',
    'Query Analytics',
    'Storage & MergeTree',
    'Merge & Mutations',
    'Replication & Cluster',
    'Disk & Dictionaries',
    'Dictionary Status',
    'Replication & Cluster Detail',
    'Disk & Dictionaries',
    'Dictionary Status Detail',
  ],
  cockroachdb: [
    'SQL & Transaction',
    'Cluster Health',
    'Node Metrics',
    'Statement Analytics',
    'Range Distribution',
    'Storage & Capacity',
    'Replication & Storage',
    'Store Capacity',
    'Store Read Amplification',
  ],
  timescaledb: [
    'Connections & Transactions',
    'Cache & Block I/O',
    'Hypertable Storage',
    'Chunks Overview',
    'Compression',
    'Continuous Aggregates',
    'Background Jobs',
    'Retention Policies',
    'Distributed Cluster',
    'Locks & Tiering',
    'Storage & Health',
    'Retention Policies',
    'Retention & Data Nodes',
    'Data Nodes & Locks',
    'Locks & Tiering',
    'Storage & Health',
  ],
  mssql: [
    'Core Performance',
    'Wait Stats',
    'File I/O & TempDB',
    'Memory & Compilations',
    'Throughput & I/O',
    'Database & TempDB',
    'Always On Availability',
    'Azure SQL',
    'Agent Jobs',
    'Top Queries',
    'Query Store & Indexes',
    'Top Queries',
    'Query Performance',
    'Query Store Stats',
    'Query Store & Missing Indexes',
    'Missing Index & Fragmentation',
    'Index Storage',
  ],
  sqlite3: [
    'File & Cache',
    'WAL & Locking',
    'Page Configuration',
    'Database Introspection',
    'Table & Integrity',
    'Locks & Table Stats',
    'Integrity & Schema',
  ],
  'rds-mysql': [
    'Compute & Storage',
    'I/O & Latency',
    'Network & Buffer Pool',
    'InnoDB Internals',
    'Replication & Binlog',
    'Query Performance',
    'Connection & Resource Limits',
    'Query Throughput & Handlers',
    'Connection Errors & Balances',
    'EBS Balance & Transactions',
  ],
  'rds-postgresql': [
    'Compute & Storage',
    'I/O & Latency',
    'Network & Connections',
    'Buffer Cache & Memory',
    'Replication & Binlog',
    'Query Performance',
    'Connection & Resource Limits',
    'EBS Balance & Transactions',
  ],
  'aurora-mysql': [
    'Compute & Memory',
    'Network & Connections',
    'Volume & I/O',
    'Replica & Replication',
    'Transaction & Query Throughput',
    'Query Latency',
    'Buffer Cache & InnoDB',
    'Binary Log & Disk',
    'Serverless & Backtrack',
    'Global DB & Performance Insights',
    'InnoDB & Disk',
    'Storage & Serverless',
    'Backtrack & Clone',
    'Global DB & Multi-Master',
    'Performance Insights',
  ],
  'aurora-postgresql': [
    'Compute & Memory',
    'Network & Connections',
    'Volume & I/O',
    'Replica & Replication',
    'Transaction & Query Throughput',
    'Query Latency',
    'Buffer Cache & InnoDB',
    'Binary Log & Disk',
    'Serverless & Backtrack',
    'Global DB & Performance Insights',
    'InnoDB & Disk',
    'Storage & Serverless',
    'Backtrack & Clone',
    'Global DB & Multi-Master',
    'Performance Insights',
  ],
  dynamodb: [
    'Capacity & Throttling',
    'Errors & Latency',
    'GSI & Streams',
    'DAX Cache',
    'Provisioned vs Consumed',
    'Operation Breakdown',
    'Account-Level Metrics',
    'GSI & Account Capacity',
    'Account Usage & Streams',
    'DAX Cache',
    'Operation Breakdown',
  ],
};

function getSectionTitle(dbType: string, idx: number): string {
  // Prefer the i18n key; fall back to the English literal, then the generic group label.
  const key = `monitoring.database.metricsSection.${dbType}.${idx}`;
  if (te(key)) return t(key);
  const titles = SECTION_TITLES_BY_DB[dbType];
  return titles?.[idx] ?? t('monitoring.database.shared.metricsGroup', { n: idx + 1 });
}

const SECTION_BADGES = [
  'badge-primary',
  'badge-info',
  'badge-success',
  'badge-warning',
] as const;

const collapsed = ref<Record<number, boolean>>({});

const sections = computed(() => {
  const graphs = DB_TYPE_MAP[props.dbType] ?? [];
  if (graphs.length === 0) return [];

  const result: Array<{ title: string; graphs: GraphDefinition[] }> = [];
  let i = 0;
  while (i < graphs.length) {
    const remaining = graphs.length - i;
    let chunkSize = Math.min(SECTION_SIZE, remaining);
    // If this is the last chunk and it would be odd, reduce to make it even
    if (chunkSize === remaining && chunkSize % 2 !== 0 && chunkSize > 1) {
      chunkSize -= 1;
    }
    const sectionIdx = Math.floor(i / SECTION_SIZE);
    result.push({
      title: getSectionTitle(props.dbType, sectionIdx),
      graphs: graphs.slice(i, i + chunkSize),
    });
    i += chunkSize;
  }
  return result;
});
</script>

<template>
  <div class="flex flex-col gap-4">
    <TfoSectionCard
      v-for="(section, idx) in sections"
      :key="idx"
      :title="section.title"
      icon="carbon:chart-line-data"
      :collapsed="!!collapsed[idx]"
      @update:collapsed="collapsed[idx] = $event"
    >
      <template #actions>
        <span
          class="section-badge"
          :class="SECTION_BADGES[idx % SECTION_BADGES.length]"
        >
          <span class="badge-number">{{ section.graphs.length }}</span>
          {{ t('monitoring.database.shared.charts') }}
        </span>
      </template>
      <div class="grid grid--2">
        <TfoRegistryGraph
          v-for="graph in section.graphs"
          :key="graph.graphId"
          :graph-id="graph.graphId"
          :instance-id="instanceId"
        />
      </div>
    </TfoSectionCard>
  </div>
</template>
