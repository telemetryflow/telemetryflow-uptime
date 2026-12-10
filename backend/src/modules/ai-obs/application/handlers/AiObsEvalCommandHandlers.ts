/**
 * AI Observability — Evals & Datasets write-side command handlers (Wave 5).
 *
 * Includes the LLM-as-a-Judge run orchestrator (RunEvaluationCommand):
 *   load evaluation → pull dataset examples → judge each with the org's BYOLLM
 *   provider → write the per-example score stream to ClickHouse → aggregate →
 *   persist an eval_result row in PostgreSQL.
 */
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import {
  AI_OBS_EVAL_REPOSITORY,
  AI_OBS_EVAL_SCORES_REPOSITORY,
  type IAiObsEvalRepository,
  type IAiObsEvalScoresRepository,
  type EvalScoreRow,
} from "../../domain/repositories/IAiObsEvalRepository";
import { LlmJudgeService, type JudgeItem } from "../services/LlmJudge.service";
import {
  CreateDatasetCommand,
  AddDatasetExampleCommand,
  CreateEvaluationCommand,
  RunEvaluationCommand,
  CreateAnnotationCommand,
  UpdateAnnotationCommand,
} from "../commands/AiObsEvalCommands";

const JUDGE_BATCH_LIMIT = 200;

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 200) || "dataset"
  );
}

@CommandHandler(CreateDatasetCommand)
export class CreateDatasetHandler
  implements ICommandHandler<CreateDatasetCommand>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(cmd: CreateDatasetCommand) {
    const slug = cmd.slug?.trim() || slugify(cmd.name);
    return this.repo.createDataset({
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId ?? null,
      name: cmd.name,
      slug,
      description: cmd.description,
      source: cmd.source,
      metadata: cmd.metadata,
      createdBy: cmd.userId,
    });
  }
}

@CommandHandler(AddDatasetExampleCommand)
export class AddDatasetExampleHandler
  implements ICommandHandler<AddDatasetExampleCommand>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(cmd: AddDatasetExampleCommand) {
    const dataset = await this.repo.getDatasetById(
      cmd.datasetId,
      cmd.organizationId,
    );
    if (!dataset) throw new NotFoundException("Dataset not found");
    return this.repo.addExample({
      datasetId: cmd.datasetId,
      organizationId: cmd.organizationId,
      input: cmd.input,
      expectedOutput: cmd.expectedOutput ?? null,
      sourceTraceId: cmd.sourceTraceId ?? null,
      sourceSpanId: cmd.sourceSpanId ?? null,
      metadata: cmd.metadata,
    });
  }
}

@CommandHandler(CreateEvaluationCommand)
export class CreateEvaluationHandler
  implements ICommandHandler<CreateEvaluationCommand>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(cmd: CreateEvaluationCommand) {
    if (cmd.datasetId) {
      const dataset = await this.repo.getDatasetById(
        cmd.datasetId,
        cmd.organizationId,
      );
      if (!dataset) throw new NotFoundException("Dataset not found");
    }
    return this.repo.createEvaluation({
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId ?? null,
      datasetId: cmd.datasetId ?? null,
      name: cmd.name,
      evaluatorType: cmd.evaluatorType,
      evaluatorName: cmd.evaluatorName,
      config: cmd.config,
      judgePrompt: cmd.judgePrompt ?? null,
      createdBy: cmd.userId,
    });
  }
}

@CommandHandler(RunEvaluationCommand)
export class RunEvaluationHandler
  implements ICommandHandler<RunEvaluationCommand>
{
  private readonly logger = new Logger(RunEvaluationHandler.name);

  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
    @Inject(AI_OBS_EVAL_SCORES_REPOSITORY)
    private readonly scores: IAiObsEvalScoresRepository,
    private readonly judge: LlmJudgeService,
  ) {}

  async execute(cmd: RunEvaluationCommand) {
    const startedAt = new Date();
    const evaluation = await this.repo.getEvaluationById(
      cmd.evaluationId,
      cmd.organizationId,
    );
    if (!evaluation) throw new NotFoundException("Evaluation not found");
    if (!evaluation.datasetId) {
      throw new NotFoundException(
        "Evaluation has no dataset to run against",
      );
    }

    const limit = Math.min(cmd.limit ?? JUDGE_BATCH_LIMIT, JUDGE_BATCH_LIMIT);
    const { items: examples } = await this.repo.listExamples(
      evaluation.datasetId,
      cmd.organizationId,
      limit,
      0,
    );

    const judgeItems: JudgeItem[] = examples.map((ex) => ({
      exampleId: ex.id,
      traceId: ex.sourceTraceId ?? undefined,
      spanId: ex.sourceSpanId ?? undefined,
      input: ex.input,
      expectedOutput: ex.expectedOutput ?? undefined,
      // The "actual output" defaults to the example's own output metadata if
      // present; otherwise the expected output is echoed so the judge can score
      // reference quality. Trace-sourced actual outputs arrive via metadata.actualOutput.
      actualOutput:
        (ex.metadata && (ex.metadata as Record<string, unknown>).actualOutput) ??
        ex.expectedOutput ??
        ex.input,
    }));

    const passThreshold =
      typeof cmd.passThreshold === "number" ? cmd.passThreshold : 0.7;

    const run = await this.judge.judge(judgeItems, {
      organizationId: cmd.organizationId,
      judgePrompt: evaluation.judgePrompt,
      passThreshold,
      providerId: cmd.providerId ?? undefined,
    });

    const now = new Date();
    const evalRunId = uuidv4();
    const scoreRows: EvalScoreRow[] = run.scores.map((s) => ({
      evalId: evalRunId,
      evaluationId: evaluation.id,
      organizationId: cmd.organizationId,
      traceId: s.traceId,
      spanId: s.spanId,
      exampleId: s.exampleId,
      evaluatorName: evaluation.evaluatorName,
      label: s.passed ? "pass" : "fail",
      score: s.score,
      passed: s.passed,
      explanation: s.explanation,
      timestamp: now,
    }));

    try {
      await this.scores.writeScores(scoreRows);
    } catch (err) {
      this.logger.error(
        `Failed to write ${scoreRows.length} eval score(s) to ClickHouse: ${
          err instanceof Error ? err.message : "unknown error"
        }`,
      );
    }

    const total = run.scores.length;
    const passed = run.scores.filter((s) => s.passed).length;
    const failed = total - passed;
    const meanScore =
      total > 0 ? run.scores.reduce((a, s) => a + s.score, 0) / total : null;
    const passRate = total > 0 ? passed / total : 0;

    return this.repo.createEvalResult({
      evaluationId: evaluation.id,
      organizationId: cmd.organizationId,
      runLabel: cmd.runLabel ?? null,
      totalExamples: total,
      passedCount: passed,
      failedCount: failed,
      passRate,
      meanScore,
      status: "completed",
      summary: {
        evalRunId,
        model: run.model,
        providerId: run.providerId,
        passThreshold,
      },
      startedAt,
      finishedAt: now,
    });
  }
}

@CommandHandler(CreateAnnotationCommand)
export class CreateAnnotationHandler
  implements ICommandHandler<CreateAnnotationCommand>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(cmd: CreateAnnotationCommand) {
    return this.repo.createAnnotation({
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId ?? null,
      targetType: cmd.targetType,
      traceId: cmd.traceId ?? null,
      spanId: cmd.spanId ?? null,
      exampleId: cmd.exampleId ?? null,
      evaluationId: cmd.evaluationId ?? null,
      label: cmd.label ?? null,
      score: cmd.score ?? null,
      passed: cmd.passed ?? null,
      note: cmd.note ?? null,
      annotatedBy: cmd.userId,
    });
  }
}

@CommandHandler(UpdateAnnotationCommand)
export class UpdateAnnotationHandler
  implements ICommandHandler<UpdateAnnotationCommand>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(cmd: UpdateAnnotationCommand) {
    const updated = await this.repo.updateAnnotation(
      cmd.annotationId,
      cmd.organizationId,
      {
        label: cmd.label,
        score: cmd.score,
        passed: cmd.passed,
        note: cmd.note,
        status: cmd.status,
      },
    );
    if (!updated) throw new NotFoundException("Annotation not found");
    return updated;
  }
}

export const AiObsEvalCommandHandlers = [
  CreateDatasetHandler,
  AddDatasetExampleHandler,
  CreateEvaluationHandler,
  RunEvaluationHandler,
  CreateAnnotationHandler,
  UpdateAnnotationHandler,
];
