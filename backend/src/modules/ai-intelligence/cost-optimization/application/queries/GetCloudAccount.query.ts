import { IQuery } from "@nestjs/cqrs";

export class GetCloudAccountQuery implements IQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
