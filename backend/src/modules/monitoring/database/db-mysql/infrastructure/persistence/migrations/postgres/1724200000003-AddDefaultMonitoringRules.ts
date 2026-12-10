import { MigrationInterface, QueryRunner } from "typeorm";
import { v4 as uuidv4 } from "uuid";

const DEFAULT_RULES = [
  {
    metric: "db.mysql.connection_utilization",
    operator: "gt",
    threshold: 0.8,
    severity: "warning",
  },
  {
    metric: "db.mysql.buffer_pool_hit_ratio",
    operator: "lt",
    threshold: 0.95,
    severity: "warning",
  },
  {
    metric: "db.mysql.replication_lag_seconds",
    operator: "gt",
    threshold: 30,
    severity: "critical",
  },
  {
    metric: "db.mysql.deadlocks_per_sec",
    operator: "gt",
    threshold: 0,
    severity: "critical",
  },
  {
    metric: "db.mysql.slow_queries_per_hour",
    operator: "gt",
    threshold: 100,
    severity: "warning",
  },
  {
    metric: "db.mysql.tmp_disk_table_ratio",
    operator: "gt",
    threshold: 0.25,
    severity: "warning",
  },
];

const MARIADB_RULES = [
  {
    metric: "db.mysql.qcache.hit_ratio",
    operator: "lt",
    threshold: 0.5,
    severity: "warning",
    condition: "have_query_cache=YES",
  },
  {
    metric: "db.mysql.qcache.lowmem_prunes",
    operator: "gt",
    threshold: 100,
    severity: "warning",
    condition: "have_query_cache=YES",
  },
  {
    metric: "db.mysql.qcache.fragmentation",
    operator: "gt",
    threshold: 0.2,
    severity: "info",
  },
  {
    metric: "db.mysql.aria.pagecache.hit_ratio",
    operator: "lt",
    threshold: 0.95,
    severity: "warning",
  },
  {
    metric: "db.mysql.threadpool.utilization",
    operator: "gt",
    threshold: 0.9,
    severity: "warning",
    condition: "thread_handling=pool-of-threads",
  },
  {
    metric: "db.mysql.threadpool.overflows",
    operator: "gt",
    threshold: 0,
    severity: "critical",
  },
  {
    metric: "db.mysql.spider.conn_pool.used",
    operator: "gt",
    threshold: 0.8,
    severity: "warning",
  },
  {
    metric: "db.mysql.columnstore.pm.cache.hit_ratio",
    operator: "lt",
    threshold: 0.9,
    severity: "warning",
  },
];

export class AddDefaultMonitoringRules1724200000003 implements MigrationInterface {
  name = "AddDefaultMonitoringRules1724200000003";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const orgId = "a0000000-0000-0000-0000-000000000001";

    const instances = await queryRunner.query(
      `SELECT id, flavor FROM database_instances WHERE organization_id = $1 AND deleted_at IS NULL`,
      [orgId],
    );

    for (const instance of instances) {
      for (const rule of DEFAULT_RULES) {
        await queryRunner.query(
          `INSERT INTO database_monitoring_rules (id, instance_id, metric_name, operator, threshold, severity, enabled, organization_id)
           VALUES ($1, $2, $3, $4, $5, $6, false, $7) ON CONFLICT DO NOTHING`,
          [
            uuidv4(),
            instance.id,
            rule.metric,
            rule.operator,
            rule.threshold,
            rule.severity,
            orgId,
          ],
        );
      }

      if (instance.flavor === "mariadb") {
        for (const rule of MARIADB_RULES) {
          await queryRunner.query(
            `INSERT INTO database_monitoring_rules (id, instance_id, metric_name, operator, threshold, severity, enabled, organization_id)
             VALUES ($1, $2, $3, $4, $5, $6, false, $7) ON CONFLICT DO NOTHING`,
            [
              uuidv4(),
              instance.id,
              rule.metric,
              rule.operator,
              rule.threshold,
              rule.severity,
              orgId,
            ],
          );
        }
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM database_monitoring_rules WHERE enabled = false`,
    );
  }
}
