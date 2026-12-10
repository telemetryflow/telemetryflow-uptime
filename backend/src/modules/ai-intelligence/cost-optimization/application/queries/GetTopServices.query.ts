import { IQuery } from "@nestjs/cqrs";

export class GetTopServicesQuery implements IQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly limit = 10,
  ) {}
}
