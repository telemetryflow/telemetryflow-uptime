import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListCloudAccountsQuery } from "./ListCloudAccounts.query";
import {
  CLOUD_ACCOUNT_REPOSITORY,
  type ICloudAccountRepository,
} from "../../domain/repositories/ICloudAccountRepository";
import { CloudAccountDto, toCloudAccountDto } from "../dto/CloudAccount.dto";

@QueryHandler(ListCloudAccountsQuery)
export class ListCloudAccountsHandler implements IQueryHandler<ListCloudAccountsQuery> {
  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY)
    private readonly repo: ICloudAccountRepository,
  ) {}

  async execute(
    q: ListCloudAccountsQuery,
  ): Promise<{ items: CloudAccountDto[]; total: number }> {
    const { items, total } = await this.repo.findAll(
      q.organizationId,
      q.page,
      q.pageSize,
      q.provider,
      q.status,
    );
    // Map to the safe DTO — never return the encrypted credentials blob.
    return { items: items.map(toCloudAccountDto), total };
  }
}
