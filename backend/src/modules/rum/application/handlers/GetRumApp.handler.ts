import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetRumAppQuery } from '../queries';
import { RumAppResponseDto } from '../dto';
import { RUM_APP_REPOSITORY, IRumAppRepository } from '../../domain';

@QueryHandler(GetRumAppQuery)
export class GetRumAppHandler implements IQueryHandler<GetRumAppQuery> {
  constructor(
    @Inject(RUM_APP_REPOSITORY)
    private readonly rumAppRepository: IRumAppRepository,
  ) {}

  async execute(query: GetRumAppQuery): Promise<RumAppResponseDto> {
    const app = await this.rumAppRepository.findById(
      query.id,
      query.organizationId,
    );
    if (!app) {
      throw new NotFoundException(`RUM app '${query.id}' not found`);
    }
    return RumAppResponseDto.fromDomain(app);
  }
}
