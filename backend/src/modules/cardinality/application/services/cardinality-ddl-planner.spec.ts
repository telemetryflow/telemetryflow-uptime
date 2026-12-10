/**
 * Cardinality Wave 5 — DDL planner unit tests (pure, no I/O).
 * Focus: safe DDL grammar, identifier validation, key-tier refusal, canary.
 */
import {
  planTierMove,
  buildAddIndexStatements,
  buildDropIndexStatement,
  skipIndexName,
  assertIdentifier,
  assertPartitionId,
  SKIP_INDEX_GRANULARITY,
} from "./cardinality-ddl-planner";

describe("cardinality-ddl-planner", () => {
  const db = "telemetryflow_db";

  describe("identifier safety", () => {
    it("accepts valid identifiers", () => {
      expect(() => assertIdentifier("logs", "table")).not.toThrow();
      expect(() => assertIdentifier("service_name", "column")).not.toThrow();
    });

    it("rejects injection attempts", () => {
      expect(() => assertIdentifier("logs; DROP TABLE x", "table")).toThrow();
      expect(() => assertIdentifier("col`--", "column")).toThrow();
      expect(() => assertIdentifier("1bad", "column")).toThrow();
      expect(() => assertIdentifier("", "column")).toThrow();
    });

    it("validates partition ids", () => {
      expect(() => assertPartitionId("20260101")).not.toThrow();
      expect(() => assertPartitionId("all")).not.toThrow();
      expect(() => assertPartitionId("x'; DROP")).toThrow();
    });
  });

  describe("planTierMove", () => {
    it("adds a set skip index for T4 → T2", () => {
      const plan = planTierMove({
        database: db,
        tableName: "logs",
        columnName: "service_name",
        beforeTier: "T4",
        afterTier: "T2",
        canaryPartitionId: "20260101",
      });
      expect(plan.action).toBe("add_skip_index");
      expect(plan.indexType).toBe("set(100)");
      expect(plan.indexName).toBe("skp_card_service_name");
      // add, canary materialize, full materialize
      expect(plan.statements.map((s) => s.kind)).toEqual([
        "add_index",
        "materialize_index_canary",
        "materialize_index_full",
      ]);
      expect(plan.statements[0].sql).toContain(
        "ADD INDEX IF NOT EXISTS skp_card_service_name service_name TYPE set(100)",
      );
      expect(plan.statements[1].sql).toContain("IN PARTITION ID '20260101'");
      expect(plan.statements[1].sql).toContain("mutations_sync = 1");
    });

    it("uses bloom_filter for T4 → T3", () => {
      const plan = planTierMove({
        database: db,
        tableName: "metrics",
        columnName: "labels",
        beforeTier: "T4",
        afterTier: "T3",
        canaryPartitionId: null,
      });
      expect(plan.action).toBe("add_skip_index");
      expect(plan.indexType).toBe("bloom_filter(0.01)");
      // no canary when partition unknown
      expect(plan.statements.map((s) => s.kind)).toEqual([
        "add_index",
        "materialize_index_full",
      ]);
    });

    it("drops the skip index for T2 → T4", () => {
      const plan = planTierMove({
        database: db,
        tableName: "logs",
        columnName: "trace_id",
        beforeTier: "T2",
        afterTier: "T4",
      });
      expect(plan.action).toBe("drop_skip_index");
      expect(plan.statements).toHaveLength(1);
      expect(plan.statements[0].kind).toBe("drop_index");
      expect(plan.statements[0].sql).toContain("DROP INDEX IF EXISTS skp_card_trace_id");
    });

    it("refuses any key-tier (T1) move as unsupported", () => {
      const into = planTierMove({
        database: db,
        tableName: "logs",
        columnName: "organization_id",
        beforeTier: "T2",
        afterTier: "T1",
      });
      expect(into.action).toBe("unsupported");
      expect(into.statements).toHaveLength(0);

      const outOf = planTierMove({
        database: db,
        tableName: "logs",
        columnName: "organization_id",
        beforeTier: "T1",
        afterTier: "T2",
      });
      expect(outOf.action).toBe("unsupported");
    });

    it("is a noop for equal tiers and for T4 → T5", () => {
      expect(
        planTierMove({
          database: db,
          tableName: "logs",
          columnName: "body",
          beforeTier: "T4",
          afterTier: "T4",
        }).action,
      ).toBe("noop");
      expect(
        planTierMove({
          database: db,
          tableName: "logs",
          columnName: "body",
          beforeTier: "T4",
          afterTier: "T5",
        }).action,
      ).toBe("noop");
    });

    it("is unsupported when a tier is missing", () => {
      expect(
        planTierMove({
          database: db,
          tableName: "logs",
          columnName: "body",
          beforeTier: null,
          afterTier: "T2",
        }).action,
      ).toBe("unsupported");
    });

    it("throws on an unsafe table/column identifier", () => {
      expect(() =>
        planTierMove({
          database: db,
          tableName: "logs; DROP",
          columnName: "x",
          beforeTier: "T4",
          afterTier: "T2",
        }),
      ).toThrow();
    });
  });

  describe("statement builders", () => {
    it("builds add statements with the configured granularity", () => {
      const stmts = buildAddIndexStatements(
        db,
        "logs",
        "svc",
        skipIndexName("svc"),
        "set(100)",
        null,
      );
      expect(stmts[0].sql).toContain(`GRANULARITY ${SKIP_INDEX_GRANULARITY}`);
    });

    it("rejects an unsafe partition id in the builder", () => {
      expect(() =>
        buildAddIndexStatements(db, "logs", "svc", "skp_card_svc", "set(100)", "bad'; DROP"),
      ).toThrow();
    });

    it("builds a drop statement", () => {
      expect(buildDropIndexStatement(db, "logs", "skp_card_svc").sql).toBe(
        "ALTER TABLE telemetryflow_db.logs DROP INDEX IF EXISTS skp_card_svc",
      );
    });
  });
});
