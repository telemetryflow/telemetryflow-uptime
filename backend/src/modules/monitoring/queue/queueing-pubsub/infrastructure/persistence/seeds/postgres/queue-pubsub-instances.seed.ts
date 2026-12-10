import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class QueuePubsubInstanceSeed extends BaseSeed {
  name = "queue-pubsub-instances";
  moduleName = "monitoring-queueing-pubsub";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      { id: "a1000011-0001-0000-0000-000000000001", name: "pubsub-production", type: "pub-sub", host: "pubsub.googleapis.com", port: 443, status: "healthy", connection_config: { project_id: "tfo-observability", region: "asia-southeast2", protocol: "pubsub" }, last_seen_at: new Date(), metadata: { env: "production" }, organization_id: ORG_ID },
      { id: "a1000011-0001-0000-0000-000000000002", name: "pubsub-staging", type: "pub-sub", host: "pubsub-staging.internal", port: 8085, status: "degraded", connection_config: { project_id: "tfo-staging", region: "asia-southeast2", protocol: "pubsub" }, last_seen_at: new Date(Date.now() - 90000), metadata: { env: "staging" }, organization_id: ORG_ID },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "queueing_pubsub_instances", inst, "id");
    }
    this.log(`Seeded ${instances.length} Pub/Sub instances`);
  }
}
