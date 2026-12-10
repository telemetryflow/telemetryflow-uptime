import { QueryHandler, IQueryHandler, QueryBus } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import {
  GetServiceTraceMetricsQuery,
  GetServiceApplicationTrendsQuery,
} from "@/modules/query/application/queries";
import { GetServiceRedUseQuery } from "../queries/GetServiceRedUse.query";

type TimePoint = [number, number];

/** Shape returned by GetServiceTraceMetricsQuery (trace-derived RED). */
interface TraceEndpoint {
  path: string;
  method: string;
  requestRate: number;
  errorRate: number;
  avgLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
}
interface TraceMetricsResult {
  serviceName: string;
  topEndpoints: TraceEndpoint[];
  timeSeries: {
    latency: TimePoint[];
    requestRate: TimePoint[];
    errorRate: TimePoint[];
  };
  resourceUtilization: unknown;
}

type TrendSeries = TimePoint[];
interface ApplicationTrendsResult {
  cpu: TrendSeries;
  memory: TrendSeries;
  disk: TrendSeries;
  network: TrendSeries;
}

/** RED summary — every value real, null when traces / the RED flag are absent. */
interface RedSummary {
  available: boolean;
  requestRate: number | null; // req/s
  errorRate: number | null; // %
  p50: number | null; // ms
  p99: number | null; // ms
}

const EMPTY_TIMESERIES: TraceMetricsResult["timeSeries"] = {
  latency: [],
  requestRate: [],
  errorRate: [],
};
const EMPTY_TRENDS: ApplicationTrendsResult = {
  cpu: [],
  memory: [],
  disk: [],
  network: [],
};

const round = (v: number, dp = 2): number => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};
const avg = (values: number[]): number | null =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

/**
 * Get Service RED/USE Handler — Phase 3.
 *
 * DELEGATES (no new SQL) to GetServiceTraceMetricsQuery (RED) and
 * GetServiceApplicationTrendsQuery (USE). The RED summary is aggregated ONLY
 * from what the trace query returns — request-rate/error-rate from the RED
 * time-series and p50/p99 from the per-endpoint percentiles. When the trace
 * query returns nothing (RED flag off / no L7 trace data), `red.available` is
 * false and every RED field is null. Nothing is fabricated.
 */
@QueryHandler(GetServiceRedUseQuery)
export class GetServiceRedUseHandler
  implements IQueryHandler<GetServiceRedUseQuery>
{
  private readonly logger = new Logger(GetServiceRedUseHandler.name);

  constructor(private readonly queryBus: QueryBus) {}

  async execute(query: GetServiceRedUseQuery) {
    const serviceName = query.name?.trim() || query.serviceId;

    // 1. RED — trace-derived metrics (honours the SERVICEMAP_RED_FROM_TRACES
    //    data contract; returns empty when the flag is off / no trace data).
    let trace: TraceMetricsResult = {
      serviceName,
      topEndpoints: [],
      timeSeries: { ...EMPTY_TIMESERIES },
      resourceUtilization: null,
    };
    try {
      const result = (await this.queryBus.execute(
        new GetServiceTraceMetricsQuery(query.tenantContext, serviceName),
      )) as Partial<TraceMetricsResult> | null;
      if (result) {
        trace = {
          serviceName: result.serviceName ?? serviceName,
          topEndpoints: Array.isArray(result.topEndpoints)
            ? result.topEndpoints
            : [],
          timeSeries: {
            latency: result.timeSeries?.latency ?? [],
            requestRate: result.timeSeries?.requestRate ?? [],
            errorRate: result.timeSeries?.errorRate ?? [],
          },
          resourceUtilization: result.resourceUtilization ?? null,
        };
      }
    } catch (err) {
      this.logger.warn(`RED trace metrics failed for "${serviceName}": ${err}`);
    }

    const red = this.summariseRed(trace);

    // 2. USE — real per-application resource trends (only with window+identity).
    let use: ApplicationTrendsResult = { ...EMPTY_TRENDS };
    if (query.from && query.to && query.name && query.namespace) {
      try {
        const trends = (await this.queryBus.execute(
          new GetServiceApplicationTrendsQuery(
            query.tenantContext,
            query.name,
            query.namespace,
            query.from,
            query.to,
          ),
        )) as ApplicationTrendsResult | null;
        if (trends) use = trends;
      } catch (err) {
        this.logger.warn(`USE trends failed for "${serviceName}": ${err}`);
      }
    }

    return {
      service: {
        id: query.serviceId,
        name: query.name ?? serviceName,
        namespace: query.namespace ?? null,
      },
      red,
      timeSeries: trace.timeSeries,
      topEndpoints: trace.topEndpoints,
      use,
    };
  }

  /**
   * Aggregate a RED summary strictly from the trace query output.
   *  - requestRate (req/s): mean of the per-minute RED request-rate series ÷ 60.
   *  - errorRate (%): mean of the RED error-rate series.
   *  - p50 (ms): request-weighted mean of per-endpoint p50.
   *  - p99 (ms): worst (max) per-endpoint p99 — a real measured value.
   * Percentiles are not additive, so p50/p99 come from the endpoint breakdown
   * rather than a fabricated global percentile. All null when no data.
   */
  private summariseRed(trace: TraceMetricsResult): RedSummary {
    const endpoints = trace.topEndpoints ?? [];
    const reqSeries = trace.timeSeries.requestRate ?? [];
    const errSeries = trace.timeSeries.errorRate ?? [];

    const hasData = endpoints.length > 0 || reqSeries.length > 0;
    if (!hasData) {
      return {
        available: false,
        requestRate: null,
        errorRate: null,
        p50: null,
        p99: null,
      };
    }

    const reqPerMin = avg(reqSeries.map((p) => p[1]));
    const requestRate = reqPerMin === null ? null : round(reqPerMin / 60);
    const errMean = avg(errSeries.map((p) => p[1]));
    const errorRate = errMean === null ? null : round(errMean);

    let p50: number | null = null;
    let p99: number | null = null;
    if (endpoints.length) {
      const weightTotal = endpoints.reduce(
        (a, e) => a + (e.requestRate || 0),
        0,
      );
      if (weightTotal > 0) {
        p50 = round(
          endpoints.reduce(
            (a, e) => a + (e.p50Latency || 0) * (e.requestRate || 0),
            0,
          ) / weightTotal,
        );
      } else {
        p50 = avg(endpoints.map((e) => e.p50Latency || 0));
        p50 = p50 === null ? null : round(p50);
      }
      p99 = round(Math.max(...endpoints.map((e) => e.p99Latency || 0)));
    }

    return { available: true, requestRate, errorRate, p50, p99 };
  }
}
