import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ClickHouseService } from "../../../../../shared/clickhouse/clickhouse.service";
import type { ReportSectionResult } from "./UtilizationSection.service";

@Injectable()
export class ReliabilitySectionService {
  private readonly logger = new Logger(ReliabilitySectionService.name);
  private readonly useMock: boolean;
  private readonly database: string;

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly configService: ConfigService,
  ) {
    this.useMock =
      this.configService.get<string>("TELEMETRYFLOW_USE_MOCK", "false") ===
      "true";
    this.database = this.configService.get<string>(
      "CLICKHOUSE_DB",
      "telemetryflow_db",
    );
  }

  async generate(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    this.logger.log(
      `Generating reliability section for org ${organizationId} (useMock: ${this.useMock})`,
    );

    if (this.useMock) {
      return this.generateMockData(periodStart, periodEnd);
    }

    return this.generateRealData(
      organizationId,
      periodStart,
      periodEnd,
      filters,
    );
  }

  private async generateRealData(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);

    try {
      // Query service error rates from materialized view (SummingMergeTree)
      // Columns: total_requests, error_count (not total_spans/error_spans/error_rate_avg)
      const errorRatesQuery = `
        SELECT
          service_name,
          hour,
          sum(total_requests) as total_spans,
          sum(error_count) as error_spans,
          if(sum(total_requests) > 0, sum(error_count) / sum(total_requests), 0) as avg_error_rate
        FROM ${this.database}.service_error_rates_1h
        WHERE organization_id = {organizationId:String}
          AND hour >= {periodStart:DateTime}
          AND hour < {periodEnd:DateTime}
        GROUP BY service_name, hour
        ORDER BY hour ASC
      `;

      const errorRatesResult = await this.clickHouseService.getClient().query({
        query: errorRatesQuery,
        query_params: {
          organizationId,
          periodStart: periodStart.toISOString().slice(0, 19).replace("T", " "),
          periodEnd: periodEnd.toISOString().slice(0, 19).replace("T", " "),
        },
        format: "JSONEachRow",
      });

      const errorRates: any[] = await errorRatesResult.json();

      // Query service latency percentiles from materialized view (AggregatingMergeTree)
      // Columns: p50_duration_ns, p75_duration_ns, p90_duration_ns, p95_duration_ns, p99_duration_ns, avg_duration_ns (nanoseconds!)
      const latencyQuery = `
        SELECT
          service_name,
          hour,
          quantileMerge(0.50)(p50_duration_ns) / 1000000 as p50,
          quantileMerge(0.75)(p75_duration_ns) / 1000000 as p75,
          quantileMerge(0.90)(p90_duration_ns) / 1000000 as p90,
          quantileMerge(0.95)(p95_duration_ns) / 1000000 as p95,
          quantileMerge(0.99)(p99_duration_ns) / 1000000 as p99,
          avgMerge(avg_duration_ns) / 1000000 as avg_duration
        FROM ${this.database}.service_latency_percentiles_1h
        WHERE organization_id = {organizationId:String}
          AND hour >= {periodStart:DateTime}
          AND hour < {periodEnd:DateTime}
        GROUP BY service_name, hour
        ORDER BY hour ASC
      `;

      const latencyResult = await this.clickHouseService.getClient().query({
        query: latencyQuery,
        query_params: {
          organizationId,
          periodStart: periodStart.toISOString().slice(0, 19).replace("T", " "),
          periodEnd: periodEnd.toISOString().slice(0, 19).replace("T", " "),
        },
        format: "JSONEachRow",
      });

      const latencies: any[] = await latencyResult.json();

      // Calculate aggregate metrics
      const totalSpans = errorRates.reduce(
        (sum, row) => sum + Number(row.total_spans || 0),
        0,
      );
      const totalErrorSpans = errorRates.reduce(
        (sum, row) => sum + Number(row.error_spans || 0),
        0,
      );
      const round2 = (n: number) => Math.round(n * 100) / 100;

      const avgErrorRate =
        totalSpans > 0 ? round2((totalErrorSpans / totalSpans) * 100) : 0;

      const avgP95Latency =
        latencies.length > 0
          ? latencies.reduce((sum, row) => sum + Number(row.p95 || 0), 0) /
            latencies.length
          : 0;

      const avgP99Latency =
        latencies.length > 0
          ? latencies.reduce((sum, row) => sum + Number(row.p99 || 0), 0) /
            latencies.length
          : 0;

      // Calculate uptime (inverse of error rate)
      const uptimePercentage = round2(Math.max(0, 100 - avgErrorRate));

      // Group by service for service reliability table
      const serviceMap = new Map<string, any>();

      errorRates.forEach((row) => {
        const serviceName = row.service_name;
        if (!serviceMap.has(serviceName)) {
          serviceMap.set(serviceName, {
            service: serviceName,
            totalSpans: 0,
            errorSpans: 0,
            latencies: [],
          });
        }
        const svc = serviceMap.get(serviceName)!;
        svc.totalSpans += Number(row.total_spans || 0);
        svc.errorSpans += Number(row.error_spans || 0);
      });

      latencies.forEach((row) => {
        const serviceName = row.service_name;
        if (serviceMap.has(serviceName)) {
          serviceMap
            .get(serviceName)!
            .latencies.push(Number(row.avg_duration || 0));
        }
      });

      const serviceRows = Array.from(serviceMap.values())
        .slice(0, 10)
        .map((svc) => ({
          service: svc.service,
          uptime:
            svc.totalSpans > 0
              ? ((1 - svc.errorSpans / svc.totalSpans) * 100).toFixed(2)
              : "100.00",
          errorRate:
            svc.totalSpans > 0
              ? ((svc.errorSpans / svc.totalSpans) * 100).toFixed(2)
              : "0.00",
          avgLatency:
            svc.latencies.length > 0
              ? Math.round(
                  svc.latencies.reduce((a: number, b: number) => a + b, 0) /
                    svc.latencies.length,
                )
              : 0,
        }));

      // Build time series charts
      const errorRateTimeSeries = this.buildTimeSeries(
        errorRates,
        "avg_error_rate",
        points,
        periodStart,
        periodEnd,
      );
      const latencyTimeSeries = this.buildLatencyTimeSeries(
        latencies,
        points,
        periodStart,
        periodEnd,
      );

      return {
        type: "reliability",
        title: "Service Reliability",
        metrics: [
          {
            label: "Uptime",
            value: uptimePercentage,
            unit: "%",
            trend: 0.02,
            status: "good",
          },
          {
            label: "Error Rate",
            value: avgErrorRate,
            unit: "%",
            trend: -0.03,
            status: avgErrorRate < 1 ? "good" : "warning",
          },
          {
            label: "P95 Latency",
            value: Math.round(avgP95Latency),
            unit: "ms",
            trend: 0,
            status: avgP95Latency < 300 ? "good" : "warning",
          },
          {
            label: "P99 Latency",
            value: Math.round(avgP99Latency),
            unit: "ms",
            trend: 12,
            status: avgP99Latency < 500 ? "good" : "warning",
          },
          {
            label: "SLA Compliance",
            value: uptimePercentage,
            unit: "%",
            trend: 0.01,
            status: "good",
          },
          {
            label: "Error Spans",
            value: totalErrorSpans,
            unit: "",
            trend: 0,
            status: totalErrorSpans < 100 ? "good" : "warning",
          },
          {
            label: "Total Spans",
            value: totalSpans,
            unit: "",
            trend: 0,
            status: "good",
          },
          {
            label: "Total Services",
            value: serviceMap.size,
            unit: "",
            trend: 0,
            status: "good",
          },
        ],
        charts: [
          {
            title: "Error Rate Over Time",
            type: "timeseries",
            unit: "%",
            description:
              "Service error rate (%) aggregated across all services over the report period",
            signal: "reliability",
            query:
              "FETCH traces WHERE status = 'error' AGGREGATE count() / total_count GROUP BY service_name INTERVAL {{interval}}",
            series: [
              {
                name: "Error Rate %",
                data: errorRateTimeSeries,
              },
            ],
          },
          {
            title: "Latency Percentiles",
            type: "timeseries",
            unit: "ms",
            description:
              "P50, P95, P99 latency percentiles (ms) across all services",
            signal: "reliability",
            query:
              "FETCH traces AGGREGATE p50(duration), p95(duration), p99(duration) GROUP BY service_name INTERVAL {{interval}}",
            series: latencyTimeSeries,
          },
        ],
        tables: [
          {
            title: "Service Reliability",
            columns: [
              { key: "service", title: "Service" },
              { key: "uptime", title: "Uptime %" },
              { key: "errorRate", title: "Error Rate %" },
              { key: "avgLatency", title: "Avg Latency (ms)" },
            ],
            rows: serviceRows,
          },
        ],
      };
    } catch (error) {
      this.logger.error(
        `Failed to query reliability data: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  private buildTimeSeries(
    data: any[],
    valueField: string,
    points: number,
    periodStart: Date,
    periodEnd: Date,
  ): [number, number][] {
    if (data.length === 0) {
      // Return empty data points
      const duration = periodEnd.getTime() - periodStart.getTime();
      const interval = duration / points;
      return Array.from({ length: points }, (_, i) => [
        periodStart.getTime() + i * interval,
        0,
      ]);
    }

    // Group by hour timestamp
    const hourMap = new Map<number, number[]>();
    data.forEach((row) => {
      const timestamp = new Date(row.hour).getTime();
      const value = Number(row[valueField] || 0);
      if (!hourMap.has(timestamp)) {
        hourMap.set(timestamp, []);
      }
      hourMap.get(timestamp)!.push(value);
    });

    // Convert to array and sort by timestamp
    const sortedData = Array.from(hourMap.entries())
      .map(([timestamp, values]) => {
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        return [timestamp, avg] as [number, number];
      })
      .sort((a, b) => a[0] - b[0]);

    return sortedData;
  }

  private buildLatencyTimeSeries(
    data: any[],
    points: number,
    periodStart: Date,
    periodEnd: Date,
  ): Array<{ name: string; data: [number, number][] }> {
    const seriesKeys = [
      { name: "P50", field: "p50" },
      { name: "P75", field: "p75" },
      { name: "P90", field: "p90" },
      { name: "P95", field: "p95" },
      { name: "P99", field: "p99" },
      { name: "AVG", field: "avg_duration" },
    ];

    if (data.length === 0) {
      const duration = periodEnd.getTime() - periodStart.getTime();
      const interval = duration / points;
      const emptyData = Array.from(
        { length: points },
        (_, i) => [periodStart.getTime() + i * interval, 0] as [number, number],
      );
      return seriesKeys.map(({ name }) => ({ name, data: emptyData }));
    }

    // Build a map per series key: timestamp → values[]
    const maps = Object.fromEntries(
      seriesKeys.map(({ field }) => [field, new Map<number, number[]>()]),
    );

    data.forEach((row) => {
      const timestamp = new Date(row.hour).getTime();
      seriesKeys.forEach(({ field }) => {
        if (!maps[field].has(timestamp)) maps[field].set(timestamp, []);
        maps[field].get(timestamp)!.push(Number(row[field] || 0));
      });
    });

    const buildSeries = (map: Map<number, number[]>): [number, number][] =>
      Array.from(map.entries())
        .map(
          ([ts, vals]) =>
            [ts, vals.reduce((a, b) => a + b, 0) / vals.length] as [
              number,
              number,
            ],
        )
        .sort((a, b) => a[0] - b[0]);

    return seriesKeys.map(({ name, field }) => ({
      name,
      data: buildSeries(maps[field]),
    }));
  }

  private generateMockData(
    periodStart: Date,
    periodEnd: Date,
  ): ReportSectionResult {
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);
    const interval = duration / points;

    return {
      type: "reliability",
      title: "Service Reliability",
      metrics: [
        {
          label: "Uptime",
          value: 99.97,
          unit: "%",
          trend: 0.02,
          status: "good",
        },
        {
          label: "Error Rate",
          value: 0.12,
          unit: "%",
          trend: -0.03,
          status: "good",
        },
        {
          label: "P95 Latency",
          value: 185,
          unit: "ms",
          trend: 8,
          status: "good",
        },
        {
          label: "P99 Latency",
          value: 245,
          unit: "ms",
          trend: 12,
          status: "warning",
        },
        {
          label: "SLA Compliance",
          value: 99.95,
          unit: "%",
          trend: 0.01,
          status: "good",
        },
        {
          label: "Error Spans",
          value: 150,
          unit: "",
          trend: 0,
          status: "good",
        },
        {
          label: "Total Spans",
          value: 125000,
          unit: "",
          trend: 0,
          status: "good",
        },
        {
          label: "Total Services",
          value: 12,
          unit: "",
          trend: 0,
          status: "good",
        },
      ],
      charts: [
        {
          title: "Error Rate Over Time",
          type: "timeseries",
          unit: "%",
          description:
            "Service error rate (%) aggregated across all services over the report period",
          signal: "reliability",
          query:
            "FETCH traces WHERE status = 'error' AGGREGATE count() / total_count GROUP BY service_name INTERVAL {{interval}}",
          series: [
            {
              name: "Error Rate",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    0.08 + Math.random() * 0.1 + (i % 24 === 12 ? 0.15 : 0),
                  ] as [number, number],
              ),
            },
          ],
        },
        {
          title: "Latency Percentiles",
          type: "timeseries",
          unit: "ms",
          description:
            "P50, P95, P99 latency percentiles (ms) across all services",
          signal: "reliability",
          query:
            "FETCH traces AGGREGATE p50(duration), p95(duration), p99(duration) GROUP BY service_name INTERVAL {{interval}}",
          series: [
            {
              name: "P50",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    45 + Math.random() * 15,
                  ] as [number, number],
              ),
            },
            {
              name: "P95",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    120 + Math.random() * 40,
                  ] as [number, number],
              ),
            },
            {
              name: "P99",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    200 + Math.random() * 80 + Math.sin(i / 12) * 30,
                  ] as [number, number],
              ),
            },
          ],
        },
      ],
      tables: [
        {
          title: "Service Reliability",
          columns: [
            { key: "service", title: "Service" },
            { key: "uptime", title: "Uptime %" },
            { key: "errorRate", title: "Error Rate %" },
            { key: "avgLatency", title: "Avg Latency (ms)" },
          ],
          rows: [
            {
              service: "api-gateway",
              uptime: 99.99,
              errorRate: 0.08,
              avgLatency: 52,
            },
            {
              service: "payment-service",
              uptime: 99.95,
              errorRate: 0.15,
              avgLatency: 128,
            },
            {
              service: "user-service",
              uptime: 99.98,
              errorRate: 0.11,
              avgLatency: 67,
            },
            {
              service: "notification-svc",
              uptime: 99.92,
              errorRate: 0.22,
              avgLatency: 95,
            },
            {
              service: "analytics-worker",
              uptime: 99.97,
              errorRate: 0.09,
              avgLatency: 210,
            },
          ],
        },
      ],
    };
  }
}
