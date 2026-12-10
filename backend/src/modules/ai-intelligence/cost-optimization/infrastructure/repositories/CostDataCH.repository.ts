import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import type {
  ICostDataRepository,
  CostDataFilter,
  CostDataPoint,
} from "../../domain/repositories/ICostDataRepository";
import type { CostLineItem } from "../../domain/value-objects/CostLineItem";
import { COST_GROUP_BY_COLUMNS } from "../../domain/value-objects/CostGroupBy";

@Injectable()
export class CostDataCHRepository implements ICostDataRepository {
  private readonly logger = new Logger(CostDataCHRepository.name);
  private readonly db = process.env.CLICKHOUSE_DB || "telemetryflow_db";

  constructor(private readonly ch: ClickHouseService) {}

  private get client() {
    return this.ch.getClient();
  }

  async insert(items: CostLineItem[], organizationId?: string): Promise<void> {
    if (!items.length) return;
    const rows = items.map((item) => ({
      organization_id: organizationId || "",
      workspace_id: "",
      cloud_account_id: item.cloudAccountId,
      provider: item.provider,
      timestamp: item.timestamp.toISOString().replace("T", " ").replace("Z", ""),
      service_name: item.serviceName,
      service_category: item.serviceCategory,
      region: item.region,
      resource_id: item.resourceId,
      usage_amount: item.usageAmount,
      usage_unit: item.usageUnit,
      cost_amount: item.costAmount,
      cost_currency: item.costCurrency,
      cost_usd: item.costUsd,
      pricing_model: item.pricingModel,
      allocation_tags: JSON.stringify(item.allocationTags ?? {}),
    }));
    try {
      await this.client.insert({
        table: `${this.db}.cost_data`,
        values: rows,
        format: "JSONEachRow",
      });
    } catch (err: any) {
      this.logger.error(`Failed to insert cost data: ${err.message}`);
      throw err;
    }
  }

  async queryBreakdown(
    filter: CostDataFilter,
    groupBy: string[],
  ): Promise<CostDataPoint[]> {
    const unknown = groupBy.filter(
      (c) => !(COST_GROUP_BY_COLUMNS as readonly string[]).includes(c),
    );
    if (!groupBy.length || unknown.length) {
      throw new BadRequestException("Unsupported groupBy column");
    }
    const cols = groupBy.join(", ");
    const query = `
      SELECT ${cols}, sum(total_cost_usd) AS total_cost_usd, sum(total_usage) AS total_usage, sum(line_count) AS line_count
      FROM ${this.db}.cost_data_daily_mv
      WHERE organization_id = {organizationId:String}
        AND day >= {from:String} AND day <= {to:String}
        ${filter.providers?.length ? "AND provider IN {providers:Array(String)}" : ""}
      GROUP BY ${cols}
      ORDER BY total_cost_usd DESC
    `;
    return this.execQuery<CostDataPoint>(query, this.rangeParams(filter), (r) => ({
      date: String(r.day ?? ""),
      provider: String(r.provider ?? ""),
      serviceName: String(r.service_name ?? ""),
      serviceCategory: String(r.service_category ?? ""),
      region: String(r.region ?? ""),
      pricingModel: String(r.pricing_model ?? ""),
      totalCostUsd: Number(r.total_cost_usd ?? 0),
      totalUsage: Number(r.total_usage ?? 0),
      lineCount: Number(r.line_count ?? 0),
    }));
  }

  async queryTrend(
    filter: CostDataFilter,
    granularity: "daily" | "monthly",
  ): Promise<CostDataPoint[]> {
    const table = granularity === "monthly" ? "cost_data_monthly_mv" : "cost_data_daily_mv";
    const dateCol = granularity === "monthly" ? "month" : "day";
    const query = `
      SELECT ${dateCol}, provider, sum(total_cost_usd) AS total_cost_usd, sum(line_count) AS line_count
      FROM ${this.db}.${table}
      WHERE organization_id = {organizationId:String}
        AND ${dateCol} >= {from:String} AND ${dateCol} <= {to:String}
      GROUP BY ${dateCol}, provider
      ORDER BY ${dateCol} ASC
    `;
    const params = this.rangeParams({ ...filter, providers: undefined });
    return this.execQuery<CostDataPoint>(query, params, (r) => ({
      date: String(r[dateCol] ?? ""),
      provider: String(r.provider ?? ""),
      serviceName: "",
      serviceCategory: "",
      region: "",
      pricingModel: "",
      totalCostUsd: Number(r.total_cost_usd ?? 0),
      totalUsage: 0,
      lineCount: Number(r.line_count ?? 0),
    }));
  }

  async queryByProvider(
    filter: CostDataFilter,
  ): Promise<{ provider: string; totalCostUsd: number }[]> {
    const query = `
      SELECT provider, sum(total_cost_usd) AS total_cost_usd
      FROM ${this.db}.cost_data_daily_mv
      WHERE organization_id = {organizationId:String}
        AND day >= {from:String} AND day <= {to:String}
      GROUP BY provider ORDER BY total_cost_usd DESC
    `;
    return this.execQuery(query, this.rangeParams(filter), (r) => ({
      provider: r.provider as string,
      totalCostUsd: Number(r.total_cost_usd ?? 0),
    }));
  }

  async queryTopServices(
    filter: CostDataFilter,
    limit = 10,
  ): Promise<{ serviceName: string; provider: string; totalCostUsd: number }[]> {
    const query = `
      SELECT service_name, provider, sum(total_cost_usd) AS total_cost_usd
      FROM ${this.db}.cost_data_daily_mv
      WHERE organization_id = {organizationId:String}
        AND day >= {from:String} AND day <= {to:String}
      GROUP BY service_name, provider ORDER BY total_cost_usd DESC LIMIT {limit:UInt32}
    `;
    const rows = Math.trunc(Number(limit));
    const params = {
      ...this.rangeParams(filter),
      limit: rows > 0 ? Math.min(rows, 1000) : 10,
    };
    return this.execQuery(query, params, (r) => ({
      serviceName: r.service_name as string,
      provider: r.provider as string,
      totalCostUsd: Number(r.total_cost_usd ?? 0),
    }));
  }

  async queryCurrentSpend(filter: CostDataFilter): Promise<number> {
    const query = `
      SELECT sum(total_cost_usd) AS total_cost_usd
      FROM ${this.db}.cost_data_daily_mv
      WHERE organization_id = {organizationId:String}
        AND day >= {from:String} AND day <= {to:String}
    `;
    const rows = await this.execQuery<{ total_cost_usd: number }>(
      query,
      this.rangeParams(filter),
      (r) => ({ total_cost_usd: Number(r.total_cost_usd ?? 0) }),
    );
    return rows[0]?.total_cost_usd ?? 0;
  }

  async queryDailySpend(
    organizationId: string,
    provider: string,
    days: number,
  ): Promise<{ day: string; totalCostUsd: number }[]> {
    const from = new Date();
    from.setDate(from.getDate() - days);
    const query = `
      SELECT day, sum(total_cost_usd) AS total_cost_usd
      FROM ${this.db}.cost_data_daily_mv
      WHERE organization_id = {organizationId:String}
        AND provider = {provider:String}
        AND day >= {from:String}
      GROUP BY day ORDER BY day ASC
    `;
    const params = { organizationId, provider, from: this.toDate(from) };
    return this.execQuery(query, params, (r) => ({
      day: r.day as string,
      totalCostUsd: Number(r.total_cost_usd ?? 0),
    }));
  }

  private async execQuery<T>(
    query: string,
    query_params: Record<string, unknown>,
    mapper: (row: Record<string, unknown>) => T,
  ): Promise<T[]> {
    try {
      const result = await this.client.query({
        query,
        query_params,
        format: "JSONEachRow",
      });
      const rows = await result.json<Record<string, unknown>>();
      return rows.map(mapper);
    } catch (err: any) {
      this.logger.error(`ClickHouse query failed: ${err.message}`);
      return [];
    }
  }

  private rangeParams(filter: CostDataFilter): Record<string, unknown> {
    return {
      organizationId: filter.organizationId,
      from: this.toDate(filter.from),
      to: this.toDate(filter.to),
      ...(filter.providers?.length ? { providers: filter.providers } : {}),
    };
  }

  private toDate(d: Date): string {
    return d.toISOString().split("T")[0];
  }
}
