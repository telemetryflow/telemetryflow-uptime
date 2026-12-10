import { v4 as uuidv4 } from "uuid";
import { DomainError } from "@/shared/errors";

export enum RcaAnalysisStatus {
  PENDING = "pending",
  GENERATING = "generating",
  COMPLETED = "completed",
  FAILED = "failed",
}

export enum RcaAnalysisType {
  AUTO = "auto",
  MANUAL = "manual",
}

export interface RcaAnalysisProps {
  id: string;
  incidentId: string;
  /** Alert fingerprint — dedupe key so identical alerts share one RCA. */
  fingerprint?: string | null;
  organizationId: string;
  status: RcaAnalysisStatus;
  analysisType: RcaAnalysisType;
  content?: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  error?: string;
  generatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Root Cause Analysis for a single alert incident (alert instance).
 *
 * Wraps an LLM-generated root-cause report produced by the LLM module's
 * InsightGeneratorService. Generation is asynchronous: the aggregate moves
 * pending → generating → completed | failed and never throws out of its
 * state-transition methods.
 */
export class RcaAnalysis {
  private constructor(private props: RcaAnalysisProps) {}

  static create(params: {
    incidentId: string;
    organizationId: string;
    analysisType: RcaAnalysisType;
    fingerprint?: string | null;
  }): RcaAnalysis {
    if (!params.incidentId) {
      throw new DomainError("incidentId is required for RcaAnalysis", "INCIDENTID_IS_REQUIRED_FOR_RCAANALYSIS");
    }
    if (!params.organizationId) {
      throw new DomainError("organizationId is required for RcaAnalysis", "ORGANIZATIONID_IS_REQUIRED_FOR_RCAANALYSIS");
    }
    const now = new Date();
    return new RcaAnalysis({
      id: uuidv4(),
      incidentId: params.incidentId,
      fingerprint: params.fingerprint ?? null,
      organizationId: params.organizationId,
      status: RcaAnalysisStatus.PENDING,
      analysisType: params.analysisType,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: RcaAnalysisProps): RcaAnalysis {
    return new RcaAnalysis({
      ...props,
      status: props.status ?? RcaAnalysisStatus.PENDING,
      analysisType: props.analysisType ?? RcaAnalysisType.MANUAL,
    });
  }

  // Getters
  getId(): string {
    return this.props.id;
  }

  getIncidentId(): string {
    return this.props.incidentId;
  }

  getFingerprint(): string | null {
    return this.props.fingerprint ?? null;
  }

  getOrganizationId(): string {
    return this.props.organizationId;
  }

  getStatus(): RcaAnalysisStatus {
    return this.props.status;
  }

  getAnalysisType(): RcaAnalysisType {
    return this.props.analysisType;
  }

  getContent(): string | undefined {
    return this.props.content;
  }

  getModel(): string | undefined {
    return this.props.model;
  }

  getPromptTokens(): number | undefined {
    return this.props.promptTokens;
  }

  getCompletionTokens(): number | undefined {
    return this.props.completionTokens;
  }

  getError(): string | undefined {
    return this.props.error;
  }

  getGeneratedAt(): Date | undefined {
    return this.props.generatedAt;
  }

  getCreatedAt(): Date {
    return this.props.createdAt;
  }

  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isCompleted(): boolean {
    return this.props.status === RcaAnalysisStatus.COMPLETED;
  }

  isGenerating(): boolean {
    return this.props.status === RcaAnalysisStatus.GENERATING;
  }

  // Commands

  markGenerating(): void {
    if (this.props.status === RcaAnalysisStatus.COMPLETED) {
      return;
    }
    this.props.status = RcaAnalysisStatus.GENERATING;
    this.props.error = undefined;
    this.props.updatedAt = new Date();
  }

  complete(content: string, model: string, tokens?: {
    prompt?: number;
    completion?: number;
  }): void {
    if (!content || !content.trim()) {
      this.fail("LLM returned empty analysis content");
      return;
    }
    this.props.status = RcaAnalysisStatus.COMPLETED;
    this.props.content = content;
    this.props.model = model;
    this.props.promptTokens = tokens?.prompt;
    this.props.completionTokens = tokens?.completion;
    this.props.error = undefined;
    this.props.generatedAt = new Date();
    this.props.updatedAt = new Date();
  }

  fail(error: string): void {
    this.props.status = RcaAnalysisStatus.FAILED;
    this.props.error = error;
    this.props.updatedAt = new Date();
  }
}
