import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class QueueKafkaInstanceSeed extends BaseSeed {
  name = "queue-kafka-instances";
  moduleName = "monitoring-queueing-kafka";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      { id: "a1000004-0001-0000-0000-000000000001", name: "kafka-production", type: "kafka", host: "kafka-broker-1.internal", port: 9092, status: "healthy", connection_config: { version: "3.7.0", broker_count: 3, replication_factor: 3, topics: 6 }, last_seen_at: new Date(), metadata: { env: "production" }, organization_id: ORG_ID },
      { id: "a1000004-0001-0000-0000-000000000002", name: "kafka-staging", type: "kafka", host: "kafka-staging.internal", port: 9092, status: "healthy", connection_config: { version: "3.6.0", broker_count: 1, replication_factor: 1 }, last_seen_at: new Date(), metadata: { env: "staging" }, organization_id: ORG_ID },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "queueing_kafka_instances", inst, "id");
    }
    this.log(`Seeded ${instances.length} Kafka instances`);
  }
}
