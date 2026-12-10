import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetAuroraFeaturesQuery } from "../queries/get-aurora-features.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";

@QueryHandler(GetAuroraFeaturesQuery)
export class GetAuroraFeaturesHandler implements IQueryHandler<GetAuroraFeaturesQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
  ) {}

  async execute(query: GetAuroraFeaturesQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return null;
    }

    const engineType = cluster.engineType?.toLowerCase() ?? "";
    const engineVersion = cluster.engineVersion ?? "0";

    const isMySQL = engineType.includes("mysql");
    const isPostgreSQL = engineType.includes("postgres") || engineType.includes("postgresql");

    const features: Array<{ name: string; enabled: boolean; description: string; supported: boolean }> = [];

    // Parallel Query - MySQL only
    features.push({
      name: "parallel_query",
      enabled: cluster.parallelQueryEnabled,
      description: "Aurora Parallel Query for analytical workloads",
      supported: isMySQL,
    });

    // Backtrack - MySQL only
    features.push({
      name: "backtrack",
      enabled: (cluster.backtrackWindow ?? 0) > 0,
      description: cluster.backtrackWindow
        ? `Backtrack enabled with ${cluster.backtrackWindow}s window`
        : "Backtrack is disabled",
      supported: isMySQL,
    });

    // Query Plan Management (QPM) - available on both but more common on MySQL
    features.push({
      name: "query_plan_management",
      enabled: false,
      description: "Query Plan Management for stabilizing query execution plans",
      supported: isMySQL,
    });

    // Fast Clone - MySQL only
    features.push({
      name: "fast_clone",
      enabled: false,
      description: "Fast database cloning using copy-on-write storage",
      supported: isMySQL,
    });

    // Aurora Serverless v2 - both engines
    features.push({
      name: "serverless_v2",
      enabled: cluster.isServerlessV2,
      description: cluster.isServerlessV2
        ? `Serverless v2 with ACU range ${cluster.minAcu} - ${cluster.maxAcu}`
        : "Serverless v2 is not enabled",
      supported: true,
    });

    // Global Database - both engines
    features.push({
      name: "global_database",
      enabled: cluster.isGlobalDatabase,
      description: cluster.isGlobalDatabase
        ? `Global database with ARN: ${cluster.globalClusterArn}`
        : "Global database is not enabled",
      supported: true,
    });

    // Deletion Protection - both engines
    features.push({
      name: "deletion_protection",
      enabled: cluster.deletionProtection,
      description: "Prevents accidental cluster deletion",
      supported: true,
    });

    // Aurora ML - MySQL only (SageMaker + ML integration)
    features.push({
      name: "aurora_ml",
      enabled: false,
      description: "Aurora Machine Learning integration (SageMaker, Comprehend)",
      supported: isMySQL,
    });

    // Aurora I/O-Optimized - both engines
    features.push({
      name: "io_optimized",
      enabled: false,
      description: "I/O-Optimized storage configuration for I/O-intensive workloads",
      supported: true,
    });

    // Babelfish - PostgreSQL only (T-SQL compatibility)
    features.push({
      name: "babelfish",
      enabled: false,
      description: "Babelfish for Aurora PostgreSQL (T-SQL compatibility)",
      supported: isPostgreSQL,
    });

    // Aurora Limitless Database - PostgreSQL only (sharding)
    features.push({
      name: "limitless_database",
      enabled: false,
      description: "Aurora Limitless Database for horizontal sharding",
      supported: isPostgreSQL && this.compareVersions(engineVersion, "16.6") >= 0,
    });

    return {
      clusterId: cluster.id,
      clusterIdentifier: cluster.clusterIdentifier,
      engineType: cluster.engineType,
      engineVersion: cluster.engineVersion,
      features,
    };
  }

  private compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split(".").map(Number);
    const parts2 = v2.split(".").map(Number);
    const maxLen = Math.max(parts1.length, parts2.length);

    for (let i = 0; i < maxLen; i++) {
      const p1 = parts1[i] ?? 0;
      const p2 = parts2[i] ?? 0;
      if (p1 > p2) return 1;
      if (p1 < p2) return -1;
    }
    return 0;
  }
}
