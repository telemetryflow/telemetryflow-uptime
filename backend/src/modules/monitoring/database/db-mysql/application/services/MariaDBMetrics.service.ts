import { Injectable, NotFoundException } from '@nestjs/common';
import { ClickHouseService } from '../../../../../../shared/clickhouse/clickhouse.service';

@Injectable()
export class MariaDBMetricsService {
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

  async getQueryCacheMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.qcache.', instanceId, organizationId, from, to, step);
      return this.transformQueryCacheMetrics(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch query cache metrics: ${error.message}`);
    }
  }

  async getAriaMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.aria.', instanceId, organizationId, from, to, step);
      return this.transformAriaMetrics(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch Aria metrics: ${error.message}`);
    }
  }

  async getColumnStoreMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.columnstore.', instanceId, organizationId, from, to, step);
      return this.transformColumnStoreMetrics(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch ColumnStore metrics: ${error.message}`);
    }
  }

  async getSpiderMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.spider.', instanceId, organizationId, from, to, step);
      return this.transformSpiderMetrics(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch Spider metrics: ${error.message}`);
    }
  }

  async getThreadPoolMetrics(instanceId: string, organizationId: string, from: Date, to: Date, step: number = 60) {
    try {
      const data = await this.fetchMetrics('db.mysql.threadpool.', instanceId, organizationId, from, to, step);
      return this.transformThreadPoolMetrics(data);
    } catch (error) {
      throw new NotFoundException(`Failed to fetch thread pool metrics: ${error.message}`);
    }
  }

  private transformQueryCacheMetrics(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      hitRatio: [], fragmentation: [], memoryUtilization: [],
      queriesInCache: [], freeMemory: [], lowmemPrunes: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.qcache.', '').replace(/\./g, '_');
      const entry = { time: new Date(row.time), value: Number(row.value) };
      const bucket = metrics[key] || metrics[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())];
      if (bucket) bucket.push(entry);
    }

    return {
      hitRatio: this.latest(metrics.hitRatio), fragmentation: this.latest(metrics.fragmentation),
      memoryUtilization: this.latest(metrics.memoryUtilization), queriesInCache: this.latest(metrics.queriesInCache),
      freeMemory: this.latest(metrics.freeMemory), lowmemPrunes: this.latest(metrics.lowmemPrunes),
      timeSeries: metrics,
    };
  }

  private transformAriaMetrics(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      pagecacheHitRatio: [], blocksUsed: [], blocksUnused: [], blocksNotFlushed: [],
      reads: [], writes: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.aria.pagecache.', '').replace('db.mysql.aria.', '');
      const map: Record<string, string> = { hit_ratio: 'pagecacheHitRatio', blocks_used: 'blocksUsed', blocks_unused: 'blocksUnused', blocks_not_flushed: 'blocksNotFlushed', reads: 'reads', writes: 'writes' };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push({ time: new Date(row.time), value: Number(row.value) });
    }

    return {
      pagecacheHitRatio: this.latest(metrics.pagecacheHitRatio), blocksUsed: this.latest(metrics.blocksUsed),
      blocksUnused: this.latest(metrics.blocksUnused), blocksNotFlushed: this.latest(metrics.blocksNotFlushed),
      timeSeries: metrics,
    };
  }

  private transformColumnStoreMetrics(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      extentTotal: [], extentUsed: [], pmCacheHitRatio: [],
      pmCacheBlocksUsed: [], pmCacheBlocksTotal: [],
      batchInsertRows: [], batchInsertBlocks: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.columnstore.', '').replace(/\./g, '_');
      const map: Record<string, string> = { extent_total: 'extentTotal', extent_used: 'extentUsed', pm_cache_hit_ratio: 'pmCacheHitRatio', pm_cache_blocks_used: 'pmCacheBlocksUsed', pm_cache_blocks_total: 'pmCacheBlocksTotal', batch_insert_rows: 'batchInsertRows', batch_insert_blocks: 'batchInsertBlocks' };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push({ time: new Date(row.time), value: Number(row.value) });
    }

    return {
      extentTotal: this.latest(metrics.extentTotal), extentUsed: this.latest(metrics.extentUsed),
      pmCacheHitRatio: this.latest(metrics.pmCacheHitRatio),
      timeSeries: metrics,
    };
  }

  private transformSpiderMetrics(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      connPoolUsed: [], connPoolTotal: [], linkErrors: [], linkThreadsRunning: [], directErrors: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.spider.', '').replace(/\./g, '_');
      const map: Record<string, string> = { conn_pool_used: 'connPoolUsed', conn_pool_total: 'connPoolTotal', link_errors: 'linkErrors', link_threads_running: 'linkThreadsRunning', direct_errors: 'directErrors' };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push({ time: new Date(row.time), value: Number(row.value) });
    }

    const used = this.latest(metrics.connPoolUsed);
    const total = this.latest(metrics.connPoolTotal);
    return {
      connPoolUsed: used, connPoolTotal: total,
      linkErrors: this.latest(metrics.linkErrors), linkThreadsRunning: this.latest(metrics.linkThreadsRunning),
      directErrors: this.latest(metrics.directErrors),
      connPoolUtilization: total ? used / total : 0,
      timeSeries: metrics,
    };
  }

  private transformThreadPoolMetrics(data: any[]) {
    const metrics: Record<string, Array<{ time: Date; value: number }>> = {
      threads: [], activeThreads: [], idleThreads: [], overflows: [], waits: [], queues: [],
    };

    for (const row of data) {
      const key = row.metric_name.replace('db.mysql.threadpool.', '');
      const map: Record<string, string> = { threads: 'threads', active_threads: 'activeThreads', idle_threads: 'idleThreads', overflows: 'overflows', waits: 'waits', queues: 'queues' };
      const bucket = metrics[map[key]];
      if (bucket) bucket.push({ time: new Date(row.time), value: Number(row.value) });
    }

    const active = this.latest(metrics.activeThreads);
    const total = this.latest(metrics.threads);
    return {
      threads: total, activeThreads: active, idleThreads: this.latest(metrics.idleThreads),
      overflows: this.latest(metrics.overflows), waits: this.latest(metrics.waits), queues: this.latest(metrics.queues),
      utilization: total ? active / total : 0,
      timeSeries: metrics,
    };
  }

  private latest(ts: Array<{ time: Date; value: number }>): number {
    return ts?.length ? ts[ts.length - 1].value : 0;
  }
}
