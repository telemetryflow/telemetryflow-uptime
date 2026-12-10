/**
 * Property-based tests for GetKubernetesOverviewHandler — MV interval selection
 *
 * **Property: For any interval string, the handler must select the correct MV granularity**
 *
 * Validates: Requirements 23.5
 *
 * Since getMvConfig is not exported, we verify its behavior indirectly by
 * calling handler.execute() and inspecting the SQL queries sent to the
 * ClickHouse client mock.
 */

import * as fc from "fast-check";
import { Test, TestingModule } from "@nestjs/testing";
import { GetKubernetesOverviewHandler } from "../application/handlers/GetKubernetesOverview.handler";
import { GetKubernetesOverviewQuery } from "../application/queries/GetKubernetesOverview.query";
import {
  CLUSTER_REPOSITORY,
  NODE_REPOSITORY,
  POD_REPOSITORY,
  NAMESPACE_REPOSITORY,
  DEPLOYMENT_REPOSITORY,
  KUBERNETES_SERVICE_REPOSITORY,
  PV_REPOSITORY,
} from "../domain/repositories";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

// ── Expected mapping (mirrors getMvConfig in the handler) ─────────────────

interface MvExpectation {
  mv: string;
  intervalSql: string;
}

const INTERVAL_EXPECTATIONS: Record<string, MvExpectation> = {
  "5m":  { mv: "kubernetes_metrics_1m", intervalSql: "5 MINUTE" },
  "15m": { mv: "kubernetes_metrics_1m", intervalSql: "15 MINUTE" },
  "30m": { mv: "kubernetes_metrics_1m", intervalSql: "30 MINUTE" },
  "1h":  { mv: "kubernetes_metrics_1m", intervalSql: "1 HOUR" },
  "3h":  { mv: "kubernetes_metrics_1m", intervalSql: "3 HOUR" },
  "6h":  { mv: "kubernetes_metrics_1h", intervalSql: "6 HOUR" },
  "12h": { mv: "kubernetes_metrics_1h", intervalSql: "12 HOUR" },
  "24h": { mv: "kubernetes_metrics_6h", intervalSql: "24 HOUR" },
  "2d":  { mv: "kubernetes_metrics_1d", intervalSql: "2 DAY" },
  "7d":  { mv: "kubernetes_metrics_1d", intervalSql: "7 DAY" },
  "14d": { mv: "kubernetes_metrics_1d", intervalSql: "14 DAY" },
  "30d": { mv: "kubernetes_metrics_1d", intervalSql: "30 DAY" },
  "90d": { mv: "kubernetes_metrics_1d", intervalSql: "90 DAY" },
};

const ALL_INTERVALS = Object.keys(INTERVAL_EXPECTATIONS);

// ── Mock helpers ───────────────────────────────────────────────────────────

function makeClickhouseMock() {
  const queryMock = jest.fn().mockResolvedValue({
    json: jest.fn().mockResolvedValue([]),
  });
  return {
    getClient: jest.fn().mockReturnValue({ query: queryMock }),
    qualifyTable: jest.fn((t: string) => t),
    _queryMock: queryMock,
  };
}

const mockCluster = {
  getId: jest.fn().mockReturnValue({ toString: () => "cluster-1" }),
};

const mockClusterRepo = {
  findAll: jest.fn().mockResolvedValue({ clusters: [mockCluster] }),
};

const mockNodeRepo = {
  findByClusterId: jest.fn().mockResolvedValue([]),
};

const mockPodRepo = {
  findByClusterId: jest.fn().mockResolvedValue({ pods: [], total: 0 }),
};

const mockNamespaceRepo = {
  findByClusterId: jest.fn().mockResolvedValue([]),
};

const mockDeploymentRepo = {
  findByClusterId: jest.fn().mockResolvedValue({ deployments: [], total: 0 }),
};

const mockServiceRepo = {
  countByClusterId: jest.fn().mockResolvedValue(0),
};

const mockPvRepo = {
  findByClusterId: jest.fn().mockResolvedValue({ pvs: [], total: 0 }),
};

// ── Test suite ─────────────────────────────────────────────────────────────

describe("GetKubernetesOverviewHandler — MV interval selection", () => {
  let handler: GetKubernetesOverviewHandler;
  let clickhouse: ReturnType<typeof makeClickhouseMock>;

  beforeEach(async () => {
    clickhouse = makeClickhouseMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetKubernetesOverviewHandler,
        { provide: CLUSTER_REPOSITORY,            useValue: mockClusterRepo },
        { provide: NODE_REPOSITORY,               useValue: mockNodeRepo },
        { provide: POD_REPOSITORY,                useValue: mockPodRepo },
        { provide: NAMESPACE_REPOSITORY,          useValue: mockNamespaceRepo },
        { provide: DEPLOYMENT_REPOSITORY,         useValue: mockDeploymentRepo },
        { provide: KUBERNETES_SERVICE_REPOSITORY, useValue: mockServiceRepo },
        { provide: PV_REPOSITORY,                 useValue: mockPvRepo },
        { provide: ClickHouseService,             useValue: clickhouse },
      ],
    }).compile();

    handler = module.get<GetKubernetesOverviewHandler>(
      GetKubernetesOverviewHandler,
    );
  });

  // ── Unit tests: each of the 13 known intervals ──────────────────────────

  describe("unit: each interval maps to the correct MV table and intervalSql", () => {
    test.each(ALL_INTERVALS)(
      'interval "%s" → correct MV table and intervalSql',
      async (interval) => {
        const expected = INTERVAL_EXPECTATIONS[interval];

        const query = new GetKubernetesOverviewQuery(
          undefined,
          undefined,
          undefined,
          interval,
        );
        await handler.execute(query);

        // qualifyTable must have been called with the expected MV table
        expect(clickhouse.qualifyTable).toHaveBeenCalledWith(expected.mv);

        // At least one ClickHouse query must contain the intervalSql expression
        const allCalls: Array<[{ query: string }]> =
          clickhouse._queryMock.mock.calls;
        const hasIntervalSql = allCalls.some((call) =>
          call[0]?.query?.includes(expected.intervalSql),
        );
        expect(hasIntervalSql).toBe(true);
      },
    );

    it("unknown interval falls back to kubernetes_metrics_1m with 1 HOUR", async () => {
      const query = new GetKubernetesOverviewQuery(
        undefined,
        undefined,
        undefined,
        "unknown-interval",
      );
      await handler.execute(query);

      expect(clickhouse.qualifyTable).toHaveBeenCalledWith(
        "kubernetes_metrics_1m",
      );

      const allCalls: Array<[{ query: string }]> =
        clickhouse._queryMock.mock.calls;
      const hasIntervalSql = allCalls.some((call) =>
        call[0]?.query?.includes("1 HOUR"),
      );
      expect(hasIntervalSql).toBe(true);
    });
  });

  // ── Property-based test ─────────────────────────────────────────────────

  /**
   * **Property: For any interval string, the handler must select the correct MV granularity**
   *
   * Validates: Requirements 23.5
   *
   * For every one of the 13 supported interval values, the ClickHouse queries
   * issued by the handler must:
   *   1. Call qualifyTable with the expected MV table name
   *   2. Include the expected SQL interval expression in at least one query
   */
  it(
    "property: correct MV table and intervalSql appear in ClickHouse queries for all intervals",
    async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom(...ALL_INTERVALS),
          async (interval) => {
            // Reset mocks for each run
            clickhouse._queryMock.mockClear();
            clickhouse.qualifyTable.mockClear();

            const expected = INTERVAL_EXPECTATIONS[interval];

            const query = new GetKubernetesOverviewQuery(
              undefined,
              undefined,
              undefined,
              interval,
            );
            await handler.execute(query);

            // 1. qualifyTable must have been called with the expected MV
            const qualifyTableCalls: string[] =
              clickhouse.qualifyTable.mock.calls.map(
                (call: [string]) => call[0],
              );
            const hasMvTable = qualifyTableCalls.includes(expected.mv);

            // 2. At least one query must contain the intervalSql expression
            const allCalls: Array<[{ query: string }]> =
              clickhouse._queryMock.mock.calls;
            const hasIntervalSql = allCalls.some((call) =>
              call[0]?.query?.includes(expected.intervalSql),
            );

            return hasMvTable && hasIntervalSql;
          },
        ),
        { numRuns: 100 },
      );
    },
  );
});
