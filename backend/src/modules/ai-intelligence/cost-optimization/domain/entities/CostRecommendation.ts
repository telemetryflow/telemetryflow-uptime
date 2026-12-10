export type RecommendationStatus =
  | "open"
  | "accepted"
  | "dismissed"
  | "implemented";

export interface CostRecommendationProps {
  id: string;
  organizationId: string;
  workspaceId?: string;
  category: string;
  title: string;
  description?: string;
  estimatedMonthlySavings?: number;
  confidenceScore?: number;
  provider?: string;
  affectedResources: Record<string, any>[];
  status: RecommendationStatus;
  llmAnalysisId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
}

export class CostRecommendation {
  private props: CostRecommendationProps;

  constructor(props: CostRecommendationProps) {
    this.props = props;
  }

  get id(): string {
    return this.props.id;
  }
  get organizationId(): string {
    return this.props.organizationId;
  }
  get workspaceId(): string | undefined {
    return this.props.workspaceId;
  }
  get category(): string {
    return this.props.category;
  }
  get title(): string {
    return this.props.title;
  }
  get description(): string | undefined {
    return this.props.description;
  }
  get estimatedMonthlySavings(): number | undefined {
    return this.props.estimatedMonthlySavings;
  }
  get confidenceScore(): number | undefined {
    return this.props.confidenceScore;
  }
  get provider(): string | undefined {
    return this.props.provider;
  }
  get affectedResources(): Record<string, any>[] {
    return this.props.affectedResources;
  }
  get status(): RecommendationStatus {
    return this.props.status;
  }
  get llmAnalysisId(): string | undefined {
    return this.props.llmAnalysisId;
  }
  get createdAt(): Date | undefined {
    return this.props.createdAt;
  }
  get updatedAt(): Date | undefined {
    return this.props.updatedAt;
  }
  get deletedAt(): Date | undefined {
    return this.props.deletedAt;
  }

  accept(): void {
    this.props.status = "accepted";
  }

  dismiss(): void {
    this.props.status = "dismissed";
  }

  implement(): void {
    this.props.status = "implemented";
  }

  updateStatus(status: RecommendationStatus): void {
    this.props.status = status;
  }

  toProps(): CostRecommendationProps {
    return { ...this.props };
  }
}
