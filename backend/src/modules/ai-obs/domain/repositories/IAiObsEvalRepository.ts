/**
 * AI Observability — Evals & Datasets repository contract (Wave 5).
 *
 * Backs the datasets / dataset-examples, evaluations / eval-results, and the
 * annotation-queue read+write surface. Every method is org-scoped — the
 * `organizationId` is always the resolved JWT-context org, never a client value.
 *
 * Aggregate eval state (pass rate, mean score) lives in PostgreSQL
 * (`aiobs_eval_results`); the per-example score stream is written to ClickHouse
 * (`llm_eval_scores`) through IAiObsEvalScoresRepository.
 */

export const AI_OBS_EVAL_REPOSITORY = Symbol("AI_OBS_EVAL_REPOSITORY");
export const AI_OBS_EVAL_SCORES_REPOSITORY = Symbol(
  "AI_OBS_EVAL_SCORES_REPOSITORY",
);

export interface Dataset {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string;
  version: number;
  source: string;
  exampleCount: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface DatasetExample {
  id: string;
  datasetId: string;
  organizationId: string;
  input: Record<string, unknown>;
  expectedOutput: Record<string, unknown> | null;
  sourceTraceId: string | null;
  sourceSpanId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Evaluation {
  id: string;
  organizationId: string;
  datasetId: string | null;
  name: string;
  evaluatorType: string;
  evaluatorName: string;
  config: Record<string, unknown>;
  judgePrompt: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvalResult {
  id: string;
  evaluationId: string;
  organizationId: string;
  runLabel: string | null;
  totalExamples: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  meanScore: number | null;
  status: string;
  summary: Record<string, unknown>;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface Annotation {
  id: string;
  organizationId: string;
  targetType: string;
  traceId: string | null;
  spanId: string | null;
  exampleId: string | null;
  evaluationId: string | null;
  label: string | null;
  score: number | null;
  passed: boolean | null;
  note: string | null;
  annotatedBy: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDatasetInput {
  organizationId: string;
  workspaceId?: string | null;
  name: string;
  slug: string;
  description?: string;
  source?: string;
  metadata?: Record<string, unknown>;
  createdBy?: string | null;
}

export interface CreateExampleInput {
  datasetId: string;
  organizationId: string;
  input: Record<string, unknown>;
  expectedOutput?: Record<string, unknown> | null;
  sourceTraceId?: string | null;
  sourceSpanId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface CreateEvaluationInput {
  organizationId: string;
  workspaceId?: string | null;
  datasetId?: string | null;
  name: string;
  evaluatorType?: string;
  evaluatorName: string;
  config?: Record<string, unknown>;
  judgePrompt?: string | null;
  createdBy?: string | null;
}

export interface CreateEvalResultInput {
  evaluationId: string;
  organizationId: string;
  runLabel?: string | null;
  totalExamples: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  meanScore: number | null;
  status?: string;
  summary?: Record<string, unknown>;
  startedAt?: Date | null;
  finishedAt?: Date | null;
}

export interface CreateAnnotationInput {
  organizationId: string;
  workspaceId?: string | null;
  targetType?: string;
  traceId?: string | null;
  spanId?: string | null;
  exampleId?: string | null;
  evaluationId?: string | null;
  label?: string | null;
  score?: number | null;
  passed?: boolean | null;
  note?: string | null;
  annotatedBy?: string | null;
}

export interface UpdateAnnotationInput {
  label?: string | null;
  score?: number | null;
  passed?: boolean | null;
  note?: string | null;
  status?: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}

export interface IAiObsEvalRepository {
  // Datasets
  createDataset(input: CreateDatasetInput): Promise<Dataset>;
  listDatasets(
    organizationId: string,
    limit: number,
    offset: number,
    search?: string,
  ): Promise<Paginated<Dataset>>;
  getDatasetById(
    id: string,
    organizationId: string,
  ): Promise<Dataset | null>;

  // Dataset examples
  addExample(input: CreateExampleInput): Promise<DatasetExample>;
  listExamples(
    datasetId: string,
    organizationId: string,
    limit: number,
    offset: number,
  ): Promise<Paginated<DatasetExample>>;

  // Evaluations
  createEvaluation(input: CreateEvaluationInput): Promise<Evaluation>;
  listEvaluations(
    organizationId: string,
    limit: number,
    offset: number,
    search?: string,
  ): Promise<Paginated<Evaluation>>;
  getEvaluationById(
    id: string,
    organizationId: string,
  ): Promise<Evaluation | null>;

  // Eval results
  createEvalResult(input: CreateEvalResultInput): Promise<EvalResult>;
  listEvalResults(
    evaluationId: string,
    organizationId: string,
    limit: number,
    offset: number,
  ): Promise<Paginated<EvalResult>>;

  // Annotation queue
  createAnnotation(input: CreateAnnotationInput): Promise<Annotation>;
  updateAnnotation(
    id: string,
    organizationId: string,
    input: UpdateAnnotationInput,
  ): Promise<Annotation | null>;
  listAnnotations(
    organizationId: string,
    limit: number,
    offset: number,
    status?: string,
  ): Promise<Paginated<Annotation>>;
}

// ── ClickHouse per-example score stream ────────────────────────────────────────
export interface EvalScoreRow {
  evalId: string;
  evaluationId: string;
  organizationId: string;
  tenantId?: string;
  traceId?: string;
  spanId?: string;
  exampleId?: string;
  evaluatorName: string;
  label?: string;
  score: number;
  passed: boolean;
  explanation?: string;
  timestamp: Date;
}

export interface ScoreDistributionBucket {
  bucket: string;
  count: number;
}

export interface EvalScoreAggregate {
  totalScores: number;
  meanScore: number;
  passRate: number;
  distribution: ScoreDistributionBucket[];
}

export interface IAiObsEvalScoresRepository {
  writeScores(rows: EvalScoreRow[]): Promise<void>;
  getScoreDistribution(
    organizationId: string,
    evaluationId: string,
    from: Date,
    to: Date,
  ): Promise<EvalScoreAggregate>;
}
