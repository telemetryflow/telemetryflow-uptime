import { BaseSeed } from "@/database/shared/BaseSeed";
import { DataSource } from "typeorm";

const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";
const DEFAULT_WORKSPACE_ID = "b0000000-0000-0000-0000-000000000001";

class MongodbAtlasConnectionSeed extends BaseSeed {
  name = "mongodb-atlas-connections";
  moduleName = "monitoring-db-mongodb-atlas";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const connections = [
      {
        id: "c0000001-0000-0000-0000-000000000001",
        organization_id: DEFAULT_ORG_ID,
        workspace_id: DEFAULT_WORKSPACE_ID,
        name: "Atlas Production",
        atlas_group_id: "664a1f9e6e3a1b2c3d4e5f6a",
        atlas_org_id: "664a1f9e6e3a1b2c3d4e5f00",
        public_key: "xyzbabcd",
        encrypted_private_key:
          "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2",
        encryption_iv: "e3b0c44298fc1c149afbf4c8996fb924",
        encryption_auth_tag: "5d41402abc4b2a76b9719d911017c592",
        status: "active",
        collection_interval: 60,
        last_sync_at: new Date(),
      },
      {
        id: "c0000001-0000-0000-0000-000000000002",
        organization_id: DEFAULT_ORG_ID,
        workspace_id: DEFAULT_WORKSPACE_ID,
        name: "Atlas Staging",
        atlas_group_id: "664a1f9e6e3a1b2c3d4e5f6b",
        atlas_org_id: "664a1f9e6e3a1b2c3d4e5f00",
        public_key: "stgdefgh",
        encrypted_private_key:
          "f1e2d3c4b5a69788796a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3",
        encryption_iv: "a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8",
        encryption_auth_tag: "7d793037a0760186574b0282f2f435e7",
        status: "active",
        collection_interval: 120,
        last_sync_at: new Date(Date.now() - 300000),
      },
    ];

    for (const conn of connections) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "atlas_connections",
        conn,
        "id",
      );
      if (inserted) {
        this.log(`Created connection: ${conn.name}`);
      } else {
        this.logSkip(`Connection already exists: ${conn.name}`);
      }
    }

    this.logSuccess(`Seeded ${connections.length} Atlas connections`);
  }
}

class MongodbAtlasClusterSeed extends BaseSeed {
  name = "mongodb-atlas-clusters";
  moduleName = "monitoring-db-mongodb-atlas";
  order = 2;
  dependencies: string[] = ["mongodb-atlas-connections"];

  async run(dataSource: DataSource): Promise<void> {
    const clusters = [
      {
        id: "d0000001-0000-0000-0000-000000000001",
        connection_id: "c0000001-0000-0000-0000-000000000001",
        organization_id: DEFAULT_ORG_ID,
        workspace_id: DEFAULT_WORKSPACE_ID,
        cluster_name: "prod-cluster-rs0",
        cluster_type: "REPLICASET",
        mongodb_version: "7.0.14",
        state_name: "IDLE",
        provider_name: "AWS",
        instance_size_name: "M30",
        region_name: "us-east-1",
        disk_size_gb: 100,
        backup_enabled: true,
        pit_enabled: true,
        auto_scaling_compute: { enabled: true, minSize: "M20", maxSize: "M40" },
        auto_scaling_disk: { enabled: true },
        connection_string_srv:
          "mongodb+srv://prod-cluster-rs0.xyyyy.mongodb.net",
        last_sync_at: new Date(),
        metadata: { alertCount: 2, indexCount: 12 },
      },
      {
        id: "d0000001-0000-0000-0000-000000000002",
        connection_id: "c0000001-0000-0000-0000-000000000001",
        organization_id: DEFAULT_ORG_ID,
        workspace_id: DEFAULT_WORKSPACE_ID,
        cluster_name: "prod-analytics-shard",
        cluster_type: "SHARDED",
        mongodb_version: "7.0.14",
        state_name: "IDLE",
        provider_name: "AWS",
        instance_size_name: "M50",
        region_name: "us-east-1",
        disk_size_gb: 500,
        backup_enabled: true,
        pit_enabled: false,
        auto_scaling_compute: { enabled: true, minSize: "M40", maxSize: "M60" },
        auto_scaling_disk: { enabled: true },
        connection_string_srv:
          "mongodb+srv://prod-analytics-shard.xyyyy.mongodb.net",
        last_sync_at: new Date(),
        metadata: { shards: 3, alertCount: 0, indexCount: 24 },
      },
      {
        id: "d0000001-0000-0000-0000-000000000003",
        connection_id: "c0000001-0000-0000-0000-000000000002",
        organization_id: DEFAULT_ORG_ID,
        workspace_id: DEFAULT_WORKSPACE_ID,
        cluster_name: "staging-cluster-rs0",
        cluster_type: "REPLICASET",
        mongodb_version: "7.0.12",
        state_name: "IDLE",
        provider_name: "AWS",
        instance_size_name: "M10",
        region_name: "us-west-2",
        disk_size_gb: 20,
        backup_enabled: true,
        pit_enabled: false,
        auto_scaling_compute: { enabled: false },
        auto_scaling_disk: { enabled: false },
        connection_string_srv:
          "mongodb+srv://staging-cluster-rs0.zzzzz.mongodb.net",
        last_sync_at: new Date(),
        metadata: { alertCount: 1, indexCount: 8 },
      },
    ];

    for (const cluster of clusters) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "atlas_clusters",
        cluster,
        "id",
      );
      if (inserted) {
        this.log(`Created cluster: ${cluster.cluster_name}`);
      } else {
        this.logSkip(`Cluster already exists: ${cluster.cluster_name}`);
      }
    }

    this.logSuccess(`Seeded ${clusters.length} Atlas clusters`);
  }
}

class MongodbAtlasScheduleSeed extends BaseSeed {
  name = "mongodb-atlas-schedules";
  moduleName = "monitoring-db-mongodb-atlas";
  order = 3;
  dependencies: string[] = ["mongodb-atlas-connections"];

  async run(dataSource: DataSource): Promise<void> {
    const connectionIds = [
      "c0000001-0000-0000-0000-000000000001",
      "c0000001-0000-0000-0000-000000000002",
    ];
    const collectionTypes = [
      { type: "process", interval: 60 },
      { type: "disk", interval: 60 },
      { type: "database", interval: 300 },
      { type: "performance_advisor", interval: 300 },
      { type: "alerts", interval: 60 },
    ];

    let count = 0;
    for (const connId of connectionIds) {
      for (const { type, interval } of collectionTypes) {
        const data = {
          connection_id: connId,
          collection_type: type,
          interval_seconds: interval,
          is_active: true,
          next_run_at: new Date(Date.now() + interval * 1000),
        };
        const inserted = await this.insertIfNotExists(
          dataSource,
          "atlas_collection_schedules",
          data,
          ["connection_id", "collection_type"],
        );
        if (inserted) {
          this.log(`Created schedule: ${type} for ${connId}`);
          count++;
        }
      }
    }

    this.logSuccess(`Seeded ${count} Atlas collection schedules`);
  }
}

export const DbMongodbAtlasSeeds = [
  MongodbAtlasConnectionSeed,
  MongodbAtlasClusterSeed,
  MongodbAtlasScheduleSeed,
];
