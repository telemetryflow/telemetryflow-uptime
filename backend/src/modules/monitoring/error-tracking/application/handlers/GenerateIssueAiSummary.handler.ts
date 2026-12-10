import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { GenerateIssueAiSummaryCommand } from "../commands/GenerateIssueAiSummary.command";
import { IssueAiSummaryService } from "../../differentiation/IssueAiSummaryService";

/**
 * GenerateIssueAiSummaryHandler — spec §14.4 POST /errors/issues/{id}/ai-summary.
 * Forces regeneration via IssueAiSummaryService.
 */
@CommandHandler(GenerateIssueAiSummaryCommand)
export class GenerateIssueAiSummaryHandler
  implements ICommandHandler<GenerateIssueAiSummaryCommand>
{
  constructor(private readonly service: IssueAiSummaryService) {}

  async execute(command: GenerateIssueAiSummaryCommand) {
    const result = await this.service.getOrGenerate(
      command.tenantId,
      command.issueId,
      { regenerate: true },
    );
    return {
      data: {
        summary: result.summary,
        generated_at: result.generatedAt,
        cached: result.cached,
      },
    };
  }
}
