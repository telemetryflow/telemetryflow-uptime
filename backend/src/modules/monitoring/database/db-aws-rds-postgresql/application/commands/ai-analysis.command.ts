export class AiAnalysisCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export interface AiAnalysisResult {
  summary: string;
  issues: Array<{
    severity: "critical" | "warning" | "info";
    title: string;
    description: string;
    recommendation: string;
  }>;
  recommendations: Array<{
    category: string;
    title: string;
    description: string;
    impact: "high" | "medium" | "low";
  }>;
  analyzedAt: Date;
}
