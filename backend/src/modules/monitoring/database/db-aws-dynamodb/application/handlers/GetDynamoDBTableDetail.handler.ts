import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDynamoDBTableDetailQuery } from '../queries/GetDynamoDBTableDetail.query';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METADATA_REPOSITORY, IDynamoDBMetadataRepository } from '../../domain/repositories/IDynamoDBMetadataRepository';

@QueryHandler(GetDynamoDBTableDetailQuery)
export class GetDynamoDBTableDetailHandler implements IQueryHandler<GetDynamoDBTableDetailQuery> {
  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METADATA_REPOSITORY) private readonly metadataRepo: IDynamoDBMetadataRepository,
  ) {}

  async execute(query: GetDynamoDBTableDetailQuery): Promise<any> {
    const table = await this.tableRepo.findById(query.tableId, query.organizationId);
    if (!table) throw new NotFoundException(`DynamoDB table '${query.tableId}' not found`);

    const snapshot = await this.metadataRepo.getLatestSnapshot(table.name, table.region, query.organizationId);

    return {
      ...table,
      configSnapshot: snapshot,
    };
  }
}
