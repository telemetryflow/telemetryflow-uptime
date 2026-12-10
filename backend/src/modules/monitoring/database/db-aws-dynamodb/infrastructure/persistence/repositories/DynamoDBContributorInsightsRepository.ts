import { Injectable } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { IDynamoDBContributorInsightsRepository, ContributorInsight } from '../../../domain/repositories/IDynamoDBContributorInsightsRepository';

@Injectable()
export class DynamoDBContributorInsightsRepositoryImpl implements IDynamoDBContributorInsightsRepository {
  private readonly chClient = this.clickhouse.getClient();

  constructor(private readonly clickhouse: ClickHouseService) {}

  async insertInsights(insights: ContributorInsight[]): Promise<void> {
    if (insights.length === 0) return;
    await this.chClient.insert({
      table: 'db_dynamodb_contributor_insights',
      values: insights.map((i) => ({
        timestamp: i.timestamp.toISOString(),
        tenant_id: i.tenantId || '',
        organization_id: i.organizationId,
        workspace_id: i.workspaceId || '',
        instance_id: i.instanceId,
        table_name: i.tableName,
        region: i.region,
        insight_type: i.insightType,
        partition_key: i.partitionKey || '',
        sort_key: i.sortKey || '',
        request_count: i.requestCount,
        percentage: i.percentage,
        collected_at: i.collectedAt.toISOString(),
      })),
      format: 'JSONEachRow',
    });
  }

  async getTopKeys(params: {
    organizationId: string;
    tableName: string;
    insightType: 'ACCESSED' | 'THROTTLED';
    limit?: number;
  }): Promise<ContributorInsight[]> {
    const query = `
      SELECT *
      FROM db_dynamodb_contributor_insights
      WHERE organization_id = {organizationId:String}
        AND table_name = {tableName:String}
        AND insight_type = {insightType:String}
      ORDER BY collected_at DESC, request_count DESC
      LIMIT {limit:UInt32}
    `;
    const result = await this.chClient.query({
      query,
      query_params: {
        organizationId: params.organizationId,
        tableName: params.tableName,
        insightType: params.insightType,
        limit: params.limit ?? 20,
      },
      format: 'JSONEachRow',
    });
    const data = (await result.json()) as Record<string, unknown>[];

    return data.map((row) => ({
      timestamp: new Date(String(row.timestamp ?? '')),
      tenantId: String(row.tenant_id ?? ''),
      organizationId: String(row.organization_id ?? ''),
      workspaceId: String(row.workspace_id ?? ''),
      instanceId: String(row.instance_id ?? ''),
      tableName: String(row.table_name ?? ''),
      region: String(row.region ?? ''),
      insightType: String(row.insight_type ?? ''),
      partitionKey: String(row.partition_key ?? ''),
      sortKey: String(row.sort_key ?? ''),
      requestCount: Number(row.request_count ?? 0),
      percentage: Number(row.percentage ?? 0),
      collectedAt: new Date(String(row.collected_at ?? '')),
    }));
  }
}
