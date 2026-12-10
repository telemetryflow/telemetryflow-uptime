import { DataSource } from "typeorm";
import type { PostgresSeed } from "@/database/shared/interfaces";

export class AuroraTopologySeeds implements PostgresSeed {
  name = "AuroraTopologySeeds";
  order = 100;
  moduleName = "monitoring-db-aws-rds-aurora";
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      const orgId = "a0000000-0000-0000-0000-000000000001";

      // Demo Aurora MySQL cluster (1 writer + 2 readers, us-east-1, 3 AZs)
      const mysqlClusterId = "aurora-mysql-demo-001";
      const existingMySQL = await queryRunner.query(
        `SELECT id FROM aurora_cluster_topology WHERE cluster_identifier = $1 AND organization_id = $2`,
        ["aurora-mysql-cluster-prod", orgId],
      );

      if (existingMySQL.length === 0) {
        await queryRunner.query(
          `INSERT INTO aurora_cluster_topology (
            id, organization_id, db_connection_id, cluster_arn, cluster_identifier,
            engine_type, engine_version, cluster_status, writer_instance_id,
            reader_instance_ids, cluster_endpoint, reader_endpoint, custom_endpoints,
            availability_zones, is_serverless_v2, is_global_database,
            backtrack_window, parallel_query_enabled, deletion_protection,
            last_topology_sync_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
          [
            mysqlClusterId, orgId, "conn-aurora-mysql-001",
            "arn:aws:rds:us-east-1:123456789012:cluster:aurora-mysql-cluster-prod",
            "aurora-mysql-cluster-prod", "aurora-mysql", "8.0.mysql_aurora.3.04.0",
            "available", "aurora-mysql-writer-1",
            JSON.stringify(["aurora-mysql-reader-1", "aurora-mysql-reader-2"]),
            "aurora-mysql-cluster-prod.cluster-xxx.us-east-1.rds.amazonaws.com",
            "aurora-mysql-cluster-prod.cluster-ro-xxx.us-east-1.rds.amazonaws.com",
            JSON.stringify([{ endpoint: "analytics.cluster-xxx.us-east-1.rds.amazonaws.com", targetInstances: ["aurora-mysql-reader-1", "aurora-mysql-reader-2"] }]),
            JSON.stringify(["us-east-1a", "us-east-1b", "us-east-1c"]),
            false, false, 86400, false, true,
            new Date().toISOString(),
          ],
        );

        // MySQL writer instance
        await queryRunner.query(
          `INSERT INTO aurora_instance_status (
            id, organization_id, cluster_topology_id, instance_identifier, instance_arn,
            instance_class, role, availability_zone, status, is_serverless_v2,
            promotion_tier, engine_version, auto_minor_version_upgrade, last_status_sync_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
          [
            "aurora-mysql-writer-1", orgId, mysqlClusterId, "aurora-mysql-writer-1",
            "arn:aws:rds:us-east-1:123456789012:db:aurora-mysql-writer-1",
            "db.r6g.2xlarge", "writer", "us-east-1a", "available", false,
            0, "8.0.mysql_aurora.3.04.0", true, new Date().toISOString(),
          ],
        );

        // MySQL reader instances
        for (const [idx, az] of ["us-east-1b", "us-east-1c"].entries()) {
          const readerId = `aurora-mysql-reader-${idx + 1}`;
          await queryRunner.query(
            `INSERT INTO aurora_instance_status (
              id, organization_id, cluster_topology_id, instance_identifier, instance_arn,
              instance_class, role, availability_zone, status, is_serverless_v2,
              promotion_tier, engine_version, auto_minor_version_upgrade, last_status_sync_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
            [
              readerId, orgId, mysqlClusterId, readerId,
              `arn:aws:rds:us-east-1:123456789012:db:${readerId}`,
              "db.r6g.xlarge", "reader", az, "available", false,
              idx + 1, "8.0.mysql_aurora.3.04.0", true, new Date().toISOString(),
            ],
          );
        }
      }

      // Demo Aurora PostgreSQL cluster (1 writer + 1 reader, serverless v2, eu-west-1)
      const pgClusterId = "aurora-pg-demo-001";
      const existingPG = await queryRunner.query(
        `SELECT id FROM aurora_cluster_topology WHERE cluster_identifier = $1 AND organization_id = $2`,
        ["aurora-pg-cluster-prod", orgId],
      );

      if (existingPG.length === 0) {
        await queryRunner.query(
          `INSERT INTO aurora_cluster_topology (
            id, organization_id, db_connection_id, cluster_arn, cluster_identifier,
            engine_type, engine_version, cluster_status, writer_instance_id,
            reader_instance_ids, cluster_endpoint, reader_endpoint, custom_endpoints,
            availability_zones, is_serverless_v2, min_acu, max_acu,
            is_global_database, parallel_query_enabled, deletion_protection,
            last_topology_sync_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)`,
          [
            pgClusterId, orgId, "conn-aurora-pg-001",
            "arn:aws:rds:eu-west-1:123456789012:cluster:aurora-pg-cluster-prod",
            "aurora-pg-cluster-prod", "aurora-postgresql", "15.4",
            "available", "aurora-pg-writer-1",
            JSON.stringify(["aurora-pg-reader-1"]),
            "aurora-pg-cluster-prod.cluster-xxx.eu-west-1.rds.amazonaws.com",
            "aurora-pg-cluster-prod.cluster-ro-xxx.eu-west-1.rds.amazonaws.com",
            JSON.stringify([]),
            JSON.stringify(["eu-west-1a", "eu-west-1b"]),
            true, 0.5, 4.0, false, false, true,
            new Date().toISOString(),
          ],
        );

        // PG writer (serverless)
        await queryRunner.query(
          `INSERT INTO aurora_instance_status (
            id, organization_id, cluster_topology_id, instance_identifier, instance_arn,
            instance_class, role, availability_zone, status, is_serverless_v2,
            current_acu, promotion_tier, engine_version, auto_minor_version_upgrade, last_status_sync_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            "aurora-pg-writer-1", orgId, pgClusterId, "aurora-pg-writer-1",
            "arn:aws:rds:eu-west-1:123456789012:db:aurora-pg-writer-1",
            "db.serverless", "writer", "eu-west-1a", "available", true,
            2.0, 0, "15.4", true, new Date().toISOString(),
          ],
        );

        // PG reader (serverless)
        await queryRunner.query(
          `INSERT INTO aurora_instance_status (
            id, organization_id, cluster_topology_id, instance_identifier, instance_arn,
            instance_class, role, availability_zone, status, is_serverless_v2,
            current_acu, promotion_tier, engine_version, auto_minor_version_upgrade, last_status_sync_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            "aurora-pg-reader-1", orgId, pgClusterId, "aurora-pg-reader-1",
            "arn:aws:rds:eu-west-1:123456789012:db:aurora-pg-reader-1",
            "db.serverless", "reader", "eu-west-1b", "available", true,
            1.5, 1, "15.4", true, new Date().toISOString(),
          ],
        );
      }

      // Seed alert rules
      const alertRules = [
        { name: "AuroraReplicaLagWarning", metric: "AuroraReplicaLag", threshold: 100, severity: "warning", description: "Aurora replica lag > 100ms" },
        { name: "AuroraReplicaLagCritical", metric: "AuroraReplicaLag", threshold: 500, severity: "critical", description: "Aurora replica lag > 500ms" },
        { name: "BufferCacheHitRatioWarning", metric: "BufferCacheHitRatio", threshold: 95, severity: "warning", description: "Buffer cache hit ratio < 95%" },
        { name: "BufferCacheHitRatioCritical", metric: "BufferCacheHitRatio", threshold: 90, severity: "critical", description: "Buffer cache hit ratio < 90%" },
        { name: "DeadlocksDetected", metric: "Deadlocks", threshold: 0, severity: "warning", description: "Deadlocks > 0 in 5-minute window" },
        { name: "BlockedTransactionsWarning", metric: "BlockedTransactions", threshold: 5, severity: "warning", description: "Blocked transactions > 5" },
        { name: "BlockedTransactionsCritical", metric: "BlockedTransactions", threshold: 20, severity: "critical", description: "Blocked transactions > 20" },
        { name: "LoginFailuresCritical", metric: "LoginFailures", threshold: 10, severity: "critical", description: "Login failures > 10 in 5 minutes" },
        { name: "ACUUtilizationWarning", metric: "ACUUtilization", threshold: 90, severity: "warning", description: "ACU utilization > 90% sustained 5 minutes" },
        { name: "GlobalDBRPOLagWarning", metric: "AuroraGlobalDBRPOLag", threshold: 5, severity: "warning", description: "Global DB RPO lag > 5s" },
      ];

      for (const rule of alertRules) {
        const existing = await queryRunner.query(
          `SELECT id FROM alert_rules WHERE name = $1 AND organization_id = $2`,
          [rule.name, orgId],
        );
        if (existing.length === 0) {
          // Only insert if alert_rules table exists
          try {
            await queryRunner.query(
              `INSERT INTO alert_rules (id, organization_id, name, metric_name, threshold, severity, description, enabled, created_at, updated_at)
               VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, now(), now())`,
              [orgId, rule.name, rule.metric, rule.threshold, rule.severity, rule.description],
            );
          } catch {
            // alert_rules table may not exist yet
          }
        }
      }
    } finally {
      await queryRunner.release();
    }
  }
}
