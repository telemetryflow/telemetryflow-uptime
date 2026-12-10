import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class QueueRabbitmqInstanceSeed extends BaseSeed {
  name = "queue-rabbitmq-instances";
  moduleName = "monitoring-queueing-rabbitmq";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      { id: "a1000006-0001-0000-0000-000000000001", name: "rabbitmq-production", type: "rabbitmq", host: "rabbitmq-1.internal", port: 5672, status: "healthy", connection_config: { version: "3.13.0", broker_count: 3, management_port: 15672 }, last_seen_at: new Date(), metadata: { env: "production" }, organization_id: ORG_ID },
      { id: "a1000006-0001-0000-0000-000000000002", name: "rabbitmq-staging", type: "rabbitmq", host: "rabbitmq-staging.internal", port: 5672, status: "degraded", connection_config: { version: "3.12.12", broker_count: 1, management_port: 15672 }, last_seen_at: new Date(Date.now() - 90000), metadata: { env: "staging" }, organization_id: ORG_ID },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "queueing_rabbitmq_instances", inst, "id");
    }
    this.log(`Seeded ${instances.length} RabbitMQ instances`);
  }
}
