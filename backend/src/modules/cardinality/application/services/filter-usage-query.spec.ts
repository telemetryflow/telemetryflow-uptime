import {
  buildFilterUsageParams,
  buildFilterUsageQuery,
  mapRowsToRecords,
  previousHourWindow,
  FilterUsageRawRow,
} from './filter-usage-query';

describe('filter-usage-query (Cardinality Wave 2)', () => {
  describe('buildFilterUsageParams', () => {
    it('builds fully-qualified table + regex-escaped strip prefix', () => {
      // Arrange / Act
      const params = buildFilterUsageParams(
        'telemetryflow_db',
        'logs',
        'org-123',
        '2026-09-27T10:00:00.000Z',
        '2026-09-27T11:00:00.000Z',
      );

      // Assert
      expect(params.tableFqn).toBe('telemetryflow_db.logs');
      expect(params.tablePrefix).toBe('telemetryflow_db.logs.');
      // dots are escaped so the regex matches literal dots, not any char
      expect(params.stripPrefix).toBe('^telemetryflow_db\\.logs\\.');
      expect(params.orgId).toBe('org-123');
      expect(params.from).toBe('2026-09-27T10:00:00.000Z');
      expect(params.to).toBe('2026-09-27T11:00:00.000Z');
    });
  });

  describe('buildFilterUsageQuery', () => {
    const sql = buildFilterUsageQuery();

    it('reads system.query_log and never selects raw query text into output', () => {
      expect(sql).toContain('FROM system.query_log');
      // output projection is column stats only — no `query` column selected out
      expect(sql).toContain('count() AS filter_query_count');
      expect(sql).toContain('avg_selectivity_est');
      expect(sql).toContain('p95_scan_rows');
    });

    it('uses parseDateTime64BestEffort for DateTime64 bounds', () => {
      expect(sql).toContain('parseDateTime64BestEffort({from:String}, 3)');
      expect(sql).toContain('parseDateTime64BestEffort({to:String}, 3)');
    });

    it('does not use JSONExtract (uses analyzed columns array instead)', () => {
      expect(sql).not.toMatch(/JSONExtract/);
      expect(sql).toContain('arrayFilter(c -> startsWith(c, {tablePrefix:String}), columns)');
    });

    it('scopes to org via a presence test, not stored text', () => {
      expect(sql).toContain('position(query, {orgId:String}) > 0');
    });
  });

  describe('mapRowsToRecords', () => {
    it('maps CH string counters to numbers and coalesces null selectivity', () => {
      // Arrange
      const rows: FilterUsageRawRow[] = [
        {
          column_name: 'service_name',
          filter_query_count: '42',
          avg_selectivity_est: 0.12,
          p95_scan_rows: '100000',
        },
        {
          column_name: 'severity_text',
          filter_query_count: '7',
          avg_selectivity_est: null,
          p95_scan_rows: '5000',
        },
      ];

      // Act
      const records = mapRowsToRecords(rows, 'org-1', 'logs', '2026-09-27T10:00:00.000Z');

      // Assert
      expect(records).toHaveLength(2);
      expect(records[0]).toEqual({
        organization_id: 'org-1',
        table_name: 'logs',
        column_name: 'service_name',
        interval_start: '2026-09-27T10:00:00.000Z',
        filter_query_count: 42,
        avg_selectivity_est: 0.12,
        p95_scan_rows: 100000,
      });
      expect(records[1].avg_selectivity_est).toBe(0);
      expect(records[1].filter_query_count).toBe(7);
    });

    it('returns an empty array for no rows', () => {
      expect(mapRowsToRecords([], 'org-1', 'logs', '2026-09-27T10:00:00.000Z')).toEqual([]);
    });
  });

  describe('previousHourWindow', () => {
    it('computes the previous full UTC hour as [from, to)', () => {
      // Arrange
      const now = new Date('2026-09-27T11:37:12.500Z');

      // Act
      const { from, to, intervalStart } = previousHourWindow(now);

      // Assert
      expect(to).toBe('2026-09-27T11:00:00.000Z');
      expect(from).toBe('2026-09-27T10:00:00.000Z');
      expect(intervalStart).toBe(from);
    });

    it('rolls back across a day boundary', () => {
      const { from, to } = previousHourWindow(new Date('2026-09-27T00:05:00.000Z'));
      expect(to).toBe('2026-09-27T00:00:00.000Z');
      expect(from).toBe('2026-09-26T23:00:00.000Z');
    });
  });
});
