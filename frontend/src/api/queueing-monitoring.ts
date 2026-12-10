import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";
import { MOCK_QUEUE_INSTANCES } from "@/mocks/queueing-monitoring-data";

export type { MockQueueInstance as QueueInstance };

const BASE = "/queueing-monitoring";

export const ENDPOINTS = {
  LIST_KAFKA: `${BASE}/kafka`,
  LIST_CONFLUENT_KAFKA: `${BASE}/confluent-kafka`,
  LIST_RABBITMQ: `${BASE}/rabbitmq`,
  LIST_NATS_CORE: `${BASE}/nats-core`,
  LIST_NATS_JETSTREAM: `${BASE}/nats-jetstream`,
  GET_INSTANCE: (id: string) => `${BASE}/instances/${id}`,
} as const;

export async function listQueueInstances(
  type: "kafka" | "confluent-kafka" | "rabbitmq" | "nats-core" | "nats-jetstream",
): Promise<MockQueueInstance[]> {
  if (config.useMock) {
    return MOCK_QUEUE_INSTANCES.filter((i) => i.type === type);
  }
  const endpoint =
    type === "kafka"
      ? ENDPOINTS.LIST_KAFKA
      : type === "confluent-kafka"
        ? ENDPOINTS.LIST_CONFLUENT_KAFKA
        : type === "rabbitmq"
          ? ENDPOINTS.LIST_RABBITMQ
          : type === "nats-core"
            ? ENDPOINTS.LIST_NATS_CORE
            : ENDPOINTS.LIST_NATS_JETSTREAM;
  const data = await iamClient.get<{ instances?: MockQueueInstance[] } | MockQueueInstance[]>(endpoint);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getQueueInstance(
  id: string,
): Promise<MockQueueInstance | null> {
  if (config.useMock) {
    return MOCK_QUEUE_INSTANCES.find((i) => i.id === id) ?? null;
  }
  const data = await iamClient.get<{ instance?: MockQueueInstance } | MockQueueInstance>(ENDPOINTS.GET_INSTANCE(id));
  return (data as { instance?: MockQueueInstance })?.instance ?? (data as MockQueueInstance) ?? null;
}
