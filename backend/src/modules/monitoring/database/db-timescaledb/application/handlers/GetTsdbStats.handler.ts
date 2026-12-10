import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { GetTsdbStatsQuery } from "../queries/GetTsdbStats.query";
import { TsdbInstanceRepository } from "../../infrastructure/persistence/repositories/TsdbInstanceRepository";

@QueryHandler(GetTsdbStatsQuery)
export class GetTsdbStatsHandler implements IQueryHandler<GetTsdbStatsQuery> {
  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  async execute(query: GetTsdbStatsQuery): Promise<any> {
    const { instances, total } = await this.instanceRepo.findAll(query.organizationId);
    const healthy = instances.filter((i) => i.status === "healthy").length;
    const warning = instances.filter((i) => i.status === "warning").length;
    const critical = instances.filter((i) => i.status === "critical").length;
    const offline = instances.filter((i) => i.status === "offline").length;

    return {
      totalInstances: total,
      healthyInstances: healthy,
      warningInstances: warning,
      criticalInstances: critical,
      offlineInstances: offline,
    };
  }
}
