import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetSqliteOverviewQuery } from "../queries/GetSqliteOverview.query";
import { TypeormSqlite3DatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";

@QueryHandler(GetSqliteOverviewQuery)
export class GetSqliteOverviewHandler implements IQueryHandler<GetSqliteOverviewQuery> {
  constructor(
    private readonly dbRepo: TypeormSqlite3DatabaseRepository,
  ) {}

  async execute(query: GetSqliteOverviewQuery) {
    const { organizationId } = query;
    const [total, healthy, warning, critical] = await Promise.all([
      this.dbRepo.countByOrganization(organizationId),
      this.dbRepo.countByStatus(organizationId, "healthy"),
      this.dbRepo.countByStatus(organizationId, "warning"),
      this.dbRepo.countByStatus(organizationId, "critical"),
    ]);

    return {
      totalInstances: total,
      healthyInstances: healthy,
      warningInstances: warning,
      criticalInstances: critical,
      organizationId,
    };
  }
}
