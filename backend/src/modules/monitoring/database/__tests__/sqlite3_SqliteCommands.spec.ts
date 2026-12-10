import { SyncSqliteMetricsCommand } from '../db-sqlite3/application/commands/SyncSqliteMetrics.command';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('SyncSqliteMetricsCommand', () => {
  it('should set all properties with labels', () => {
    const metrics = [
      { metricName: 'page_count', metricValue: 100, labels: { database: 'test.db' } },
      { metricName: 'page_size', metricValue: 4096 },
    ];
    const cmd = new SyncSqliteMetricsCommand('inst-1', SEED_ORG_ID, metrics);
    expect(cmd.instanceId).toBe('inst-1');
    expect(cmd.organizationId).toBe(SEED_ORG_ID);
    expect(cmd.metrics).toHaveLength(2);
    expect(cmd.metrics[0].metricName).toBe('page_count');
    expect(cmd.metrics[0].labels).toEqual({ database: 'test.db' });
    expect(cmd.metrics[1].metricValue).toBe(4096);
    expect(cmd.metrics[1].labels).toBeUndefined();
  });
});
