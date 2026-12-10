import { CockroachDBInstance } from "../../../domain/entities/cockroachdb-instance.entity";

export const cockroachdbInstanceSeeds: Partial<CockroachDBInstance>[] = [
  {
    organizationId: "a0000000-0000-0000-0000-000000000001",
    name: "CockroachDB Production Cluster",
    clusterId: "crdb-prod-01",
    description: "Production CockroachDB cluster",
    host: "cockroachdb-prod.internal",
    sqlPort: 26257,
    adminPort: 8080,
    status: "healthy",
    version: "24.1.1",
    nodes: {
      n1: { id: "n1", address: "10.0.1.1:26257", locality: "region=us-east,zone=us-east-1a", isLive: true },
      n2: { id: "n2", address: "10.0.1.2:26257", locality: "region=us-east,zone=us-east-1b", isLive: true },
      n3: { id: "n3", address: "10.0.1.3:26257", locality: "region=us-east,zone=us-east-1c", isLive: true },
    },
    metadata: { totalRanges: 1240, totalReplicas: 3720, totalNodes: 3, liveNodes: 3 },
  },
];
