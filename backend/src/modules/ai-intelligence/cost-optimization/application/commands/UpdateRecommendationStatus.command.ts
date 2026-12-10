import { ICommand } from "@nestjs/cqrs";

export class UpdateRecommendationStatusCommand implements ICommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly status: "accepted" | "dismissed" | "implemented",
  ) {}
}
