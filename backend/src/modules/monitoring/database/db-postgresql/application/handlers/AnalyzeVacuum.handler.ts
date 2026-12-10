/**
 * AnalyzeVacuum Handler
 *
 * Gathers current autovacuum config, dead tuple metrics per table,
 * XID age, and vacuum history. Constructs an LLM prompt for vacuum
 * tuning and returns parameter change recommendations.
 */

import { ICommandHandler, CommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { AnalyzeVacuumCommand } from '../commands/AnalyzeVacuum.command';
import {
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
  POSTGRES_TABLE_STATS_REPOSITORY,
  IPostgresTableStatsRepository,
} from '../../domain/repositories';
import {
  LLM_PROVIDER_REPOSITORY,
  ILLMProviderRepository,
} from '@/modules/llm/domain/repositories';
import { LLMAdapterFactory } from '@/modules/llm/infrastructure/providers';
import { PostgreSQLAnalysisPrompts } from '../../infrastructure/services/PostgreSQLAnalysisPrompts';

export interface VacuumParameterChange {
  parameter: string;
  scope: 'global' | 'table';
  tableName: string | null;
  currentValue: string;
  suggestedValue: string;
  rationale: string;
}

export interface VacuumRecommendation {
  priority: 'critical' | 'high' | 'medium' | 'low';
  scope: 'global' | 'table_specific';
  tableName: string | null;
  description: string;
  suggestion: string;
  expectedImpact: string;
  rationale: string;
}

export interface AnalyzeVacuumResult {
  analysis: {
    summary: string;
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    xidWraparoundRisk: boolean;
    tablesNeedingAttention: string[];
    autovacuumWorkerUtilization: string;
  };
  recommendations: VacuumRecommendation[];
  parameterChanges: VacuumParameterChange[];
  providerId: string;
  model: string;
  tokensUsed: {
    prompt: number;
    completion: number;
    total: number;
  };
  latencyMs: number;
}

@CommandHandler(AnalyzeVacuumCommand)
export class AnalyzeVacuumHandler
  implements ICommandHandler<AnalyzeVacuumCommand, AnalyzeVacuumResult>
{
  private readonly logger = new Logger(AnalyzeVacuumHandler.name);

  constructor(
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
    @Inject(POSTGRES_TABLE_STATS_REPOSITORY)
    private readonly tableStatsRepo: IPostgresTableStatsRepository,
    @Inject(LLM_PROVIDER_REPOSITORY)
    private readonly providerRepository: ILLMProviderRepository,
    private readonly adapterFactory: LLMAdapterFactory,
  ) {}

  async execute(command: AnalyzeVacuumCommand): Promise<AnalyzeVacuumResult> {
    const startTime = Date.now();
    const { instanceId, organizationId } = command;

    this.logger.log(
      `Starting vacuum tuning analysis for instance ${instanceId}`,
    );

    const now = new Date();
    const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // 1. Gather vacuum-related metrics from ClickHouse
    const vacuumMetrics = await this.metricsRepo.getTimeSeries({
      instanceId,
      organizationId,
      metricNames: [
        'db.postgresql.transactions.xid_age',
        'db.postgresql.transactions.xid_age_pct',
        'db.postgresql.transactions.dead_tuples',
        'db.postgresql.bgwriter.vacuum_workers_active',
        'db.postgresql.bgwriter.checkpoints_timed',
        'db.postgresql.bgwriter.checkpoints_req',
        'db.postgresql.bgwriter.buffers_checkpoint',
        'db.postgresql.bgwriter.buffers_clean',
      ],
      startTime: from,
      endTime: now,
    });

    // 2. Gather table-level stats (dead tuples, last vacuum times)
    const tableStats = await this.tableStatsRepo.getTableStats({
      instanceId,
      organizationId,
      startTime: from,
      endTime: now,
      limit: 50,
    });

    // Sort by dead tuple count descending to surface problematic tables
    const sortedTableStats = [...tableStats].sort(
      (a, b) => (b.nDeadTup ?? 0) - (a.nDeadTup ?? 0),
    );

    // 3. Build instance metadata from available metrics
    const latestMetrics = await this.metricsRepo.getLatestValues({
      instanceId,
      organizationId,
      metricNames: [
        'db.postgresql.transactions.xid_age',
        'db.postgresql.transactions.xid_age_pct',
        'db.postgresql.bgwriter.vacuum_workers_active',
      ],
    });

    const instanceMetadata = {
      xidAge: latestMetrics.find(
        (m) => m.metricName === 'db.postgresql.transactions.xid_age',
      )?.value,
      xidAgePct: latestMetrics.find(
        (m) => m.metricName === 'db.postgresql.transactions.xid_age_pct',
      )?.value,
      vacuumWorkersActive: latestMetrics.find(
        (m) =>
          m.metricName === 'db.postgresql.bgwriter.vacuum_workers_active',
      )?.value,
    };

    // 4. Get LLM provider
    const provider =
      await this.providerRepository.findDefaultByOrganization(organizationId);
    if (!provider) {
      throw new Error(
        'No LLM provider configured. Please add an LLM provider in settings.',
      );
    }

    // 5. Build prompt
    const userPrompt = PostgreSQLAnalysisPrompts.buildVacuumTuningPrompt({
      vacuumMetrics: vacuumMetrics.map((m) => ({
        timestamp: m.timestamp,
        metricName: m.metricName,
        value: m.value,
        labels: m.labels,
      })),
      tableStats: sortedTableStats.slice(0, 25).map((t) => ({
        schemaname: t.schemaname,
        tablename: t.tablename,
        nLiveTup: t.nLiveTup,
        nDeadTup: t.nDeadTup,
        deadTupleRatio:
          t.nLiveTup + t.nDeadTup > 0
            ? (t.nDeadTup / (t.nLiveTup + t.nDeadTup)).toFixed(4)
            : '0',
        nTupIns: t.nTupIns,
        nTupUpd: t.nTupUpd,
        nTupDel: t.nTupDel,
        nTupHotUpd: t.nTupHotUpd,
        hotUpdateRatio:
          t.nTupUpd > 0 ? (t.nTupHotUpd / t.nTupUpd).toFixed(4) : '0',
        lastVacuum: t.lastVacuum,
        lastAutovacuum: t.lastAutovacuum,
        lastAnalyze: t.lastAnalyze,
        lastAutoanalyze: t.lastAutoanalyze,
        tableSizeBytes: t.tableSizeBytes,
        bloatPct: t.bloatPct,
      })),
      instanceMetadata,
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
            content: PostgreSQLAnalysisPrompts.VACUUM_TUNING_SYSTEM,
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
      `Vacuum tuning analysis completed in ${totalLatency}ms`,
    );

    return {
      analysis: parsed.analysis ?? {
        summary: 'Vacuum analysis completed',
        riskLevel: 'low',
        xidWraparoundRisk: false,
        tablesNeedingAttention: [],
        autovacuumWorkerUtilization: 'Unknown',
      },
      recommendations: parsed.recommendations ?? [],
      parameterChanges: parsed.parameterChanges ?? [],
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
