/**
 * AI Observability — Evals & Datasets write-side CQRS commands (Wave 5).
 *
 * `organizationId` / `userId` are always the resolved JWT-context values —
 * never client-supplied.
 */

export class CreateDatasetCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly name: string,
    readonly slug: string,
    readonly description?: string,
    readonly source?: string,
    readonly metadata?: Record<string, unknown>,
    readonly workspaceId?: string | null,
  ) {}
}

export class AddDatasetExampleCommand {
  constructor(
    readonly organizationId: string,
    readonly datasetId: string,
    readonly input: Record<string, unknown>,
    readonly expectedOutput?: Record<string, unknown> | null,
    readonly sourceTraceId?: string | null,
    readonly sourceSpanId?: string | null,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class CreateEvaluationCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly name: string,
    readonly evaluatorName: string,
    readonly evaluatorType?: string,
    readonly datasetId?: string | null,
    readonly config?: Record<string, unknown>,
    readonly judgePrompt?: string | null,
    readonly workspaceId?: string | null,
  ) {}
}

export class RunEvaluationCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly evaluationId: string,
    readonly runLabel?: string | null,
    readonly providerId?: string | null,
    readonly passThreshold?: number,
    readonly limit?: number,
  ) {}
}

export class CreateAnnotationCommand {
  constructor(
    readonly organizationId: string,
    readonly userId: string,
    readonly targetType: string,
    readonly traceId?: string | null,
    readonly spanId?: string | null,
    readonly exampleId?: string | null,
    readonly evaluationId?: string | null,
    readonly label?: string | null,
    readonly score?: number | null,
    readonly passed?: boolean | null,
    readonly note?: string | null,
    readonly workspaceId?: string | null,
  ) {}
}

export class UpdateAnnotationCommand {
  constructor(
    readonly organizationId: string,
    readonly annotationId: string,
    readonly label?: string | null,
    readonly score?: number | null,
    readonly passed?: boolean | null,
    readonly note?: string | null,
    readonly status?: string,
  ) {}
}
