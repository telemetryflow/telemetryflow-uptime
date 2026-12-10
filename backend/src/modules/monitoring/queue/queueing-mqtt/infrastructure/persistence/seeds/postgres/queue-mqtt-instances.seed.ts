import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { resolveSeedOrgId } from "@/database/shared/seed-tenancy";

export class QueueMqttInstanceSeed extends BaseSeed {
  name = "queue-mqtt-instances";
  moduleName = "monitoring-queueing-mqtt";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const ORG_ID = await resolveSeedOrgId(dataSource);

    const instances = [
      { id: "a1000010-0001-0000-0000-000000000001", name: "mqtt-production", type: "mqtt", host: "mqtt-1.internal", port: 1883, status: "healthy", connection_config: { version: "2.0.20", broker_count: 3, protocol: "mqtt" }, last_seen_at: new Date(), metadata: { env: "production" }, organization_id: ORG_ID },
      { id: "a1000010-0001-0000-0000-000000000002", name: "mqtt-staging", type: "mqtt", host: "mqtt-staging.internal", port: 1883, status: "degraded", connection_config: { version: "2.0.18", broker_count: 1, protocol: "mqtt" }, last_seen_at: new Date(Date.now() - 90000), metadata: { env: "staging" }, organization_id: ORG_ID },
    ];

    for (const inst of instances) {
      await this.insertIfNotExists(dataSource, "queueing_mqtt_instances", inst, "id");
    }
    this.log(`Seeded ${instances.length} MQTT instances`);
  }
}
