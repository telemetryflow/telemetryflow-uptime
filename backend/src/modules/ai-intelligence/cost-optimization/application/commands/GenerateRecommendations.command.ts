import { ICommand } from "@nestjs/cqrs";

export class GenerateRecommendationsCommand implements ICommand {
  constructor(public readonly organizationId: string) {}
}
