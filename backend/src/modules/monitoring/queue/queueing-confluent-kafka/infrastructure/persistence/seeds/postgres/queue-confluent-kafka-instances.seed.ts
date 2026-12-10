import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class QueueConfluentKafkaInstanceSeed extends BaseSeed {
  name = "queue-confluent-kafka-instances";
  moduleName = "monitoring-queueing-confluent-kafka";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      { id: "a1000005-0001-0000-0000-000000000001", name: "confluent-production", type: "confluent-kafka", host: "confluent-broker-1.internal", port: 9092, status: "healthy", connection_config: { version: "7.6.0", broker_count: 5, replication_factor: 3, schema_registry: true, connect_connectors: 12 }, last_seen_at: new Date(), metadata: { env: "production" }, organization_id: ORG_ID },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "queueing_confluent_kafka_instances", inst, "id");
    }
    this.log(`Seeded ${instances.length} Confluent Kafka instances`);
  }
}
