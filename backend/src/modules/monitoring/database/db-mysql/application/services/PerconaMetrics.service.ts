import { Injectable, NotFoundException } from '@nestjs/common';
import { ClickHouseService } from '../../../../../../shared/clickhouse/clickhouse.service';

@Injectable()
export class PerconaMetricsService {
  constructor(private readonly clickhouse: ClickHouseService) {}

  private async fetchMetrics(metricPrefix: string, instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60): Promise<any[]> {
    const db = this.clickhouse.getDatabase();
    const sql = `
      SELECT
        toStartOfInterval(timestamp, INTERVAL ${step} second) as time,
        metric_name,
        argMin(value_float, timestamp) as value,
        labels
      FROM ${db}.db_mysql_metrics
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND metric_name LIKE '${metricPrefix}%'
      GROUP BY time, metric_name, labels
      ORDER BY time ASC
    `;

    const result = await this.clickhouse.getClient().query({
      query: sql,
      query_params: {
        instanceId,
        organizationId,
        from: from.toISOString().replace('T', ' ').replace('Z', ''),
        to: to.toISOString().replace('T', ' ').replace('Z', ''),
      },
      format: 'JSONEachRow',
    });

    return result.json<any[]>();
  }

  async getQueryResponseTime(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.query_response_time.', instanceId, organizationId, from, to, step);
      return this.transformQRT(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch query response time: ${error.message}`);
    }
  }

  async getPXCStatus(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.pxc.', instanceId, organizationId, from, to, step);
      return this.transformPXC(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch PXC metrics: ${error.message}`);
    }
  }

  async getThreadPoolMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.threadpool.', instanceId, organizationId, from, to, step);
      return this.transformThreadPool(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch Percona thread pool metrics: ${error.message}`);
    }
  }

  async getXtraBackupMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.xtrabackup.', instanceId, organizationId, from, to, step);
      return this.transformXtraBackup(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch XtraBackup metrics: ${error.message}`);
    }
  }

  async getAuditMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.audit.', instanceId, organizationId, from, to, step);
      return this.transformAudit(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch audit metrics: ${error.message}`);
    }
  }

  private transformQRT(data: any[]) {
    const buckets: Record<string, Array<{ time: Date; count: number; total: number }>> = {};
    const percentiles: Record<string, Array<{ time: Date; value: number }>> = {
      p50: [], p95: [], p99: [], pctBelow1ms: [], pctAbove100ms: [],
    };

    for (const row of data) {
      const entry = { time: new Date(row.time), value: Number(row.value) };
      const metricShort = row.metric_name.replace('db.mysql.query_response_time.', '');

      if (metricShort === 'p50') percentiles.p50.push(entry);
      else if (metricShort === 'p95') percentiles.p95.push(entry);
      else if (metricShort === 'p99') percentiles.p99.push(entry);
      else if (metricShort === 'pct_below_1ms') percentiles.pctBelow1ms.push(entry);
      else if (metricShort === 'pct_above_100ms') percentiles.pctAbove100ms.push(entry);
      else if (metricShort.startsWith('bucket_')) {
        const labels = typeof row.labels === 'string' ? JSON.parse(row.labels) : row.labels;
        const bucket = labels?.bucket || 'unknown';
        if (!buckets[bucket]) buckets[bucket] = [];
        if (metricShort === 'bucket_count') {
          const existing = buckets[bucket].find(b => b.time.getTime() === entry.time.getTime());
          if (existing) existing.count = entry.value;
          else buckets[bucket].push({ time: entry.time, count: entry.value, total: 0 });
        } else if (metricShort === 'bucket_total') {
          const existing = buckets[bucket].find(b => b.time.getTime() === entry.time.getTime());
          if (existing) existing.total = entry.value;
          else buckets[bucket].push({ time: entry.time, count: 0, total: entry.value });
        }
      }
    }

    return {
      p50: this.latest(percentiles.p50),
      p95: this.latest(percentiles.p95),
      p99: this.latest(percentiles.p99),
      pctBelow1ms: this.latest(percentiles.pctBelow1ms),
      pctAbove100ms: this.latest(percentiles.pctAbove100ms),
      buckets,
      timeSeries: percentiles,
    };
  }

  private transformPXC(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      clusterHealth: [], flowControlImpact: [], certificationEfficiency: [],
      writeThroughput: [], replicationThroughput: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.pxc.', '');
      const entry = { time: new Date(row.time), value: Number(row.value) };
      const map: Record<string, string> = {
        cluster_health: 'clusterHealth', flow_control_impact: 'flowControlImpact',
        certification_efficiency: 'certificationEfficiency', write_throughput: 'writeThroughput',
        replication_throughput: 'replicationThroughput',
      };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push(entry);
    }

    return {
      clusterHealth: this.latest(metrics.clusterHealth),
      flowControlImpact: this.latest(metrics.flowControlImpact),
      certificationEfficiency: this.latest(metrics.certificationEfficiency),
      writeThroughput: this.latest(metrics.writeThroughput),
      replicationThroughput: this.latest(metrics.replicationThroughput),
      timeSeries: metrics,
    };
  }

  private transformThreadPool(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      threads: [], activeThreads: [], idleThreads: [], overflows: [], waits: [], queues: [],
      highPrioThreads: [], highPrioOverflows: [], utilization: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.threadpool.', '');
      const entry = { time: new Date(row.time), value: Number(row.value) };
      const map: Record<string, string> = {
        threads: 'threads', active_threads: 'activeThreads', idle_threads: 'idleThreads',
        overflows: 'overflows', waits: 'waits', queues: 'queues',
        high_prio_threads: 'highPrioThreads', high_prio_overflows: 'highPrioOverflows',
        utilization: 'utilization',
      };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push(entry);
    }

    return {
      threads: this.latest(metrics.threads),
      activeThreads: this.latest(metrics.activeThreads),
      idleThreads: this.latest(metrics.idleThreads),
      overflows: this.latest(metrics.overflows),
      waits: this.latest(metrics.waits),
      queues: this.latest(metrics.queues),
      highPrioThreads: this.latest(metrics.highPrioThreads),
      highPrioOverflows: this.latest(metrics.highPrioOverflows),
      utilization: this.latest(metrics.utilization),
      timeSeries: metrics,
    };
  }

  private transformXtraBackup(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      changedPages: [], oldestLsn: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.xtrabackup.', '');
      const entry = { time: new Date(row.time), value: Number(row.value) };
      const map: Record<string, string> = {
        changed_pages: 'changedPages', oldest_lsn: 'oldestLsn',
      };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push(entry);
    }

    return {
      changedPages: this.latest(metrics.changedPages),
      oldestLsn: this.latest(metrics.oldestLsn),
      timeSeries: metrics,
    };
  }

  private transformAudit(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      events: [], eventsFiltered: [], eventsLost: [], eventsWritten: [], logSize: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.audit.', '');
      const entry = { time: new Date(row.time), value: Number(row.value) };
      const map: Record<string, string> = {
        events: 'events', events_filtered: 'eventsFiltered',
        events_lost: 'eventsLost', events_written: 'eventsWritten', log_size: 'logSize',
      };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push(entry);
    }

    return {
      events: this.latest(metrics.events),
      eventsFiltered: this.latest(metrics.eventsFiltered),
      eventsLost: this.latest(metrics.eventsLost),
      eventsWritten: this.latest(metrics.eventsWritten),
      logSize: this.latest(metrics.logSize),
      timeSeries: metrics,
    };
  }

  private latest(ts: Array<{ time: Date; value: number }>): number {
    return ts?.length ? ts[ts.length - 1].value : 0;
  }
}
