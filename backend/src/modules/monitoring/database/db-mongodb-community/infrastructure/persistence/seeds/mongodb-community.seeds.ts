import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";

export class MongodbCommunityInstanceSeed extends BaseSeed {
  name = "mongodb-community-instances";
  moduleName = "monitoring-db-mongodb-community";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";

    const instances = [
      {
        organization_id: DEFAULT_ORG_ID,
        instance_address: "mongodb-primary.internal:27017",
        replica_set: "rs0",
        member_state: "PRIMARY",
        mongodb_version: "7.0.12",
        is_mongos: false,
        last_seen_at: new Date(),
        status: "healthy",
        metadata: {
          host: "mongodb-primary.internal",
          port: 27017,
          storageEngine: "wiredTiger",
          uptimeSeconds: 864000,
          databaseCount: 5,
        },
      },
      {
        organization_id: DEFAULT_ORG_ID,
        instance_address: "mongodb-secondary-1.internal:27017",
        replica_set: "rs0",
        member_state: "SECONDARY",
        mongodb_version: "7.0.12",
        is_mongos: false,
        last_seen_at: new Date(),
        status: "healthy",
        metadata: {
          host: "mongodb-secondary-1.internal",
          port: 27017,
          storageEngine: "wiredTiger",
          uptimeSeconds: 864000,
          databaseCount: 5,
        },
      },
      {
        organization_id: DEFAULT_ORG_ID,
        instance_address: "mongodb-secondary-2.internal:27017",
        replica_set: "rs0",
        member_state: "SECONDARY",
        mongodb_version: "7.0.12",
        is_mongos: false,
        last_seen_at: new Date(),
        status: "healthy",
        metadata: {
          host: "mongodb-secondary-2.internal",
          port: 27017,
          storageEngine: "wiredTiger",
          uptimeSeconds: 864000,
          databaseCount: 5,
        },
      },
    ];

    for (const inst of instances) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "mongo_instances",
        inst,
        "instance_address",
      );
      if (inserted) {
        this.log(`Created instance: ${inst.instance_address}`);
      } else {
        this.logSkip(`Instance already exists: ${inst.instance_address}`);
      }
    }

    this.logSuccess(`Seeded ${instances.length} MongoDB Community instances`);
  }
}

export class MongodbCommunityReplicaSetSeed extends BaseSeed {
  name = "mongodb-community-replica-sets";
  moduleName = "monitoring-db-mongodb-community";
  order = 2;
  dependencies: string[] = ["mongodb-community-instances"];

  async run(dataSource: DataSource): Promise<void> {
    const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";

    // Find the primary instance to link as primary_instance_id
    const primary = await this.findRecord<{ id: string }>(
      dataSource,
      "mongo_instances",
      { instance_address: "mongodb-primary.internal:27017" },
    );

    const replicaSets = [
      {
        organization_id: DEFAULT_ORG_ID,
        name: "rs0",
        member_count: 3,
        primary_instance_id: primary?.id ?? null,
        status: "healthy",
        config: {
          _id: "rs0",
          version: 3,
          term: 1,
          members: [
            { host: "mongodb-primary.internal:27017", priority: 2 },
            { host: "mongodb-secondary-1.internal:27017", priority: 1 },
            { host: "mongodb-secondary-2.internal:27017", priority: 1 },
          ],
          settings: {
            heartbeatIntervalMillis: 2000,
            electionTimeoutMillis: 10000,
          },
        },
      },
    ];

    for (const rs of replicaSets) {
      const inserted = await this.insertIfNotExists(
        dataSource,
        "mongo_replica_sets",
        rs,
        "name",
      );
      if (inserted) {
        this.log(`Created replica set: ${rs.name}`);
      } else {
        this.logSkip(`Replica set already exists: ${rs.name}`);
      }
    }

    this.logSuccess(`Seeded ${replicaSets.length} MongoDB Community replica sets`);
  }
}
