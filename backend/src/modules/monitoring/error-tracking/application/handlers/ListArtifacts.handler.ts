import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { ListArtifactsQuery } from "../queries/ListArtifacts.query";
import {
  IErrorArtifactRepository,
  ERROR_ARTIFACT_REPOSITORY,
} from "../../domain/repositories/IErrorArtifactRepository";

/**
 * ListArtifactsHandler — spec §14.2. Lists a release's artifact metadata,
 * tenant-scoped via the release's project.
 */
@QueryHandler(ListArtifactsQuery)
export class ListArtifactsHandler implements IQueryHandler<ListArtifactsQuery> {
  private readonly logger = new Logger(ListArtifactsHandler.name);

  constructor(
    @Inject(ERROR_ARTIFACT_REPOSITORY)
    private readonly artifacts: IErrorArtifactRepository,
  ) {}

  async execute(query: ListArtifactsQuery) {
    const tenantId = query.tenantContext.organizationId;
    const data = await this.artifacts.listArtifacts(tenantId, query.version);
    this.logger.debug(`ListArtifacts: ${data.length} for ${query.version}`);
    return { data };
  }
}
