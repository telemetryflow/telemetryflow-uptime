import {
  AURORA_CLUSTER_REPOSITORY,
} from '../db-aws-rds-aurora/domain/repositories/aurora-cluster.repository.interface';
import {
  AURORA_INSTANCE_REPOSITORY,
} from '../db-aws-rds-aurora/domain/repositories/aurora-instance.repository.interface';
import {
  AURORA_METRICS_CH_REPOSITORY,
  AuroraMetricsQueryParams,
  AuroraMetricPoint,
} from '../db-aws-rds-aurora/domain/repositories/aurora-metrics-ch.repository.interface';
import {
  AURORA_EVENTS_CH_REPOSITORY,
  AuroraClusterEvent,
} from '../db-aws-rds-aurora/domain/repositories/aurora-events-ch.repository.interface';
import {
  AURORA_QUERIES_CH_REPOSITORY,
  AuroraQueryStat,
} from '../db-aws-rds-aurora/domain/repositories/aurora-queries-ch.repository.interface';
import {
  AWS_CREDENTIAL_REPOSITORY,
} from '../db-aws-rds-postgresql/domain/repositories/aws-credential.repository.interface';
import {
  POSTGRES_METRICS_REPOSITORY,
} from '../db-postgresql/domain/repositories/IPostgresMetricsRepository';
import {
  POSTGRES_TABLE_STATS_REPOSITORY,
} from '../db-postgresql/domain/repositories/IPostgresTableStatsRepository';
import {
  POSTGRES_QUERY_REPOSITORY,
} from '../db-postgresql/domain/repositories/IPostgresQueryRepository';

describe('RDS Aurora & PostgreSQL Repository DI Tokens', () => {
  it('each token is a unique Symbol', () => {
    const tokenList = [
      AURORA_CLUSTER_REPOSITORY,
      AURORA_INSTANCE_REPOSITORY,
      AURORA_METRICS_CH_REPOSITORY,
      AURORA_EVENTS_CH_REPOSITORY,
      AURORA_QUERIES_CH_REPOSITORY,
      AWS_CREDENTIAL_REPOSITORY,
      POSTGRES_METRICS_REPOSITORY,
      POSTGRES_TABLE_STATS_REPOSITORY,
      POSTGRES_QUERY_REPOSITORY,
    ];
    tokenList.forEach((token) => {
      expect(typeof token).toBe('symbol');
    });
    const unique = new Set<symbol>(tokenList);
    expect(unique.size).toBe(tokenList.length);
  });

  it('symbols carry a human-readable description for diagnostics', () => {
    expect(AURORA_CLUSTER_REPOSITORY.toString()).toContain('AURORA_CLUSTER_REPOSITORY');
    expect(AURORA_INSTANCE_REPOSITORY.toString()).toContain('AURORA_INSTANCE_REPOSITORY');
    expect(AURORA_METRICS_CH_REPOSITORY.toString()).toContain('AURORA_METRICS_CH_REPOSITORY');
    expect(AURORA_EVENTS_CH_REPOSITORY.toString()).toContain('AURORA_EVENTS_CH_REPOSITORY');
    expect(AURORA_QUERIES_CH_REPOSITORY.toString()).toContain('AURORA_QUERIES_CH_REPOSITORY');
    expect(AWS_CREDENTIAL_REPOSITORY.toString()).toContain('AWS_CREDENTIAL_REPOSITORY');
    expect(POSTGRES_METRICS_REPOSITORY.toString()).toContain('POSTGRES_METRICS_REPOSITORY');
    expect(POSTGRES_TABLE_STATS_REPOSITORY.toString()).toContain(
      'POSTGRES_TABLE_STATS_REPOSITORY',
    );
    expect(POSTGRES_QUERY_REPOSITORY.toString()).toContain('POSTGRES_QUERY_REPOSITORY');
  });
});

describe('Aurora ClickHouse Data Shapes', () => {
  it('AuroraMetricsQueryParams scopes a metric query', () => {
    const params: AuroraMetricsQueryParams = {
      instanceId: 'inst-1',
      organizationId: 'org-1',
      from: new Date('2025-01-01T00:00:00Z'),
      to: new Date('2025-01-01T01:00:00Z'),
    };
    expect(params.instanceId).toBe('inst-1');
    expect(params.metricNames).toBeUndefined();
  });

  it('AuroraMetricsQueryParams accepts a focused metric list', () => {
    const params: AuroraMetricsQueryParams = {
      instanceId: 'inst-1',
      organizationId: 'org-1',
      metricNames: ['CPUUtilization', 'DatabaseConnections'],
      from: new Date('2025-01-01T00:00:00Z'),
      to: new Date('2025-01-01T01:00:00Z'),
    };
    expect(params.metricNames).toHaveLength(2);
  });

  it('AuroraMetricPoint describes a single metric sample with labels', () => {
    const point: AuroraMetricPoint = {
      timestamp: '2025-01-01T00:00:00Z',
      metricName: 'CPUUtilization',
      value: 12.5,
      labels: { instanceId: 'inst-1', region: 'us-east-1' },
    };
    expect(point.value).toBe(12.5);
    expect(point.labels.region).toBe('us-east-1');
  });

  it('AuroraClusterEvent describes a lifecycle event', () => {
    const event: AuroraClusterEvent = {
      timestamp: '2025-01-01T00:00:00Z',
      organizationId: 'org-1',
      clusterId: 'cluster-1',
      clusterIdentifier: 'aurora-prod',
      eventType: 'failover',
      message: 'Failover completed',
      source: 'rds-event',
      metadata: { duration: 42 },
    };
    expect(event.eventType).toBe('failover');
    expect(event.metadata?.duration).toBe(42);
  });

  it('AuroraClusterEvent supports events without optional metadata', () => {
    const event: AuroraClusterEvent = {
      timestamp: '2025-01-01T00:00:00Z',
      organizationId: 'org-1',
      clusterId: 'cluster-1',
      clusterIdentifier: 'aurora-prod',
      eventType: 'backup',
      message: 'Backup started',
    };
    expect(event.source).toBeUndefined();
    expect(event.metadata).toBeUndefined();
  });

  it('AuroraQueryStat captures pg_stat_statements-style data', () => {
    const stat: AuroraQueryStat = {
      timestamp: '2025-01-01T00:00:00Z',
      instanceId: 'inst-1',
      organizationId: 'org-1',
      queryid: 12345,
      query: 'SELECT * FROM orders WHERE id = $1',
      calls: 100,
      totalExecTimeMs: 1234.5,
      meanExecTimeMs: 12.345,
      minExecTimeMs: 1.0,
      maxExecTimeMs: 45.6,
      rows: 100,
      sharedBlksHit: 500,
      sharedBlksRead: 10,
      dbname: 'app',
      user: 'app_user',
    };
    expect(stat.queryid).toBe(12345);
    expect(stat.calls).toBe(100);
    expect(stat.totalExecTimeMs).toBe(1234.5);
  });

  it('AuroraQueryStat supports minimal entries without dbname/user', () => {
    const stat: AuroraQueryStat = {
      timestamp: '2025-01-01T00:00:00Z',
      instanceId: 'inst-1',
      organizationId: 'org-1',
      queryid: 1,
      query: 'BEGIN',
      calls: 1,
      totalExecTimeMs: 0,
      meanExecTimeMs: 0,
      minExecTimeMs: 0,
      maxExecTimeMs: 0,
      rows: 0,
      sharedBlksHit: 0,
      sharedBlksRead: 0,
    };
    expect(stat.dbname).toBeUndefined();
    expect(stat.user).toBeUndefined();
  });
});
