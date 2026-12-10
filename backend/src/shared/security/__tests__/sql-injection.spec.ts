import { CostDataCHRepository } from "@/modules/ai-intelligence/cost-optimization/infrastructure/repositories/CostDataCH.repository";
import { MariaDBUserStatsService } from "@/modules/monitoring/database/db-mysql/application/services/MariaDBUserStats.service";
import { PerconaUserStatsService } from "@/modules/monitoring/database/db-mysql/application/services/PerconaUserStats.service";
import { TypeormClickHouseInstanceRepository } from "@/modules/monitoring/database/db-clickhouse/infrastructure/persistence/repositories/typeorm-clickhouse-instance.repository";
import { TypeormMongoInstanceRepository } from "@/modules/monitoring/database/db-mongodb-community/infrastructure/persistence/repositories/MongoInstanceRepository";
import { MssqlMetricsCHRepository } from "@/modules/monitoring/database/db-mssql/infrastructure/persistence/repositories/MssqlMetricsCH.repository";
import { MssqlQueryCHRepository } from "@/modules/monitoring/database/db-mssql/infrastructure/persistence/repositories/MssqlQueryCH.repository";
import { MssqlWaitCHRepository } from "@/modules/monitoring/database/db-mssql/infrastructure/persistence/repositories/MssqlWaitCH.repository";
import { TypeormMssqlInstanceRepository } from "@/modules/monitoring/database/db-mssql/infrastructure/persistence/repositories/MssqlInstanceRepository";
import { TsdbInstanceRepository } from "@/modules/monitoring/database/db-timescaledb/infrastructure/persistence/repositories/TsdbInstanceRepository";
import { TsdbMetricsRepository } from "@/modules/monitoring/database/db-timescaledb/infrastructure/persistence/repositories/TsdbMetricsRepository";
import { TelemetryTableService } from "@/modules/telemetry/shared/services/TelemetryTable.service";

const PAYLOAD = "x' OR '1'='1";

interface CapturedQuery {
  query: string;
  query_params?: Record<string, unknown>;
}

function fakeClickHouse() {
  const calls: CapturedQuery[] = [];
  const service = {
    qualifyTable: (t: string) => `db.${t}`,
    getDatabase: () => "db",
    getClient: () => ({
      query: async (args: CapturedQuery) => {
        calls.push(args);
        return { json: async () => [] };
      },
    }),
  };
  return { calls, service: service as never };
}

/** The payload must travel only as a bound value, never inside the SQL text. */
function expectBound(calls: CapturedQuery[], payload: string): void {
  expect(calls.length).toBeGreaterThan(0);
  for (const call of calls) {
    expect(call.query).not.toContain(payload);
  }
  expect(JSON.stringify(calls.map((c) => c.query_params ?? {}))).toContain(
    JSON.stringify(payload).slice(1, -1),
  );
}

const range = { from: new Date("2026-01-01"), to: new Date("2026-01-02") };

describe("ClickHouse injection", () => {
  it("binds TFQL resource attribute keys in the logs table query", async () => {
    const { calls, service } = fakeClickHouse();
    const cache = {
      get: async () => undefined,
      set: async () => undefined,
    };
    const table = new TelemetryTableService(service, cache as never);
    const key = "x'] != '' OR 1=1 -- ";

    await table.queryLogsTable({
      organizationId: "org",
      resourceFilters: { [key]: "y" },
    } as never);

    expectBound(calls, key);
  });

  it("binds every MSSQL query repository input", async () => {
    const { calls, service } = fakeClickHouse();
    const repo = new MssqlQueryCHRepository(service);
    const ids = { instanceId: PAYLOAD, organizationId: "org" };

    await repo.listQueryStats({
      ...ids,
      ...range,
      sort: PAYLOAD,
      database: PAYLOAD,
      limit: "1; DROP TABLE x" as never,
    });
    await repo.getQueryDetail({ ...ids, ...range, queryHash: PAYLOAD });
    await repo.getQueryTrend({
      ...ids,
      queryHash: PAYLOAD,
      currentFrom: range.from,
      currentTo: range.to,
      previousFrom: range.from,
      previousTo: range.to,
    });
    await repo.detectRegressions({
      ...ids,
      threshold: "0 OR 1=1" as never,
    });

    expectBound(calls, PAYLOAD);
    for (const call of calls) {
      expect(call.query).not.toContain("DROP TABLE");
      expect(call.query).not.toContain("0 OR 1=1");
    }
  });

  it("binds MSSQL wait categories", async () => {
    const { calls, service } = fakeClickHouse();
    const repo = new MssqlWaitCHRepository(service);
    const options = {
      instanceId: PAYLOAD,
      organizationId: "org",
      ...range,
      categories: [PAYLOAD],
    };

    await repo.getWaitStats(options);
    await repo.getWaitStatsByCategory(options);
    await repo.getWaitStatsTrend(options);

    expectBound(calls, PAYLOAD);
  });

  it("binds MSSQL metric names and rejects unknown tables", async () => {
    const { calls, service } = fakeClickHouse();
    const repo = new MssqlMetricsCHRepository(service);

    await repo.queryMetrics({
      instanceId: PAYLOAD,
      organizationId: "org",
      metricNames: [PAYLOAD],
      table: "db_mssql_metrics",
      ...range,
    });
    await repo.getLatestMetrics(PAYLOAD, "org", [PAYLOAD]);
    await repo.getAggregateStats(PAYLOAD, "org");

    expectBound(calls, PAYLOAD);
    await expect(
      repo.queryMetrics({
        instanceId: "i",
        organizationId: "org",
        table: "users",
        ...range,
      }),
    ).rejects.toThrow();
  });

  it("allowlists cost breakdown columns and binds providers", async () => {
    const { calls, service } = fakeClickHouse();
    const repo = new CostDataCHRepository(service);
    const filter = {
      organizationId: PAYLOAD,
      providers: [PAYLOAD],
      ...range,
    };

    await expect(
      repo.queryBreakdown(filter as never, [
        "(SELECT groupArray(name) FROM system.users)",
      ]),
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);

    await repo.queryBreakdown(filter as never, ["provider", "region"]);
    await repo.queryTrend(filter as never, "daily");
    await repo.queryByProvider(filter as never);
    await repo.queryTopServices(filter as never, "1 UNION ALL" as never);
    await repo.queryCurrentSpend(filter as never);
    await repo.queryDailySpend(PAYLOAD, PAYLOAD, 7);

    expectBound(calls, PAYLOAD);
    for (const call of calls) {
      expect(call.query).not.toContain("UNION ALL");
    }
  });

  it.each([
    ["MariaDB", MariaDBUserStatsService],
    ["Percona", PerconaUserStatsService],
  ] as const)("%s user stats ignores a crafted sort direction", async (_n, Service) => {
    const { calls, service } = fakeClickHouse();
    const stats = new Service(service);

    await stats.getUserStats(
      "instance",
      "org",
      range.from,
      range.to,
      "cpu_time",
      "ASC, (SELECT 1 FROM system.users)" as never,
      1,
      50,
    );

    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.query).not.toContain("system.users");
    }
  });

  it("binds the TimescaleDB hypertable name", async () => {
    const { calls, service } = fakeClickHouse();
    const repo = new TsdbMetricsRepository(service);

    await repo.queryChunks("instance", "org", PAYLOAD);

    expectBound(calls, PAYLOAD);
  });
});

describe("Postgres ORDER BY injection", () => {
  const evil = "id) , (SELECT pg_sleep(5)";

  function fakeOrmRepository() {
    const orderBy: Array<[string, string]> = [];
    const qb: Record<string, unknown> = {};
    for (const m of ["where", "andWhere", "skip", "take"]) {
      qb[m] = () => qb;
    }
    qb.orderBy = (column: string, direction: string) => {
      orderBy.push([column, direction]);
      return qb;
    };
    qb.getManyAndCount = async () => [[], 0];
    const repo = {
      createQueryBuilder: () => qb,
      metadata: {
        columns: ["id", "name", "createdAt"].map((propertyName) => ({
          propertyName,
          databaseName:
            propertyName === "createdAt" ? "created_at" : propertyName,
        })),
      },
    };
    return { orderBy, repo: repo as never };
  }

  const repositories = [
    ["ClickHouse", TypeormClickHouseInstanceRepository],
    ["MongoDB", TypeormMongoInstanceRepository],
    ["MSSQL", TypeormMssqlInstanceRepository],
    ["TimescaleDB", TsdbInstanceRepository],
  ] as const;

  it.each(repositories)(
    "%s instance list only sorts by a mapped column",
    async (_name, Repository) => {
      const { orderBy, repo } = fakeOrmRepository();
      const instances = new (Repository as new (r: never) => {
        findAll: (org: string, options: unknown) => Promise<unknown>;
      })(repo);

      await instances.findAll("org", { sortBy: evil, sortOrder: evil });
      await instances.findAll("org", { sortBy: "name", sortOrder: "ASC" });

      expect(orderBy[0][0]).toMatch(/\.createdAt$/);
      expect(orderBy[0][1]).toBe("DESC");
      expect(orderBy[1][0]).toMatch(/\.name$/);
      expect(orderBy[1][1]).toBe("ASC");
    },
  );
});
