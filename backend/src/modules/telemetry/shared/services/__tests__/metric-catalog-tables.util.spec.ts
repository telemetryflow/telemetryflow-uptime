import {
  buildNormalizedMetricUnion,
  hasRollup,
  rollupFor,
  normalizeMetricType,
  type MetricTableInfo,
} from "../metric-catalog-tables.util";

const RAW_WHERE = "organization_id = {organizationId:String} AND timestamp >= 1";
const ROLLUP_WHERE =
  "organization_id = {organizationId:String} AND five_minutes >= 1";

const tbl = (table: string, cols: string[]): MetricTableInfo => ({
  table,
  cols: new Set(cols),
});

describe("metric-catalog rollup routing", () => {
  describe("rollupFor / hasRollup", () => {
    it("maps the three heavy tables to their 5m rollups", () => {
      expect(rollupFor("tfdb.metrics")?.rollup).toBe("metrics_5m");
      expect(rollupFor("tfdb.db_postgresql_metrics")?.rollup).toBe(
        "db_postgresql_metrics_5m",
      );
      expect(rollupFor("tfdb.db_clickhouse_metrics")?.rollup).toBe(
        "db_clickhouse_metrics_5m",
      );
      expect(hasRollup("tfdb.metrics")).toBe(true);
    });

    it("returns undefined for tables without a catalog rollup", () => {
      expect(rollupFor("tfdb.kubernetes_metrics")).toBeUndefined();
      expect(hasRollup("tfdb.db_redis_metrics")).toBe(false);
    });

    it("only `metrics` exposes service_name on its rollup", () => {
      expect(rollupFor("tfdb.metrics")?.hasServiceName).toBe(true);
      expect(rollupFor("tfdb.db_postgresql_metrics")?.hasServiceName).toBe(false);
    });
  });

  describe("buildNormalizedMetricUnion", () => {
    it("emits a rollup subquery for a mapped table (metrics → metrics_5m)", () => {
      const sql = buildNormalizedMetricUnion(
        [tbl("tfdb.metrics", ["metric_name", "service_name", "unit"])],
        RAW_WHERE,
        ROLLUP_WHERE,
      );
      expect(sql).toContain("FROM tfdb.metrics_5m");
      expect(sql).toContain("avgMerge(avg_value) AS val");
      // five_minutes must be cast to DateTime64 to avoid the Code-43 trend trap
      expect(sql).toContain("toDateTime64(five_minutes, 3) AS ts");
      expect(sql).toContain("toString(service_name) AS cardkey");
      expect(sql).toContain("toString(metric_type) AS mtype");
      expect(sql).toContain(ROLLUP_WHERE);
      // must NOT scan the raw table
      expect(sql).not.toContain("FROM tfdb.metrics\n");
    });

    it("emits a rollup subquery without a type column (db_postgresql)", () => {
      const sql = buildNormalizedMetricUnion(
        [tbl("tfdb.db_postgresql_metrics", ["metric_name", "value"])],
        RAW_WHERE,
        ROLLUP_WHERE,
      );
      expect(sql).toContain("FROM tfdb.db_postgresql_metrics_5m");
      expect(sql).toContain("'' AS mtype");
      expect(sql).toContain("toString(instance_id) AS cardkey");
    });

    it("keeps the raw per-sample projection for unmapped tables", () => {
      const sql = buildNormalizedMetricUnion(
        [tbl("tfdb.kubernetes_metrics", ["metric_name", "labels"])],
        RAW_WHERE,
        ROLLUP_WHERE,
      );
      expect(sql).toContain("FROM tfdb.kubernetes_metrics");
      expect(sql).toContain("timestamp AS ts");
      expect(sql).toContain(RAW_WHERE);
      expect(sql).not.toContain("avgMerge");
    });

    it("UNION ALLs mixed rollup + raw tables", () => {
      const sql = buildNormalizedMetricUnion(
        [
          tbl("tfdb.metrics", ["metric_name", "service_name"]),
          tbl("tfdb.kubernetes_metrics", ["metric_name"]),
        ],
        RAW_WHERE,
        ROLLUP_WHERE,
      );
      expect(sql).toContain("UNION ALL");
      expect(sql).toContain("FROM tfdb.metrics_5m");
      expect(sql).toContain("FROM tfdb.kubernetes_metrics");
    });
  });

  describe("normalizeMetricType", () => {
    it("maps enum labels and numeric codes, blanks unknowns", () => {
      expect(normalizeMetricType("gauge")).toBe("gauge");
      expect(normalizeMetricType(2)).toBe("counter");
      expect(normalizeMetricType("")).toBe("");
      expect(normalizeMetricType("bogus")).toBe("");
    });
  });
});
