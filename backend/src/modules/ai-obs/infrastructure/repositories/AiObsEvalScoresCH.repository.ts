/**
 * AI Observability — eval-scores ClickHouse repository (Wave 5).
 *
 * Writes the per-example score stream produced by an eval run to
 * `${database}.llm_eval_scores` (JSONEachRow insert) and reads back the score
 * distribution for the eval dashboard. Discipline (backend/CLAUDE.md):
 *   - `${database}.`-prefixed table refs (getDatabase(), no hardcoded name),
 *   - datetime bounds wrapped `parseDateTime64BestEffort({p:String}, 3)`,
 *   - ALL filter values bound via `query_params` (no interpolation),
 *   - every read org-scoped from the resolved JWT context.
 */
import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import type {
  IAiObsEvalScoresRepository,
  EvalScoreRow,
  EvalScoreAggregate,
  ScoreDistributionBucket,
} from "../../domain/repositories/IAiObsEvalRepository";

type Row = Record<string, unknown>;

/** ClickHouse DateTime64(3)-compatible UTC string from a Date. */
function toChTs(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

@Injectable()
export class AiObsEvalScoresCHRepository implements IAiObsEvalScoresRepository {
  private readonly logger = new Logger(AiObsEvalScoresCHRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  private get db(): string {
    return this.clickhouse.getDatabase();
  }

  async writeScores(rows: EvalScoreRow[]): Promise<void> {
    if (rows.length === 0) return;
    const values = rows.map((r) => ({
      eval_id: r.evalId,
      evaluation_id: r.evaluationId,
      organization_id: r.organizationId,
      tenant_id: r.tenantId ?? "",
      trace_id: r.traceId ?? "",
      span_id: r.spanId ?? "",
      example_id: r.exampleId ?? "",
      evaluator_name: r.evaluatorName,
      label: r.label ?? "",
      score: r.score,
      passed: r.passed ? 1 : 0,
      explanation: r.explanation ?? "",
      timestamp: toChTs(r.timestamp),
    }));
    await this.client.insert({
      table: `${this.db}.llm_eval_scores`,
      values,
      format: "JSONEachRow",
    });
    this.logger.debug(`Wrote ${values.length} eval score(s) to ClickHouse`);
  }

  async getScoreDistribution(
    organizationId: string,
    evaluationId: string,
    from: Date,
    to: Date,
  ): Promise<EvalScoreAggregate> {
    const params = {
      orgId: organizationId,
      evaluationId,
      fromTime: toChTs(from),
      toTime: toChTs(to),
    };
    const where = `
      organization_id = {orgId:String}
      AND evaluation_id = {evaluationId:String}
      AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
      AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
    `;

    const aggQuery = `
      SELECT
        count()                                       AS totalScores,
        avg(score)                                    AS meanScore,
        sum(passed) / greatest(count(), 1)            AS passRate
      FROM ${this.db}.llm_eval_scores
      WHERE ${where}
    `;
    // 10 fixed 0.1-wide buckets over the 0..1 score range.
    const distQuery = `
      SELECT
        toString(least(floor(score * 10), 9)) AS bucket,
        count()                               AS count
      FROM ${this.db}.llm_eval_scores
      WHERE ${where}
      GROUP BY bucket
      ORDER BY bucket ASC
    `;

    const [aggRes, distRes] = await Promise.all([
      this.client.query({ query: aggQuery, query_params: params, format: "JSONEachRow" }),
      this.client.query({ query: distQuery, query_params: params, format: "JSONEachRow" }),
    ]);

    const aggRow = ((await aggRes.json<Row>())[0] ?? {}) as Row;
    const distRows = await distRes.json<Row>();
    const distribution: ScoreDistributionBucket[] = distRows.map((r) => ({
      bucket: String(r.bucket ?? "0"),
      count: Number(r.count ?? 0),
    }));

    return {
      totalScores: Number(aggRow.totalScores ?? 0),
      meanScore: Number(aggRow.meanScore ?? 0),
      passRate: Number(aggRow.passRate ?? 0),
      distribution,
    };
  }
}
