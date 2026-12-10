import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class NatsJetstreamInstanceSeed extends BaseSeed {
  name = "nats-jetstream-instances";
  moduleName = "monitoring-queue-nats-jetstream";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const natsUrl = process.env.NATS_URL || "nats://localhost:4222";
    const natsHost = natsUrl.replace(/^nats?:\/\//, "").split(":")[0];

    const instances = [
      {
        id: "a1011000-0001-0000-0000-000000000001",
        name: "tfo-platform-nats-jetstream",
        host: natsHost,
        port: 4222,
        status: "healthy",
        connection_config: {
          version: "2.x",
          cluster_size: 1,
          replication_factor: 1,
          monitor_port: 8222,
          jetstream_enabled: true,
          storage_dir: "/data",
        },
        last_seen_at: new Date(),
        metadata: { env: "production", role: "persistent-streaming" },
        organization_id: ORG_ID,
      },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "nats_jetstream_instances", inst, "id");
    }
    this.log(`Seeded ${instances.length} NATS JetStream instance (real)`);
  }
}
