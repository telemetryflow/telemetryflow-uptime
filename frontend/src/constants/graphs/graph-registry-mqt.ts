/**
 * Graph Registry — MQTT MONITORING (MQT)
 * MQTT broker, topic, and subscriber monitoring
 * ID scheme: MQT1####
 */

import type { GraphDefinition } from "./types";
import { MQTT_BROKER_GRAPHS } from "./mqtt/broker";

export const MQT_GRAPHS: GraphDefinition[] = [
  ...MQTT_BROKER_GRAPHS,
];
