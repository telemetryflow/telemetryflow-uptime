/**
 * AnalyzeQuery Handler
 *
 * Gathers query stats (fingerprint, execution times, block I/O, wait events),
 * table schemas involved, and existing indexes. Constructs an LLM prompt
 * requesting optimization suggestions and parses the response into structured
 * recommendations.
 */

import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { AnalyzeQueryCommand } from '../commands/AnalyzeQuery.command';
import {
  POSTGRES_QUERY_REPOSITORY,
  IPostgresQueryRepository,
  POSTGRES_TABLE_STATS_REPOSITORY,
  IPostgresTableStatsRepository,
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
} from '../../domain/repositories';
import {
  LLM_PROVIDER_REPOSITORY,
  ILLMProviderRepository,
} from '@/modules/llm/domain/repositories';
import { LLMAdapterFactory } from '@/modules/llm/infrastructure/providers';
import { PostgreSQLAnalysisPrompts } from '../../infrastructure/services/PostgreSQLAnalysisPrompts';

export interface QueryOptimizationRecommendation {
  type: 'query_rewrite' | 'index_addition' | 'config_change' | 'schema_change';
  priority: 'critical' | 'high' | 'medium' | 'low';
  queryid: string | null;
  description: string;
  suggestion: string;
  expectedImpact: string;
  rationale: string;
}

export interface QueryConfigSuggestion {
  parameter: string;
  currentValue: string;
  suggestedValue: string;
  rationale: string;
}

export interface AnalyzeQueryResult {
  analysis: {
    summary: string;
    worstQueries: string[];
    patterns: string[];
  };
  recommendations: QueryOptimizationRecommendation[];
  configSuggestions: QueryConfigSuggestion[];
  providerId: string;
  model: string;
  tokensUsed: {
    prompt: number;
    completion: number;
    total: number;
  };
  latencyMs: number;
}

@CommandHandler(AnalyzeQueryCommand)
export class AnalyzeQueryHandler
  implements ICommandHandler<AnalyzeQueryCommand, AnalyzeQueryResult>
{
  private readonly logger = new Logger(AnalyzeQueryHandler.name);

  constructor(
    @Inject(POSTGRES_QUERY_REPOSITORY)
    private readonly queryRepo: IPostgresQueryRepository,
    @Inject(POSTGRES_TABLE_STATS_REPOSITORY)
    private readonly tableStatsRepo: IPostgresTableStatsRepository,
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
    @Inject(LLM_PROVIDER_REPOSITORY)
    private readonly providerRepository: ILLMProviderRepository,
    private readonly adapterFactory: LLMAdapterFactory,
  ) {}

  async execute(command: AnalyzeQueryCommand): Promise<AnalyzeQueryResult> {
    const startTime = Date.now();
    const { instanceId, organizationId, queryid } = command;

    this.logger.log(
      `Starting query optimization analysis for instance ${instanceId}${queryid ? ` query ${queryid}` : ' (top-N)'}`,
    );

    // 1. Gather query stats
    const now = new Date();
    const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    let queries: Array<Record<string, unknown>>;
    if (queryid) {
      const detail = await this.queryRepo.getQueryDetail({
        instanceId,
        organizationId,
        queryid,
        startTime: from,
        endTime: now,
      });
      queries = detail ? [this.sanitizeQueryStat(detail)] : [];
    } else {
      const topQueries = await this.queryRepo.getTopQueries({
        instanceId,
        organizationId,
        orderBy: 'totalExecTimeMs',
        startTime: from,
        endTime: now,
        limit: 10,
      });
      queries = topQueries.map((q) => this.sanitizeQueryStat(q));
    }

    // 2. Gather table stats
    const tableStats = await this.tableStatsRepo.getTableStats({
      instanceId,
      organizationId,
      startTime: from,
      endTime: now,
      limit: 20,
    });

    // 3. Gather index stats
    const indexStats = await this.tableStatsRepo.getIndexStats({
      instanceId,
      organizationId,
      startTime: from,
      endTime: now,
    });

    // 4. Gather instance metrics for context
    const instanceMetrics = await this.metricsRepo.getLatestValues({
      instanceId,
      organizationId,
      metricNames: [
        'db.postgresql.connections.active',
        'db.postgresql.connections.max',
        'db.postgresql.transactions.xid_age',
        'db.postgresql.transactions.xid_age_pct',
      ],
    });

    const instanceMetadata = {
      metrics: instanceMetrics.map((m) => ({
        metricName: m.metricName,
        value: m.value,
        timestamp: m.timestamp,
      })),
    };

    // 5. Get LLM provider
    const provider =
      await this.providerRepository.findDefaultByOrganization(organizationId);
    if (!provider) {
      throw new Error(
        'No LLM provider configured. Please add an LLM provider in settings.',
      );
    }

    // 6. Build prompt
    const userPrompt = PostgreSQLAnalysisPrompts.buildQueryOptimizationPrompt({
      queries,
      tableStats: tableStats.map((t) => this.sanitizeTableStat(t)),
      indexStats: indexStats.map((i) => ({
        schemaname: i.schemaname,
        tablename: i.tablename,
        seqScan: i.seqScan,
        idxScan: i.idxScan,
        seqTupRead: i.seqTupRead,
        idxTupFetch: i.idxTupFetch,
      })),
      instanceMetadata,
    });

    // 7. Call LLM
    const adapter = this.adapterFactory.getAdapter(
      provider.getProviderType().toString(),
      provider.getBaseUrl(),
    );
    const modelConfig = provider.getModelConfig();

    const result = await adapter.chat(
      provider.getEncryptedApiKey().getValue(),
      {
        model: provider.getModelId(),
        messages: [
          {
            role: 'system',
            content: PostgreSQLAnalysisPrompts.QUERY_OPTIMIZATION_SYSTEM,
          },
          { role: 'user', content: userPrompt },
        ],
        temperature: modelConfig.getTemperature() || 0.3,
        maxTokens: modelConfig.getMaxTokens() || 4096,
        topP: modelConfig.getTopP() || 0.9,
      },
    );

    // 8. Parse LLM response
    const parsed = this.parseLLMResponse(result.content);

    // 9. Update provider usage
    provider.recordUsage();
    await this.providerRepository.save(provider);

    const totalLatency = Date.now() - startTime;
    this.logger.log(
      `Query optimization analysis completed in ${totalLatency}ms`,
    );

    return {
      analysis: parsed.analysis ?? {
        summary: 'Analysis completed',
        worstQueries: [],
        patterns: [],
      },
      recommendations: parsed.recommendations ?? [],
      configSuggestions: parsed.configSuggestions ?? [],
      providerId: provider.getId(),
      model: result.model,
      tokensUsed: result.tokensUsed,
      latencyMs: totalLatency,
    };
  }

  /**
   * Parse the LLM response JSON, stripping markdown fences if present.
   */
  private parseLLMResponse(content: string): Record<string, any> {
    try {
      let cleaned = content.trim();
      // Strip markdown code fences if present
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
      }
      return JSON.parse(cleaned);
    } catch (error) {
      this.logger.warn(
        `Failed to parse LLM response as JSON: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {};
    }
  }

  /**
   * Sanitize a query stat for inclusion in the LLM prompt.
   * Removes sensitive fields and truncates long query text.
   */
  private sanitizeQueryStat(stat: Record<string, any>): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(stat)) {
      if (key === 'organizationId' || key === 'workspaceId' || key === 'tenantId') {
        continue;
      }
      if (key === 'queryText' && typeof value === 'string' && value.length > 500) {
        sanitized[key] = value.substring(0, 500) + '... [truncated]';
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  /**
   * Sanitize a table stat for inclusion in the LLM prompt.
   */
  private sanitizeTableStat(stat: Record<string, any>): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(stat)) {
      if (key === 'organizationId' || key === 'workspaceId' || key === 'tenantId') {
        continue;
      }
      sanitized[key] = value;
    }
    return sanitized;
  }
}
