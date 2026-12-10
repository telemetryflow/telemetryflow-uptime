/**
 * AnalyzeIndexes Handler
 *
 * Gathers sequential scan patterns, missing index candidates (high seq_scan tables),
 * existing indexes, and table sizes. Constructs an LLM prompt for index recommendations
 * and returns CREATE INDEX suggestions.
 */

import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { AnalyzeIndexesCommand } from '../commands/AnalyzeIndexes.command';
import {
  POSTGRES_TABLE_STATS_REPOSITORY,
  IPostgresTableStatsRepository,
} from '../../domain/repositories';
import {
  LLM_PROVIDER_REPOSITORY,
  ILLMProviderRepository,
} from '@/modules/llm/domain/repositories';
import { LLMAdapterFactory } from '@/modules/llm/infrastructure/providers';
import { PostgreSQLAnalysisPrompts } from '../../infrastructure/services/PostgreSQLAnalysisPrompts';

export interface IndexRecommendation {
  type: 'create_index' | 'drop_index' | 'reindex';
  priority: 'critical' | 'high' | 'medium' | 'low';
  tableName: string;
  schemaName: string;
  indexName: string;
  columns: string[];
  indexType: 'btree' | 'gin' | 'gist' | 'brin' | 'hash';
  sqlStatement: string;
  rationale: string;
  expectedImpact: string;
  tradeoffs: string;
}

export interface AnalyzeIndexesResult {
  analysis: {
    summary: string;
    tablesMissingIndexes: string[];
    unusedIndexes: string[];
    bloatedIndexes: string[];
  };
  recommendations: IndexRecommendation[];
  providerId: string;
  model: string;
  tokensUsed: {
    prompt: number;
    completion: number;
    total: number;
  };
  latencyMs: number;
}

@CommandHandler(AnalyzeIndexesCommand)
export class AnalyzeIndexesHandler
  implements ICommandHandler<AnalyzeIndexesCommand, AnalyzeIndexesResult>
{
  private readonly logger = new Logger(AnalyzeIndexesHandler.name);

  constructor(
    @Inject(POSTGRES_TABLE_STATS_REPOSITORY)
    private readonly tableStatsRepo: IPostgresTableStatsRepository,
    @Inject(LLM_PROVIDER_REPOSITORY)
    private readonly providerRepository: ILLMProviderRepository,
    private readonly adapterFactory: LLMAdapterFactory,
  ) {}

  async execute(command: AnalyzeIndexesCommand): Promise<AnalyzeIndexesResult> {
    const startTime = Date.now();
    const { instanceId, organizationId } = command;

    this.logger.log(
      `Starting index recommendation analysis for instance ${instanceId}`,
    );

    const now = new Date();
    const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // 1. Gather table-level statistics (scan patterns, sizes)
    const tableStats = await this.tableStatsRepo.getTableStats({
      instanceId,
      organizationId,
      startTime: from,
      endTime: now,
      limit: 50,
    });

    // 2. Gather index usage statistics
    const indexStats = await this.tableStatsRepo.getIndexStats({
      instanceId,
      organizationId,
      startTime: from,
      endTime: now,
    });

    // 3. Prepare data for LLM - prioritize tables with high sequential scans
    const tablesWithHighSeqScans = [...tableStats]
      .sort((a, b) => (b.seqScan ?? 0) - (a.seqScan ?? 0))
      .slice(0, 25)
      .map((t) => ({
        schemaname: t.schemaname,
        tablename: t.tablename,
        seqScan: t.seqScan,
        idxScan: t.idxScan,
        seqTupRead: t.seqTupRead,
        idxTupFetch: t.idxTupFetch,
        seqToIdxRatio:
          t.idxScan > 0 ? (t.seqScan / t.idxScan).toFixed(2) : 'N/A (no idx scans)',
        nLiveTup: t.nLiveTup,
        nDeadTup: t.nDeadTup,
        tableSizeBytes: t.tableSizeBytes,
        totalSizeBytes: t.totalSizeBytes,
        bloatPct: t.bloatPct,
        bloatBytes: t.bloatBytes,
      }));

    const indexUsageData = indexStats.map((i) => ({
      schemaname: i.schemaname,
      tablename: i.tablename,
      seqScan: i.seqScan,
      idxScan: i.idxScan,
      seqTupRead: i.seqTupRead,
      idxTupFetch: i.idxTupFetch,
    }));

    // 4. Get LLM provider
    const provider =
      await this.providerRepository.findDefaultByOrganization(organizationId);
    if (!provider) {
      throw new Error(
        'No LLM provider configured. Please add an LLM provider in settings.',
      );
    }

    // 5. Build prompt
    const userPrompt =
      PostgreSQLAnalysisPrompts.buildIndexRecommendationPrompt({
        tableStats: tablesWithHighSeqScans,
        indexStats: indexUsageData,
      });

    // 6. Call LLM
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
            content: PostgreSQLAnalysisPrompts.INDEX_RECOMMENDATION_SYSTEM,
          },
          { role: 'user', content: userPrompt },
        ],
        temperature: modelConfig.getTemperature() || 0.3,
        maxTokens: modelConfig.getMaxTokens() || 4096,
        topP: modelConfig.getTopP() || 0.9,
      },
    );

    // 7. Parse LLM response
    const parsed = this.parseLLMResponse(result.content);

    // 8. Update provider usage
    provider.recordUsage();
    await this.providerRepository.save(provider);

    const totalLatency = Date.now() - startTime;
    this.logger.log(
      `Index recommendation analysis completed in ${totalLatency}ms`,
    );

    return {
      analysis: parsed.analysis ?? {
        summary: 'Index analysis completed',
        tablesMissingIndexes: [],
        unusedIndexes: [],
        bloatedIndexes: [],
      },
      recommendations: parsed.recommendations ?? [],
      providerId: provider.getId(),
      model: result.model,
      tokensUsed: result.tokensUsed,
      latencyMs: totalLatency,
    };
  }

  private parseLLMResponse(content: string): Record<string, any> {
    try {
      let cleaned = content.trim();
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
}
