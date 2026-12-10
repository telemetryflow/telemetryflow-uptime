/**
 * AI Observability — Evals & Datasets PostgreSQL repository (Wave 5).
 *
 * Raw parameterized SQL over the Wave-1 tables (aiobs_datasets,
 * aiobs_dataset_examples, aiobs_evaluations, aiobs_eval_results,
 * aiobs_annotations) — no cross-module entity coupling. Every statement:
 *   - binds ALL values via $-placeholders (no string concatenation → no SQLi),
 *   - is org-scoped from the resolved JWT context,
 *   - soft-delete aware (`deleted_at IS NULL`).
 */
import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type {
  IAiObsEvalRepository,
  Dataset,
  DatasetExample,
  Evaluation,
  EvalResult,
  Annotation,
  CreateDatasetInput,
  CreateExampleInput,
  CreateEvaluationInput,
  CreateEvalResultInput,
  CreateAnnotationInput,
  UpdateAnnotationInput,
  Paginated,
} from "../../domain/repositories/IAiObsEvalRepository";

type Row = Record<string, unknown>;

const MAX_LIMIT = 500;

function clampLimit(limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) return 50;
  return Math.min(Math.floor(limit), MAX_LIMIT);
}

function clampOffset(offset: number): number {
  return Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
}

@Injectable()
export class AiObsEvalPgRepository implements IAiObsEvalRepository {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  // ── Datasets ─────────────────────────────────────────────────────────────────
  async createDataset(input: CreateDatasetInput): Promise<Dataset> {
    const rows: Row[] = await this.dataSource.query(
      `INSERT INTO aiobs_datasets
         (organization_id, workspace_id, name, slug, description, source, metadata, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
       RETURNING *`,
      [
        input.organizationId,
        input.workspaceId ?? null,
        input.name,
        input.slug,
        input.description ?? null,
        input.source ?? "manual",
        JSON.stringify(input.metadata ?? {}),
        input.createdBy ?? null,
      ],
    );
    return this.toDataset(rows[0]);
  }

  async listDatasets(
    organizationId: string,
    limit: number,
    offset: number,
    search?: string,
  ): Promise<Paginated<Dataset>> {
    const lim = clampLimit(limit);
    const off = clampOffset(offset);
    const params: unknown[] = [organizationId];
    let where = `organization_id = $1 AND deleted_at IS NULL`;
    if (search) {
      params.push(`%${search}%`);
      where += ` AND (name ILIKE $${params.length} OR slug ILIKE $${params.length})`;
    }
    const dataRows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_datasets WHERE ${where}
       ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, lim, off],
    );
    const countRows: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM aiobs_datasets WHERE ${where}`,
      params,
    );
    return {
      items: dataRows.map((r) => this.toDataset(r)),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async getDatasetById(
    id: string,
    organizationId: string,
  ): Promise<Dataset | null> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_datasets
       WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [id, organizationId],
    );
    return rows[0] ? this.toDataset(rows[0]) : null;
  }

  // ── Dataset examples ───────────────────────────────────────────────────────────
  async addExample(input: CreateExampleInput): Promise<DatasetExample> {
    const rows: Row[] = await this.dataSource.query(
      `INSERT INTO aiobs_dataset_examples
         (dataset_id, organization_id, input, expected_output, source_trace_id, source_span_id, metadata)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5, $6, $7::jsonb)
       RETURNING *`,
      [
        input.datasetId,
        input.organizationId,
        JSON.stringify(input.input ?? {}),
        input.expectedOutput != null ? JSON.stringify(input.expectedOutput) : null,
        input.sourceTraceId ?? null,
        input.sourceSpanId ?? null,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
    // Keep the dataset's denormalized example_count in sync.
    await this.dataSource.query(
      `UPDATE aiobs_datasets
         SET example_count = example_count + 1, updated_at = NOW()
       WHERE id = $1 AND organization_id = $2`,
      [input.datasetId, input.organizationId],
    );
    return this.toExample(rows[0]);
  }

  async listExamples(
    datasetId: string,
    organizationId: string,
    limit: number,
    offset: number,
  ): Promise<Paginated<DatasetExample>> {
    const lim = clampLimit(limit);
    const off = clampOffset(offset);
    const dataRows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_dataset_examples
       WHERE dataset_id = $1 AND organization_id = $2 AND deleted_at IS NULL
       ORDER BY created_at DESC LIMIT $3 OFFSET $4`,
      [datasetId, organizationId, lim, off],
    );
    const countRows: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM aiobs_dataset_examples
       WHERE dataset_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [datasetId, organizationId],
    );
    return {
      items: dataRows.map((r) => this.toExample(r)),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  // ── Evaluations ────────────────────────────────────────────────────────────────
  async createEvaluation(input: CreateEvaluationInput): Promise<Evaluation> {
    const rows: Row[] = await this.dataSource.query(
      `INSERT INTO aiobs_evaluations
         (organization_id, workspace_id, dataset_id, name, evaluator_type, evaluator_name, config, judge_prompt, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
       RETURNING *`,
      [
        input.organizationId,
        input.workspaceId ?? null,
        input.datasetId ?? null,
        input.name,
        input.evaluatorType ?? "llm_judge",
        input.evaluatorName,
        JSON.stringify(input.config ?? {}),
        input.judgePrompt ?? null,
        input.createdBy ?? null,
      ],
    );
    return this.toEvaluation(rows[0]);
  }

  async listEvaluations(
    organizationId: string,
    limit: number,
    offset: number,
    search?: string,
  ): Promise<Paginated<Evaluation>> {
    const lim = clampLimit(limit);
    const off = clampOffset(offset);
    const params: unknown[] = [organizationId];
    let where = `organization_id = $1 AND deleted_at IS NULL`;
    if (search) {
      params.push(`%${search}%`);
      where += ` AND (name ILIKE $${params.length} OR evaluator_name ILIKE $${params.length})`;
    }
    const dataRows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_evaluations WHERE ${where}
       ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, lim, off],
    );
    const countRows: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM aiobs_evaluations WHERE ${where}`,
      params,
    );
    return {
      items: dataRows.map((r) => this.toEvaluation(r)),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async getEvaluationById(
    id: string,
    organizationId: string,
  ): Promise<Evaluation | null> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_evaluations
       WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [id, organizationId],
    );
    return rows[0] ? this.toEvaluation(rows[0]) : null;
  }

  // ── Eval results ───────────────────────────────────────────────────────────────
  async createEvalResult(input: CreateEvalResultInput): Promise<EvalResult> {
    const rows: Row[] = await this.dataSource.query(
      `INSERT INTO aiobs_eval_results
         (evaluation_id, organization_id, run_label, total_examples, passed_count, failed_count, pass_rate, mean_score, status, summary, started_at, finished_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12)
       RETURNING *`,
      [
        input.evaluationId,
        input.organizationId,
        input.runLabel ?? null,
        input.totalExamples,
        input.passedCount,
        input.failedCount,
        input.passRate,
        input.meanScore,
        input.status ?? "completed",
        JSON.stringify(input.summary ?? {}),
        input.startedAt ?? null,
        input.finishedAt ?? null,
      ],
    );
    return this.toEvalResult(rows[0]);
  }

  async listEvalResults(
    evaluationId: string,
    organizationId: string,
    limit: number,
    offset: number,
  ): Promise<Paginated<EvalResult>> {
    const lim = clampLimit(limit);
    const off = clampOffset(offset);
    const dataRows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_eval_results
       WHERE evaluation_id = $1 AND organization_id = $2 AND deleted_at IS NULL
       ORDER BY created_at DESC LIMIT $3 OFFSET $4`,
      [evaluationId, organizationId, lim, off],
    );
    const countRows: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM aiobs_eval_results
       WHERE evaluation_id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [evaluationId, organizationId],
    );
    return {
      items: dataRows.map((r) => this.toEvalResult(r)),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  // ── Annotation queue ────────────────────────────────────────────────────────────
  async createAnnotation(input: CreateAnnotationInput): Promise<Annotation> {
    const rows: Row[] = await this.dataSource.query(
      `INSERT INTO aiobs_annotations
         (organization_id, workspace_id, target_type, trace_id, span_id, example_id, evaluation_id, label, score, passed, note, annotated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        input.organizationId,
        input.workspaceId ?? null,
        input.targetType ?? "trace",
        input.traceId ?? null,
        input.spanId ?? null,
        input.exampleId ?? null,
        input.evaluationId ?? null,
        input.label ?? null,
        input.score ?? null,
        input.passed ?? null,
        input.note ?? null,
        input.annotatedBy ?? null,
      ],
    );
    return this.toAnnotation(rows[0]);
  }

  async updateAnnotation(
    id: string,
    organizationId: string,
    input: UpdateAnnotationInput,
  ): Promise<Annotation | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    const push = (col: string, val: unknown) => {
      params.push(val);
      sets.push(`${col} = $${params.length}`);
    };
    if (input.label !== undefined) push("label", input.label);
    if (input.score !== undefined) push("score", input.score);
    if (input.passed !== undefined) push("passed", input.passed);
    if (input.note !== undefined) push("note", input.note);
    if (input.status !== undefined) push("status", input.status);
    if (sets.length === 0) {
      return this.findAnnotation(id, organizationId);
    }
    sets.push(`updated_at = NOW()`);
    params.push(id, organizationId);
    const rows: Row[] = await this.dataSource.query(
      `UPDATE aiobs_annotations SET ${sets.join(", ")}
       WHERE id = $${params.length - 1} AND organization_id = $${params.length}
         AND deleted_at IS NULL
       RETURNING *`,
      params,
    );
    return rows[0] ? this.toAnnotation(rows[0]) : null;
  }

  async listAnnotations(
    organizationId: string,
    limit: number,
    offset: number,
    status?: string,
  ): Promise<Paginated<Annotation>> {
    const lim = clampLimit(limit);
    const off = clampOffset(offset);
    const params: unknown[] = [organizationId];
    let where = `organization_id = $1 AND deleted_at IS NULL`;
    if (status) {
      params.push(status);
      where += ` AND status = $${params.length}`;
    }
    const dataRows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_annotations WHERE ${where}
       ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, lim, off],
    );
    const countRows: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM aiobs_annotations WHERE ${where}`,
      params,
    );
    return {
      items: dataRows.map((r) => this.toAnnotation(r)),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  private async findAnnotation(
    id: string,
    organizationId: string,
  ): Promise<Annotation | null> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_annotations
       WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [id, organizationId],
    );
    return rows[0] ? this.toAnnotation(rows[0]) : null;
  }

  // ── Row mappers ──────────────────────────────────────────────────────────────
  private toObj(v: unknown): Record<string, unknown> {
    if (v == null) return {};
    if (typeof v === "object") return v as Record<string, unknown>;
    try {
      return JSON.parse(String(v)) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  private iso(v: unknown): string {
    if (v == null) return "";
    return v instanceof Date ? v.toISOString() : String(v);
  }

  private toDataset(r: Row): Dataset {
    return {
      id: String(r.id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      name: String(r.name ?? ""),
      slug: String(r.slug ?? ""),
      description: String(r.description ?? ""),
      version: Number(r.version ?? 1),
      source: String(r.source ?? "manual"),
      exampleCount: Number(r.example_count ?? 0),
      metadata: this.toObj(r.metadata),
      createdAt: this.iso(r.created_at),
      updatedAt: this.iso(r.updated_at),
    };
  }

  private toExample(r: Row): DatasetExample {
    return {
      id: String(r.id ?? ""),
      datasetId: String(r.dataset_id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      input: this.toObj(r.input),
      expectedOutput: r.expected_output != null ? this.toObj(r.expected_output) : null,
      sourceTraceId: r.source_trace_id != null ? String(r.source_trace_id) : null,
      sourceSpanId: r.source_span_id != null ? String(r.source_span_id) : null,
      metadata: this.toObj(r.metadata),
      createdAt: this.iso(r.created_at),
    };
  }

  private toEvaluation(r: Row): Evaluation {
    return {
      id: String(r.id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      datasetId: r.dataset_id != null ? String(r.dataset_id) : null,
      name: String(r.name ?? ""),
      evaluatorType: String(r.evaluator_type ?? "llm_judge"),
      evaluatorName: String(r.evaluator_name ?? ""),
      config: this.toObj(r.config),
      judgePrompt: r.judge_prompt != null ? String(r.judge_prompt) : null,
      status: String(r.status ?? "active"),
      createdAt: this.iso(r.created_at),
      updatedAt: this.iso(r.updated_at),
    };
  }

  private toEvalResult(r: Row): EvalResult {
    return {
      id: String(r.id ?? ""),
      evaluationId: String(r.evaluation_id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      runLabel: r.run_label != null ? String(r.run_label) : null,
      totalExamples: Number(r.total_examples ?? 0),
      passedCount: Number(r.passed_count ?? 0),
      failedCount: Number(r.failed_count ?? 0),
      passRate: Number(r.pass_rate ?? 0),
      meanScore: r.mean_score != null ? Number(r.mean_score) : null,
      status: String(r.status ?? "completed"),
      summary: this.toObj(r.summary),
      startedAt: r.started_at != null ? this.iso(r.started_at) : null,
      finishedAt: r.finished_at != null ? this.iso(r.finished_at) : null,
      createdAt: this.iso(r.created_at),
    };
  }

  private toAnnotation(r: Row): Annotation {
    return {
      id: String(r.id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      targetType: String(r.target_type ?? "trace"),
      traceId: r.trace_id != null ? String(r.trace_id) : null,
      spanId: r.span_id != null ? String(r.span_id) : null,
      exampleId: r.example_id != null ? String(r.example_id) : null,
      evaluationId: r.evaluation_id != null ? String(r.evaluation_id) : null,
      label: r.label != null ? String(r.label) : null,
      score: r.score != null ? Number(r.score) : null,
      passed: r.passed != null ? Boolean(r.passed) : null,
      note: r.note != null ? String(r.note) : null,
      annotatedBy: r.annotated_by != null ? String(r.annotated_by) : null,
      status: String(r.status ?? "open"),
      createdAt: this.iso(r.created_at),
      updatedAt: this.iso(r.updated_at),
    };
  }
}
