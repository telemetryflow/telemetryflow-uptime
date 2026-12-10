import { Injectable, NotFoundException } from '@nestjs/common';
import { ClickHouseService } from '../../../../../../shared/clickhouse/clickhouse.service';
import { resolveSortDirection } from '@/shared/security/safe-sort';

@Injectable()
export class PerconaUserStatsService {
  constructor(private readonly clickhouse: ClickHouseService) {}

  async getUserStats(instanceId: string, organizationId: string, from: Date, to: Date, sortBy: string = 'cpu_time', order: 'ASC' | 'DESC' = 'DESC', page: number = 1, pageSize: number = 10) {
    const db = this.clickhouse.getDatabase();
    const sql = `
      SELECT
        JSONExtractString(labels, 'user') as user,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.cpu_time' THEN value_float ELSE 0 END) as cpuTime,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.rows_read' THEN value_float ELSE 0 END) as rowsRead,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.rows_written' THEN value_float ELSE 0 END) as rowsWritten,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.total_connections' THEN value_float ELSE 0 END) as totalConnections,
        max(CASE WHEN metric_name = 'db.mysql.userstats.concurrent_connections' THEN value_float ELSE 0 END) as concurrentConnections,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.busy_time' THEN value_float ELSE 0 END) as busyTime,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.select_commands' THEN value_float ELSE 0 END) as selectCommands,
        sum(CASE WHEN metric_name = 'db.mysql.userstats.update_commands' THEN value_float ELSE 0 END) as updateCommands
      FROM ${db}.db_mysql_metrics
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        AND metric_name LIKE 'db.mysql.userstats.%'
      GROUP BY user
      ORDER BY ${this.mapSortField(sortBy)} ${resolveSortDirection(order)}
      LIMIT {pageSize:UInt32} OFFSET {offset:UInt32}
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: {
          instanceId, organizationId,
          from: from.toISOString().replace('T', ' ').replace('Z', ''),
          to: to.toISOString().replace('T', ' ').replace('Z', ''),
          pageSize, offset: (page - 1) * pageSize,
        },
        format: 'JSONEachRow',
      });

      const users = await result.json<any[]>();

      const countSql = `
        SELECT count(DISTINCT JSONExtractString(labels, 'user')) as total
        FROM ${db}.db_mysql_metrics
        WHERE instance_id = {instanceId:String}
          AND organization_id = {organizationId:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
          AND metric_name LIKE 'db.mysql.userstats.%'
      `;
      const countResult = await this.clickhouse.getClient().query({
        query: countSql,
        query_params: {
          instanceId, organizationId,
          from: from.toISOString().replace('T', ' ').replace('Z', ''),
          to: to.toISOString().replace('T', ' ').replace('Z', ''),
        },
        format: 'JSONEachRow',
      });
      const countData = (await countResult.json()) as Array<Record<string, unknown>>;
      const total = countData?.[0]?.['total'] ? Number(countData[0]['total']) : 0;

      return { users, pagination: { total, page, pageSize } };
    } catch (error) {
      throw new NotFoundException(`Failed to fetch Percona user stats: ${error.message}`);
    }
  }

  private mapSortField(sortBy: string): string {
    const map: Record<string, string> = {
      cpu_time: 'cpuTime', rows_read: 'rowsRead', rows_written: 'rowsWritten',
      total_connections: 'totalConnections', busy_time: 'busyTime',
      select_commands: 'selectCommands', update_commands: 'updateCommands',
    };
    return map[sortBy] || 'cpuTime';
  }
}
