import { RcaAnalysis } from "../../domain";

export class RcaAnalysisResponseDto {
  id: string;
  incidentId: string;
  organizationId: string;
  status: string;
  analysisType: string;
  content?: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  error?: string;
  generatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;

  static fromDomain(rca: RcaAnalysis): RcaAnalysisResponseDto {
    const dto = new RcaAnalysisResponseDto();
    dto.id = rca.getId();
    dto.incidentId = rca.getIncidentId();
    dto.organizationId = rca.getOrganizationId();
    dto.status = rca.getStatus();
    dto.analysisType = rca.getAnalysisType();
    dto.content = rca.getContent();
    dto.model = rca.getModel();
    dto.promptTokens = rca.getPromptTokens();
    dto.completionTokens = rca.getCompletionTokens();
    dto.error = rca.getError();
    dto.generatedAt = rca.getGeneratedAt();
    dto.createdAt = rca.getCreatedAt();
    dto.updatedAt = rca.getUpdatedAt();
    return dto;
  }
}
