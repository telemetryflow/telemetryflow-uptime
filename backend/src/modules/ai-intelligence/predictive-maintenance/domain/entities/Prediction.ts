export interface PredictionProps {
  organizationId: string;
  workspaceId?: string;
  predictionModelId: string;
  resourceType: string;
  resourceIdentifier: string;
  algorithm: string;
  horizon: string;
  predictedValue: number;
  failureProbability: number;
  timeToFailureSeconds?: number | null;
  confidenceUpper: number;
  confidenceLower: number;
  rSquared: number;
  healthScore: number;
  healthStatus: string;
  labels?: Record<string, string>;
  timestamp: Date;
}

export class Prediction {
  constructor(readonly props: PredictionProps) {}

  get organizationId(): string { return this.props.organizationId; }
  get predictionModelId(): string { return this.props.predictionModelId; }
  get resourceType(): string { return this.props.resourceType; }
  get resourceIdentifier(): string { return this.props.resourceIdentifier; }
  get failureProbability(): number { return this.props.failureProbability; }
  get healthScore(): number { return this.props.healthScore; }
  get healthStatus(): string { return this.props.healthStatus; }
  get horizon(): string { return this.props.horizon; }
  get timestamp(): Date { return this.props.timestamp; }
}
