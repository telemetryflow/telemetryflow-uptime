import { QueryHandler, IQueryHandler, QueryBus } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import {
  GetServiceApplicationsQuery,
  GetServiceApplicationTrendsQuery,
} from "@/modules/query/application/queries";
import { GetServiceResourcesQuery } from "../queries/GetServiceResources.query";

/** Shape of a single application/resource row from GetServiceApplicationsQuery. */
interface ApplicationRow {
  id: string;
  name: string;
  namespace: string;
  type: string;
  status: string;
  instances: { ready: number; total: number };
  restarts: number;
  cpu: { usageMilli: number | null };
  memory: { usageMi: number | null };
  [key: string]: unknown;
}

type TrendSeries = [number, number][];
interface ApplicationTrendsResult {
  cpu: TrendSeries;
  memory: TrendSeries;
  disk: TrendSeries;
  network: TrendSeries;
}

const EMPTY_TRENDS: ApplicationTrendsResult = {
  cpu: [],
  memory: [],
  disk: [],
  network: [],
};

/**
 * Get Service Resources Handler — Phase 2 (Resources of a Service).
 *
 * DELEGATES (no new SQL) to:
 *  - GetServiceApplicationsQuery — REAL per-pod cpu/mem/disk/net/restarts,
 *    resolving the target application by `${namespace}/${name}` identity, then
 *    id, then name.
 *  - GetServiceApplicationTrendsQuery — REAL USE time-series (cpu/mem/disk/net)
 *    for that application over the requested window (only when name+namespace
 *    and a valid from/to are known).
 *
 * Returns a resource stat rollup + the resource rows + USE trends. Every field
 * is real; unavailable values stay null / empty (never fabricated).
 */
@QueryHandler(GetServiceResourcesQuery)
export class GetServiceResourcesHandler
  implements IQueryHandler<GetServiceResourcesQuery>
{
  private readonly logger = new Logger(GetServiceResourcesHandler.name);

  constructor(private readonly queryBus: QueryBus) {}

  async execute(query: GetServiceResourcesQuery) {
    // 1. All discovered applications (real per-pod resource aggregation).
    const appsResult = await this.queryBus.execute(
      new GetServiceApplicationsQuery(query.tenantContext),
    );
    const applications: ApplicationRow[] = appsResult?.applications ?? [];

    // 2. Resolve the target application. Prefer explicit name+namespace, then
    //    `${namespace}/${name}` identity (== route id), then id, then name.
    const wantName = query.name?.trim();
    const wantNs = query.namespace?.trim();
    const target =
      applications.find(
        (a) =>
          !!wantName &&
          !!wantNs &&
          a.name === wantName &&
          a.namespace === wantNs,
      ) ??
      applications.find((a) => a.id === query.serviceId) ??
      applications.find(
        (a) => `${a.namespace}/${a.name}` === query.serviceId,
      ) ??
      applications.find((a) => a.name === query.serviceId) ??
      null;

    if (!target) {
      this.logger.debug(
        `Service Intelligence resources: no application matched id="${query.serviceId}"`,
      );
      return {
        service: {
          id: query.serviceId,
          name: wantName ?? null,
          namespace: wantNs ?? null,
        },
        stat: { podsReady: 0, podsTotal: 0, cpuUsedMilli: null, memUsedMi: null, restarts: 0 },
        resources: [],
        trends: EMPTY_TRENDS,
      };
    }

    // 3. USE trends — only when a window and identity are known.
    let trends: ApplicationTrendsResult = EMPTY_TRENDS;
    if (query.from && query.to) {
      try {
        trends = await this.queryBus.execute(
          new GetServiceApplicationTrendsQuery(
            query.tenantContext,
            target.name,
            target.namespace,
            query.from,
            query.to,
          ),
        );
      } catch (err) {
        this.logger.error(`Resource trends failed: ${err}`);
        trends = EMPTY_TRENDS;
      }
    }

    // 4. Resource stat rollup (real, null/0 when absent).
    const stat = {
      podsReady: target.instances?.ready ?? 0,
      podsTotal: target.instances?.total ?? 0,
      cpuUsedMilli: target.cpu?.usageMilli ?? null,
      memUsedMi: target.memory?.usageMi ?? null,
      restarts: target.restarts ?? 0,
    };

    return {
      service: { id: target.id, name: target.name, namespace: target.namespace },
      stat,
      resources: [target],
      trends: trends ?? EMPTY_TRENDS,
    };
  }
}
