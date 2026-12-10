import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { IMssqlWaitRepository } from "../../../domain/repositories/index";

@Injectable()
export class MssqlWaitCHRepository implements IMssqlWaitRepository {
  private readonly logger = new Logger(MssqlWaitCHRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private rangeParams(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    categories?: string[];
  }): Record<string, unknown> {
    return {
      instanceId: options.instanceId,
      organizationId: options.organizationId,
      from: options.from.toISOString(),
      to: options.to.toISOString(),
      ...(options.categories?.length ? { categories: options.categories } : {}),
    };
  }
async getWaitStats(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    categories?: string[];
  }): Promise<any[]> {
    let query = `
      SELECT
        wait_type,
        wait_category,
        sum(waiting_tasks_count) as waiting_tasks_count,
        sum(wait_time_ms) as wait_time_ms,
        sum(signal_wait_time_ms) as signal_wait_time_ms,
        sum(resource_wait_time_ms) as resource_wait_time_ms,
        max(max_wait_time_ms) as max_wait_time_ms
      FROM ${this.clickhouse.qualifyTable("db_mssql_waits")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;
    if (options.categories && options.categories.length > 0) {
      query += ` AND wait_category IN {categories:Array(String)}`;
    }
query += `
      GROUP BY wait_type, wait_category
      ORDER BY wait_time_ms DESC
    `;
    const result = await this.clickhouse.getClient().query({ query, query_params: this.rangeParams(options), format: "JSONEachRow" });
    return result.json() as Promise<any[]>;
  }

  async getWaitStatsByCategory(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
  }): Promise<any[]> {
    const query = `
      SELECT
        wait_category,
        sum(wait_time_ms) as total_wait_time_ms,
        sum(waiting_tasks_count) as total_waiting_tasks,
        sum(signal_wait_time_ms) as total_signal_wait_ms,
        sum(resource_wait_time_ms) as total_resource_wait_ms
      FROM ${this.clickhouse.qualifyTable("db_mssql_waits")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY wait_category
      ORDER BY total_wait_time_ms DESC
    `;
    const result = await this.clickhouse.getClient().query({ query, query_params: this.rangeParams(options), format: "JSONEachRow" });
    return result.json() as Promise<any[]>;
  }

  async getWaitStatsTrend(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    categories?: string[];
  }): Promise<any[]> {
    let query = `
      SELECT
        toStartOfHour(timestamp) as hour,
        wait_category,
        sum(wait_time_ms) as total_wait_time_ms,
        sum(waiting_tasks_count) as total_waiting_tasks
      FROM ${this.clickhouse.qualifyTable("db_mssql_waits")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;
    if (options.categories && options.categories.length > 0) {
      query += ` AND wait_category IN {categories:Array(String)}`;
    }
query += `
      GROUP BY hour, wait_category
      ORDER BY hour ASC, wait_category
    `;
    const result = await this.clickhouse.getClient().query({ query, query_params: this.rangeParams(options), format: "JSONEachRow" });
    return result.json() as Promise<any[]>;
  }
}
