import { Injectable, NotFoundException } from '@nestjs/common';
import { ClickHouseService } from '../../../../../../shared/clickhouse/clickhouse.service';

@Injectable()
export class ColumnStoreStorageService {
  constructor(private readonly clickhouse: ClickHouseService) {}

  private async queryMetrics(metricName: string, instanceId: string, organizationId: string, from: Date, to: Date): Promise<any[]> {
    const db = this.clickhouse.getDatabase();
    const sql = `
      SELECT timestamp as time, value_float as value
      FROM ${db}.db_mysql_metrics
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND metric_name = {metricName:String}
      ORDER BY time ASC
    `;

    const result = await this.clickhouse.getClient().query({
      query: sql,
      query_params: {
        instanceId, organizationId, metricName,
        from: from.toISOString().replace('T', ' ').replace('Z', ''),
        to: to.toISOString().replace('T', ' ').replace('Z', ''),
      },
      format: 'JSONEachRow',
    });

    return result.json<any[]>();
  }

  async getColumnStoreExtentStats(instanceId: string, organizationId: string, from: Date, to: Date) {
    try {
      const [total, used] = await Promise.all([
        this.queryMetrics('db.mysql.columnstore.extent.total', instanceId, organizationId, from, to),
        this.queryMetrics('db.mysql.columnstore.extent.used', instanceId, organizationId, from, to),
      ]);

      const latestTotal = total?.length ? Number(total[total.length - 1].value) : 0;
      const latestUsed = used?.length ? Number(used[used.length - 1].value) : 0;

      return {
        extentTotal: latestTotal,
        extentUsed: latestUsed,
        extentUtilization: latestTotal ? latestUsed / latestTotal : 0,
        timeSeries: { extentTotal: total, extentUsed: used },
      };
    } catch (error) {
      throw new NotFoundException(`Failed to fetch ColumnStore extent stats: ${error.message}`);
    }
  }

  async getPMCacheStats(instanceId: string, organizationId: string, from: Date, to: Date) {
    try {
      const [hitRatio, blocksUsed, blocksTotal] = await Promise.all([
        this.queryMetrics('db.mysql.columnstore.pm.cache.hit_ratio', instanceId, organizationId, from, to),
        this.queryMetrics('db.mysql.columnstore.pm.cache.blocks_used', instanceId, organizationId, from, to),
        this.queryMetrics('db.mysql.columnstore.pm.cache.blocks_total', instanceId, organizationId, from, to),
      ]);

      const latestHitRatio = hitRatio?.length ? Number(hitRatio[hitRatio.length - 1].value) : 0;
      const latestBlocksUsed = blocksUsed?.length ? Number(blocksUsed[blocksUsed.length - 1].value) : 0;
      const latestBlocksTotal = blocksTotal?.length ? Number(blocksTotal[blocksTotal.length - 1].value) : 0;

      return {
        pmCacheHitRatio: latestHitRatio,
        pmCacheBlocksUsed: latestBlocksUsed,
        pmCacheBlocksTotal: latestBlocksTotal,
        timeSeries: { pmCacheHitRatio: hitRatio, pmCacheBlocksUsed: blocksUsed, pmCacheBlocksTotal: blocksTotal },
      };
    } catch (error) {
      throw new NotFoundException(`Failed to fetch PM cache stats: ${error.message}`);
    }
  }

  async getBatchInsertStats(instanceId: string, organizationId: string, from: Date, to: Date) {
    try {
      const [rows, blocks] = await Promise.all([
        this.queryMetrics('db.mysql.columnstore.batch_insert.rows', instanceId, organizationId, from, to),
        this.queryMetrics('db.mysql.columnstore.batch_insert.blocks', instanceId, organizationId, from, to),
      ]);

      return {
        batchInsertRows: rows,
        batchInsertBlocks: blocks,
      };
    } catch (error) {
      throw new NotFoundException(`Failed to fetch batch insert stats: ${error.message}`);
    }
  }

  async getTableStats(instanceId: string, organizationId: string, from: Date, to: Date) {
    const db = this.clickhouse.getDatabase();
    const sql = `
      SELECT
        JSONExtractString(labels, 'database') as database,
        JSONExtractString(labels, 'table') as table,
        sum(CASE WHEN metric_name = 'db.mysql.columnstore.table.total_rows' THEN value_float ELSE 0 END) as totalRows,
        sum(CASE WHEN metric_name = 'db.mysql.columnstore.table.total_extents' THEN value_float ELSE 0 END) as totalExtents,
        sum(CASE WHEN metric_name = 'db.mysql.columnstore.table.total_size' THEN value_float ELSE 0 END) as totalSize,
        avg(CASE WHEN metric_name = 'db.mysql.columnstore.table.compression_ratio' THEN value_float ELSE NULL END) as avgCompressionRatio
      FROM ${db}.db_mysql_metrics
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND metric_name LIKE 'db.mysql.columnstore.table.%'
      GROUP BY database, table
      ORDER BY totalSize DESC
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: {
          instanceId, organizationId,
          from: from.toISOString().replace('T', ' ').replace('Z', ''),
          to: to.toISOString().replace('T', ' ').replace('Z', ''),
        },
        format: 'JSONEachRow',
      });

      return result.json<any[]>();
    } catch (error) {
      throw new NotFoundException(`Failed to fetch table stats: ${error.message}`);
    }
  }
}
