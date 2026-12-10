import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetCloudAccountQuery } from "./GetCloudAccount.query";
import {
  CLOUD_ACCOUNT_REPOSITORY,
  type ICloudAccountRepository,
} from "../../domain/repositories/ICloudAccountRepository";
import { CloudAccountDto, toCloudAccountDto } from "../dto/CloudAccount.dto";

@QueryHandler(GetCloudAccountQuery)
export class GetCloudAccountHandler implements IQueryHandler<GetCloudAccountQuery> {
  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY)
    private readonly repo: ICloudAccountRepository,
  ) {}

  async execute(q: GetCloudAccountQuery): Promise<CloudAccountDto> {
    const account = await this.repo.findById(q.id, q.organizationId);
    if (!account) throw new NotFoundException("Cloud account not found");
    // Map to the safe DTO — never return the encrypted credentials blob.
    return toCloudAccountDto(account);
  }
}
