import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  IErrorReleaseReadRepository,
  ERROR_RELEASE_READ_REPOSITORY,
  ReleaseRow,
  ReleaseIssueCounts,
  ListReleasesQueryParams,
} from "../../domain/repositories/IErrorReleaseReadRepository";
import {
  ErrorReleaseEntity,
  ErrorProjectEntity,
  ErrorIssueEntity,
} from "./entities";

/**
 * PostgreSQL read repository for Releases (spec §14.2). Joins error_releases to
 * error_projects for the service/environment label and tenant scoping. All
 * reads are tenant-scoped via error_projects.tenant_id.
 */
@Injectable()
export class ErrorReleaseReadRepository implements IErrorReleaseReadRepository {
  private readonly logger = new Logger(ErrorReleaseReadRepository.name);

  constructor(
    @InjectRepository(ErrorReleaseEntity)
    private readonly releases: Repository<ErrorReleaseEntity>,
    @InjectRepository(ErrorIssueEntity)
    private readonly issues: Repository<ErrorIssueEntity>,
  ) {}

  private baseQuery(tenantId: string) {
    return this.releases
      .createQueryBuilder("r")
      .innerJoin(ErrorProjectEntity, "p", "p.id = r.project_id")
      .where("p.tenant_id = :tenantId", { tenantId })
      .select([
        "r.id AS id",
        "r.project_id AS project_id",
        "p.service AS service",
        "p.environment AS environment",
        "r.version AS version",
        "r.commit_sha AS commit_sha",
        "r.deployed_at AS deployed_at",
        "r.first_event_at AS first_event_at",
      ]);
  }

  async listReleases(params: ListReleasesQueryParams): Promise<ReleaseRow[]> {
    const qb = this.baseQuery(params.tenantId);
    if (params.projectIds && params.projectIds.length > 0) {
      qb.andWhere("r.project_id IN (:...projectIds)", {
        projectIds: params.projectIds,
      });
    }
    try {
      return (await qb
        .orderBy("r.deployed_at", "DESC", "NULLS LAST")
        .addOrderBy("r.first_event_at", "DESC", "NULLS LAST")
        .limit(params.limit)
        .offset(params.offset)
        .getRawMany<ReleaseRow>()) as ReleaseRow[];
    } catch (error) {
      this.logger.error(`listReleases failed: ${(error as Error).message}`);
      throw error;
    }
  }

  async getRelease(
    tenantId: string,
    version: string,
  ): Promise<ReleaseRow | null> {
    const row = await this.baseQuery(tenantId)
      .andWhere("r.version = :version", { version })
      .limit(1)
      .getRawOne<ReleaseRow>();
    return row ?? null;
  }

  async getReleaseIssueCounts(
    tenantId: string,
  ): Promise<ReleaseIssueCounts[]> {
    const rows = await this.issues
      .createQueryBuilder("issue")
      .select("issue.first_release", "version")
      .addSelect("COUNT(*)", "new_issues")
      .addSelect(
        "COUNT(*) FILTER (WHERE issue.state = 'regressed')",
        "regressed",
      )
      .where("issue.tenant_id = :tenantId", { tenantId })
      .andWhere("issue.first_release IS NOT NULL")
      .groupBy("issue.first_release")
      .getRawMany<{ version: string; new_issues: string; regressed: string }>();

    return rows.map((r) => ({
      version: r.version,
      new_issues: Number(r.new_issues) || 0,
      regressed: Number(r.regressed) || 0,
    }));
  }
}

export { ERROR_RELEASE_READ_REPOSITORY };
